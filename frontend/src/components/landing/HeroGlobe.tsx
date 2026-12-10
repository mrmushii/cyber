"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { INK, SKY, VIOLET } from "./palette";

/** Static stand-in: used under reduced motion, without WebGL, on a lost context, and while the 3D chunk loads. */
function GlobeSvg() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" fill="none" aria-hidden="true">
      <circle cx="200" cy="200" r="140" stroke={SKY} strokeOpacity="0.35" />
      <ellipse cx="200" cy="200" rx="140" ry="52" stroke={SKY} strokeOpacity="0.25" />
      <ellipse cx="200" cy="200" rx="52" ry="140" stroke={SKY} strokeOpacity="0.25" />
      <ellipse cx="200" cy="200" rx="100" ry="140" stroke={SKY} strokeOpacity="0.2" />
      <path d="M96 150 Q200 40 300 130" stroke={SKY} strokeOpacity="0.5" />
      <path d="M110 270 Q210 330 310 250" stroke={SKY} strokeOpacity="0.5" />
      {[[96, 150], [300, 130], [110, 270], [310, 250], [200, 60], [200, 340], [150, 200]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="4" fill={INK} />
      ))}
      <circle cx="205" cy="62" r="5" fill={VIOLET} />
      <circle cx="205" cy="318" r="5" fill={VIOLET} />
    </svg>
  );
}

const Globe = dynamic(() => import("./Globe"), { ssr: false, loading: () => <GlobeSvg /> });

class Boundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // release the probe context
    return !!gl;
  } catch {
    return false;
  }
}

/** Fixed-size box so swapping the SVG for the canvas never shifts layout. The text it illustrates lives elsewhere. */
export function HeroGlobe() {
  const reduced = usePrefersReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [seen, setSeen] = useState(false);
  const [webgl, setWebgl] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setWebgl(hasWebGL());
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setSeen(true);
      },
      { rootMargin: "100px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const show3d = !reduced && webgl && !failed;
  const fallback = <GlobeSvg />;

  return (
    <div
      ref={box}
      aria-hidden="true"
      className="relative hidden h-[340px] w-full lg:block [mask-image:radial-gradient(closest-side,black_80%,transparent)] lg:h-[440px]"
    >
      {show3d && seen ? (
        <Boundary fallback={fallback}>
          <Globe active={inView} onFail={() => setFailed(true)} />
        </Boundary>
      ) : (
        fallback
      )}
    </div>
  );
}
