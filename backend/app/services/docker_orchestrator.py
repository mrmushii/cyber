import json
import os
import time
import uuid
from datetime import datetime, timedelta, timezone

import docker
import httpx
from docker.errors import DockerException

from app.config import get_settings
from app.services.flag_service import generate_student_flag

TARGET_IMAGE_MAP = {
    "sqli-box": "cyberverse-sqli-box:latest",
    "xss-box": "cyberverse-xss-box:latest",
    "juice-shop": "bkimminich/juice-shop:latest",
    "dvwa": "cyberverse-dvwa:latest",
}

ATTACKBOX_IMAGE_MAP = {
    "terminal": "cyberverse-attackbox-terminal:latest",
    "desktop": "kasmweb/kali-rolling-desktop:1.15.0",
}


def wait_until_routed(instance_id: str, timeout: float = 20.0, proxy_url: str = "http://traefik") -> bool:
    """Block until the proxy serves lab-<id>.localhost. Traefik registers a new container a moment
    after it starts and answers 404 until then, which would show "404 page not found" in the
    terminal iframe. Any other status (the auth check answers 401) means the route exists. If the
    proxy can't be reached at all (no compose stack), there is nothing to wait for."""
    deadline = time.monotonic() + timeout
    while True:
        try:
            status = httpx.get(proxy_url, headers={"Host": f"lab-{instance_id}.localhost"}, timeout=3).status_code
        except httpx.RequestError:
            return False
        if status != 404:
            return True
        if time.monotonic() >= deadline:
            return False
        time.sleep(0.5)


class LabOrchestrator:
    """Starts and stops isolated per-student lab networks and containers via restricted Docker socket proxy."""

    def _get_client(self) -> docker.DockerClient | None:
        if os.getenv("CYBERVERSE_MOCK_DOCKER", "false").lower() == "true":
            return None
        settings = get_settings()
        try:
            if settings.docker_host:
                return docker.DockerClient(base_url=settings.docker_host)
            return docker.from_env()
        except DockerException:
            return None

    def start_lab(
        self,
        student_id: int,
        room_id: int,
        target_image_key: str,
        attackbox_type: str = "terminal",
        exam_mode: bool = False,
        challenge_id: str = "sqli-admin-secret",
    ) -> dict:
        settings = get_settings()
        instance_id = uuid.uuid4().hex[:12]
        network_name = f"cyberverse_lab_{instance_id}"
        flag_value = generate_student_flag(student_id, challenge_id)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.lab_duration_minutes)

        client = self._get_client()
        containers: list[str] = []
        target_ip = "172.28.0.10"

        if client is not None:
            # Internal-only network: no internet, no route to other labs or CyberVerse app
            net = client.networks.create(network_name, driver="bridge", internal=True)
            target_img = TARGET_IMAGE_MAP.get(target_image_key, TARGET_IMAGE_MAP["sqli-box"])
            target_env = {
                "CYBERVERSE_FLAG": flag_value,
                "CTF_KEY": flag_value,
                "NODE_ENV": "ctf" if target_image_key == "juice-shop" else "production",
                "EXAM_MODE": "true" if exam_mode else "false",
            }
            target_container = client.containers.run(
                target_img,
                name=f"cv_target_{instance_id}",
                detach=True,
                network=network_name,
                environment=target_env,
                mem_limit="1024m" if target_image_key == "dvwa" else "512m",
                nano_cpus=500_000_000,
                pids_limit=256 if target_image_key == "dvwa" else 128,
                privileged=False,
            )
            target_container.reload()
            nets = target_container.attrs.get("NetworkSettings", {}).get("Networks", {})
            if network_name in nets and nets[network_name].get("IPAddress"):
                target_ip = nets[network_name]["IPAddress"]
            containers.append(target_container.id)

            ab_img = ATTACKBOX_IMAGE_MAP.get(attackbox_type, ATTACKBOX_IMAGE_MAP["terminal"])
            ab_mem = "2560m" if attackbox_type == "desktop" else "512m"
            ab_cpus = 2_000_000_000 if attackbox_type == "desktop" else 1_000_000_000
            ab_pids = 512 if attackbox_type == "desktop" else 256
            ab_port = "6901" if attackbox_type == "desktop" else "7681"
            ab_env = {"TARGET_IP": target_ip}
            ab_labels = {
                "traefik.enable": "true",
                f"traefik.http.routers.lab-{instance_id}.rule": f"Host(`lab-{instance_id}.localhost`)",
                f"traefik.http.routers.lab-{instance_id}.middlewares": "lab-forward-auth@file,lab-frame-headers@file",
                f"traefik.http.services.lab-{instance_id}.loadbalancer.server.port": ab_port,
            }
            ab_kwargs: dict = {
                "name": f"cv_attackbox_{instance_id}",
                "detach": True,
                "network": network_name,
                "environment": ab_env,
                "mem_limit": ab_mem,
                "nano_cpus": ab_cpus,
                "pids_limit": ab_pids,
                "privileged": False,
                "labels": ab_labels,
            }
            if attackbox_type == "desktop":
                ab_env["VNC_PW"] = "cyberverse"
                ab_env["VNC_RESOLUTION"] = "1280x800"
                ab_env["VNCOPTIONS"] = "-DisableBasicAuth"
                ab_kwargs["shm_size"] = "512m"
                ab_labels[f"traefik.http.services.lab-{instance_id}.loadbalancer.server.scheme"] = "https"
                ab_labels[f"traefik.http.services.lab-{instance_id}.loadbalancer.serversTransport"] = "kasm-insecure@file"

            ab_container = client.containers.run(ab_img, **ab_kwargs)
            # Attach AttackBox to lab_ingress_net so Traefik can reach it while target remains isolated
            ingress_net = os.getenv("LAB_INGRESS_NETWORK", "lab_ingress_net")
            try:
                ingress = client.networks.get(ingress_net)
                ingress.connect(ab_container)
            except DockerException:
                pass
            containers.append(ab_container.id)

        return {
            "id": instance_id,
            "network_name": network_name,
            "containers_json": json.dumps(containers),
            "target_ip": target_ip,
            "attackbox_type": attackbox_type,
            "attackbox_url": f"http://lab-{instance_id}.localhost",
            "flag_seed": flag_value,
            "expires_at": expires_at,
            "docker_active": client is not None,
        }

    def stop_lab(self, containers_json: str, network_name: str) -> None:
        client = self._get_client()
        if client is None:
            return
        try:
            container_ids = json.loads(containers_json or "[]")
        except json.JSONDecodeError:
            container_ids = []
        for cid in container_ids:
            try:
                c = client.containers.get(cid)
                c.remove(force=True)
            except DockerException:
                pass
        try:
            net = client.networks.get(network_name)
            net.remove()
        except DockerException:
            pass


orchestrator = LabOrchestrator()

