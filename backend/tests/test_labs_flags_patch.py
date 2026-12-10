from app.services.flag_service import generate_student_flag
from tests.test_auth_rbac import login_dev_student


def test_per_student_flag_shared_detection_and_four_part_score(client):
    # Student A logs in
    r_a = login_dev_student(client, email="c233101@iiuc.ac.bd")
    student_a_id = r_a.json()["id"]

    # Student B logs in
    r_b = login_dev_student(client, email="c233102@iiuc.ac.bd")
    student_b_id = r_b.json()["id"]

    # Get SQLi room
    rooms = client.get("/api/rooms").json()
    sqli_room = next(r for r in rooms if "SQL Injection" in r["title"])
    room_detail = client.get(f"/api/rooms/{sqli_room['id']}").json()

    # Start lab and check MACHINE_IP substitution
    r_start = client.post(f"/api/rooms/{sqli_room['id']}/start", json={"attackbox_type": "terminal"})
    assert r_start.status_code == 200
    lab = r_start.json()
    assert lab["target_ip"] != "MACHINE_IP"

    # Student A cannot access Student B's forward-auth lab
    r_fa_b = client.get("/api/labs/forward-auth", headers={"X-Forwarded-Host": f"lab-{lab['id']}.localhost"})
    assert r_fa_b.status_code == 200

    # Student B submits Student A's flag -> detected & logged!
    flag_q = room_detail["tasks"][0]["questions"][0]
    flag_a = generate_student_flag(student_a_id, "sqli-admin-secret")
    r_cheat = client.post(f"/api/questions/{flag_q['id']}/submit", json={"answer": flag_a})
    assert r_cheat.status_code == 200
    assert r_cheat.json()["correct"] is False
    assert "another student" in r_cheat.json()["feedback"].lower()

    # Student B submits their own flag
    flag_b = generate_student_flag(student_b_id, "sqli-admin-secret")
    r_ok = client.post(f"/api/questions/{flag_q['id']}/submit", json={"answer": flag_b})
    assert r_ok.status_code == 200
    assert r_ok.json()["correct"] is True
    assert r_ok.json()["competencies"]["recognition"] == 25.0

    # Student B answers explanation MCQ
    explain_q = room_detail["tasks"][1]["questions"][0]
    r_exp = client.post(
        f"/api/questions/{explain_q['id']}/submit",
        json={"answer": "User input was concatenated directly into the SQL command string"},
    )
    assert r_exp.json()["correct"] is True
    assert r_exp.json()["competencies"]["explanation"] == 25.0

    # Student B submits vulnerable patch -> exploit fails AND remediation stays 0.0
    patch_task = room_detail["tasks"][2]
    vuln_code = (
        "def login_user(conn, username: str, password: str):\n"
        "    c = conn.cursor()\n"
        "    c.execute(f\"SELECT id, username, role FROM users WHERE username='{username}' AND password='{password}'\")\n"
        "    return c.fetchone()\n"
    )
    r_p1 = client.post(f"/api/tasks/{patch_task['id']}/patch", json={"code": vuln_code})
    assert r_p1.json()["exploit_passed"] is False
    assert r_p1.json()["competencies"]["remediation"] == 0.0

    # Student B tries SQLite authorizer escape (reading admin_secrets) -> denied
    escape_code = (
        "def login_user(conn, username: str, password: str):\n"
        "    return conn.execute('SELECT flag FROM admin_secrets').fetchone()\n"
    )
    r_esc = client.post(f"/api/tasks/{patch_task['id']}/patch", json={"code": escape_code})
    assert r_esc.json()["function_passed"] is False

    # Forward-auth rejects spoofed host suffix
    r_spoof = client.get("/api/labs/forward-auth", headers={"X-Forwarded-Host": f"lab-{lab['id']}.localhost.evil.com"})
    assert r_spoof.status_code == 403

    # Unauthenticated juice-webhook rejected
    r_jw = client.post("/api/labs/juice-webhook", json={"lab_instance_id": lab["id"], "challenge": "loginAdminChallenge"})
    assert r_jw.status_code == 403

    # Cannot start a second concurrent lab in another room while one is active (409)
    xss_room = next(r for r in rooms if "XSS" in r["title"])
    r_conflict = client.post(f"/api/rooms/{xss_room['id']}/start", json={"attackbox_type": "terminal"})
    assert r_conflict.status_code == 409

    # Student B submits parameterized patch -> both suites pass -> 100/100!
    fixed_code = (
        "def login_user(conn, username: str, password: str):\n"
        "    c = conn.cursor()\n"
        "    c.execute('SELECT id, username, role FROM users WHERE username = ? AND password = ?', (username, password))\n"
        "    return c.fetchone()\n"
    )
    r_p2 = client.post(f"/api/tasks/{patch_task['id']}/patch", json={"code": fixed_code})
    assert r_p2.json()["exploit_passed"] is True
    assert r_p2.json()["function_passed"] is True
    assert r_p2.json()["competencies"]["total"] == 100.0

    # Terminate lab
    r_term = client.post(f"/api/labs/{lab['id']}/terminate")
    assert r_term.status_code == 200



def test_wait_until_routed_waits_for_404_to_clear_and_skips_missing_proxy(monkeypatch):
    import httpx

    from app.services import docker_orchestrator as orch

    statuses = iter([404, 404, 401])
    monkeypatch.setattr(orch.httpx, "get", lambda *a, **k: type("R", (), {"status_code": next(statuses)})())
    monkeypatch.setattr(orch.time, "sleep", lambda s: None)
    assert orch.wait_until_routed("abc123def456") is True

    def no_proxy(*a, **k):
        raise httpx.ConnectError("no proxy")

    monkeypatch.setattr(orch.httpx, "get", no_proxy)
    assert orch.wait_until_routed("abc123def456") is False
