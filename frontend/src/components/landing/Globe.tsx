"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const R = 1.3;
const SKY = 0x38bdf8; // palette.ts SKY
const VIOLET = 0x8b5cf6; // palette.ts VIOLET

function fibonacciSphere(n: number, radius: number) {
  const pts: THREE.Vector3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = golden * i;
    pts.push(new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r).multiplyScalar(radius));
  }
  return pts;
}

/** Deterministic pseudo-random so server and client agree and arcs don't reshuffle on re-render. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function Scene({ pointer }: { pointer: React.MutableRefObject<{ x: number; y: number }> }) {
  const group = useRef<THREE.Group>(null);
  const packets = useRef<THREE.Points>(null);

  const { dots, nodes, arcs, curves } = useMemo(() => {
    const dotPts = fibonacciSphere(700, R);
    const nodePts = fibonacciSphere(26, R);
    const rand = rng(7);
    const curveList: THREE.QuadraticBezierCurve3[] = [];
    for (let i = 0; i < 9; i++) {
      const a = nodePts[Math.floor(rand() * nodePts.length)];
      const b = nodePts[Math.floor(rand() * nodePts.length)];
      if (a === b) continue;
      const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(R * (1.35 + rand() * 0.25));
      curveList.push(new THREE.QuadraticBezierCurve3(a, mid, b));
    }
    const toGeometry = (pts: THREE.Vector3[]) => new THREE.BufferGeometry().setFromPoints(pts);
    const arcLines = curveList.map(
      (c) => new THREE.Line(toGeometry(c.getPoints(48)), new THREE.LineBasicMaterial({ color: SKY, transparent: true, opacity: 0.6 })),
    );
    return { dots: toGeometry(dotPts), nodes: toGeometry(nodePts), arcs: arcLines, curves: curveList };
  }, []);

  const packetGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(curves.length * 3), 3));
    return g;
  }, [curves]);

  useEffect(
    () => () => {
      dots.dispose();
      nodes.dispose();
      packetGeometry.dispose();
      arcs.forEach((l) => {
        l.geometry.dispose();
        (l.material as THREE.Material).dispose();
      });
    },
    [dots, nodes, packetGeometry, arcs],
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05); // after a pause the first delta is huge
    const g = group.current;
    if (g) {
      g.rotation.y += delta * 0.12;
      g.rotation.x += (pointer.current.y * 0.25 - g.rotation.x) * 0.04;
      g.position.x += (pointer.current.x * 0.12 - g.position.x) * 0.04;
    }
    const attr = packetGeometry.getAttribute("position") as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;
    curves.forEach((curve, i) => {
      const p = curve.getPoint((t * 0.22 + i * 0.37) % 1);
      attr.setXYZ(i, p.x, p.y, p.z);
    });
    attr.needsUpdate = true;
  });

  return (
    <group ref={group}>
      <points geometry={dots}>
        <pointsMaterial color={SKY} size={0.024} transparent opacity={0.7} sizeAttenuation />
      </points>
      <points geometry={nodes}>
        <pointsMaterial color={0xe8eef8} size={0.07} sizeAttenuation />
      </points>
      {arcs.map((line, i) => (
        <primitive key={i} object={line} />
      ))}
      <points ref={packets} geometry={packetGeometry} frustumCulled={false}>
        <pointsMaterial color={VIOLET} size={0.11} sizeAttenuation />
      </points>
    </group>
  );
}

export default function Globe({ active, onFail }: { active: boolean; onFail: () => void }) {
  const pointer = useRef({ x: 0, y: 0 });
  const cleanup = useRef<() => void>(() => {});
  useEffect(() => () => cleanup.current(), []);

  useEffect(() => {
    if (!active) return;
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [active]);

  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 3.4], fov: 45 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      onCreated={({ gl }) => {
        const el = gl.domElement;
        const lost = (e: Event) => {
          e.preventDefault();
          // Unmounting forces a context loss too; only a still-attached canvas means a real failure.
          if (el.isConnected) onFail();
        };
        el.addEventListener("webglcontextlost", lost);
        cleanup.current = () => el.removeEventListener("webglcontextlost", lost);
      }}
    >
      <Scene pointer={pointer} />
    </Canvas>
  );
}
