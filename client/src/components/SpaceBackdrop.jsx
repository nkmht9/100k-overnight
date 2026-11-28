import { useEffect, useRef } from "react";

const STAR_COUNT = 460;

const STAR_PALETTE = [
  "#f8fafc",
  "#f8fafc",
  "#e2e8f0",
  "#7dd3fc",
  "#38bdf8",
  "#f472b6",
];

const NEBULAE = [
  { vec: [0.58, 0.32, 0.75], radiusFactor: 0.48, inner: "rgba(67, 56, 202, 0.14)", mid: "rgba(30, 27, 75, 0.06)" },
  { vec: [-0.66, -0.24, 0.71], radiusFactor: 0.42, inner: "rgba(244, 63, 140, 0.09)", mid: "rgba(131, 24, 67, 0.04)" },
  { vec: [0.15, -0.58, -0.8], radiusFactor: 0.46, inner: "rgba(0, 240, 255, 0.08)", mid: "rgba(8, 51, 68, 0.04)" },
];

function createCelestialStars(count) {
  const stars = [];
  // Golden-angle spherical distribution + organic jitter for realistic starfield
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const yBase = 1 - (i / (count - 1)) * 2;
    const y = Math.max(-1, Math.min(1, yBase + (Math.random() - 0.5) * 0.08));
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i + (Math.random() - 0.5) * 0.45;

    const depthLayer = 0.75 + Math.random() * 0.55; // parallax depth
    stars.push({
      x: Math.cos(theta) * r,
      y,
      z: Math.sin(theta) * r,
      depth: depthLayer,
      size: Math.random() < 0.14 ? 1.6 + Math.random() * 0.8 : 0.65 + Math.random() * 0.85,
      color: STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)],
      baseAlpha: 0.38 + Math.random() * 0.58,
      twinkleSpeed: 0.6 + Math.random() * 1.8,
      twinkleOffset: Math.random() * Math.PI * 2,
    });
  }
  return stars;
}

export default function SpaceBackdrop({ rotationRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const stars = createCelestialStars(STAR_COUNT);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    onResize();
    window.addEventListener("resize", onResize);

    let rafId = 0;

    const render = (nowMs) => {
      const rot = rotationRef?.current || { phi: 0.4, theta: 0.25 };
      const phi = rot.phi;
      const theta = rot.theta;

      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep space void base
      const bgGrad = ctx.createRadialGradient(
        width * 0.54,
        height * 0.5,
        Math.min(width, height) * 0.08,
        width * 0.54,
        height * 0.5,
        Math.max(width, height) * 0.85,
      );
      bgGrad.addColorStop(0, "#070f1d");
      bgGrad.addColorStop(0.55, "#040812");
      bgGrad.addColorStop(1, "#020409");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const span = Math.max(width, height);

      // 1. Subtle rotating 3D radial nebula clouds
      for (const neb of NEBULAE) {
        const [nx, ny, nz] = neb.vec;
        const rx = cosP * nx + sinP * nz;
        const ry = sinP * sinT * nx + cosT * ny - cosP * sinT * nz;
        const rz = -sinP * cosT * nx + sinT * ny + cosP * cosT * nz;

        if (rz < -0.45) continue;
        const visibility = Math.min(1, (rz + 0.45) / 0.85);
        const projScale = (span * 0.62) / (1.45 - rz * 0.3);
        const sx = cx + rx * projScale;
        const sy = cy - ry * projScale;
        const rad = span * neb.radiusFactor;

        ctx.save();
        ctx.globalAlpha = visibility;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
        g.addColorStop(0, neb.inner);
        g.addColorStop(0.5, neb.mid);
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
        ctx.restore();
      }

      // 2. ~460 3D celestial stars synced to globe (phi, theta)
      const timeSec = nowMs * 0.001;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const rx = cosP * s.x + sinP * s.z;
        const ry = sinP * sinT * s.x + cosT * s.y - cosP * sinT * s.z;
        const rz = -sinP * cosT * s.x + sinT * s.y + cosP * cosT * s.z;

        if (rz < -0.2) continue;

        const perspective = (span * 0.68 * s.depth) / (1.42 - rz * 0.38);
        const sx = cx + rx * perspective;
        const sy = cy - ry * perspective;

        if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

        const horizonFade = Math.min(1, (rz + 0.2) / 0.45);
        const twinkle = 0.78 + 0.22 * Math.sin(timeSec * s.twinkleSpeed + s.twinkleOffset);
        ctx.globalAlpha = s.baseAlpha * horizonFade * twinkle;
        ctx.fillStyle = s.color;

        const r = s.size * (0.8 + rz * 0.25);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [rotationRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 w-full h-full pointer-events-none"
    />
  );
}
