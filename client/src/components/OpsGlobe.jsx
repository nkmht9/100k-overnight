import { useEffect, useRef } from "react";
import createGlobe from "cobe";
import { AlertTriangle, Users } from "lucide-react";
import { playKeyClick } from "../utils/sfx.js";

const GLOBE_RADIUS = 0.8; // matches cobe v2 internal sphere radius (ee = 0.8)

function latLngToVec3(lat, lng, radius = GLOBE_RADIUS) {
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180 - Math.PI;
  const cosLat = Math.cos(latRad);
  return [
    -cosLat * Math.cos(lngRad) * radius,
    Math.sin(latRad) * radius,
    cosLat * Math.sin(lngRad) * radius,
  ];
}

// Exact cobe v2 orthographic projection (square canvas, scale = 1, offset = [0, 0])
function projectLatLng(lat, lng, phi, theta, radius = GLOBE_RADIUS) {
  const [px, py, pz] = latLngToVec3(lat, lng, radius);
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);

  const xRot = cosP * px + sinP * pz;
  const yRot = sinP * sinT * px + cosT * py - cosP * sinT * pz;
  const zRot = -sinP * cosT * px + sinT * py + cosP * cosT * pz;

  return {
    x: (xRot + 1) / 2,
    y: (-yRot + 1) / 2,
    z: zRot,
  };
}

function targetAnglesFor(lat, lng) {
  const [px, py, pz] = latLngToVec3(lat, lng, 1);
  const targetPhi = Math.atan2(-px, pz);
  const targetTheta = Math.max(-0.55, Math.min(0.6, py * 0.55));
  return { targetPhi, targetTheta };
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generate deterministic retro pixel-cluster offsets scaled by impactScale (0.03..0.11)
function getPixelCluster(event) {
  const scaleNorm = Math.max(0, Math.min(1, ((event.impactScale ?? 0.05) - 0.03) / 0.08));
  const blockSize = scaleNorm > 0.65 ? 4 : 3;
  const maxRadiusCells = Math.round(1 + scaleNorm * 4.2); // 1 cell (tiny) -> 5 cells (large blob)
  const blockCount = Math.round(3 + scaleNorm * 24); // 3 blocks (0.03) -> 27 blocks (0.11)

  const rand = mulberry32(hashSeed(String(event.id || `${event.lat},${event.lng}`)));
  const cells = new Map();
  cells.set("0,0", { gx: 0, gy: 0, dist: 0 });

  let attempts = 0;
  while (cells.size < blockCount && attempts < blockCount * 10) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const r = Math.pow(rand(), 0.65) * maxRadiusCells;
    const gx = Math.round(Math.cos(angle) * r);
    const gy = Math.round(Math.sin(angle) * r);
    const key = `${gx},${gy}`;
    if (!cells.has(key)) {
      cells.set(key, { gx, gy, dist: Math.hypot(gx, gy) / Math.max(1, maxRadiusCells) });
    }
  }

  return { blockSize, blocks: Array.from(cells.values()) };
}

export default function OpsGlobe({
  globeEvents = [],
  activeCrisis = null,
  onCrisisPinClick,
  rotationRef,
  inCrtViewport = true,
}) {
  const containerRef = useRef(null);
  const webglCanvasRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const pinRef = useRef(null);

  const phiRef = useRef(0.4);
  const thetaRef = useRef(0.25);
  const draggingRef = useRef(false);
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef({ phi: 0, theta: 0 });
  const lastInteractAtRef = useRef(0);
  const focusTargetRef = useRef(null);

  const eventsRef = useRef(globeEvents);
  const activeCrisisRef = useRef(activeCrisis);
  const clusterCacheRef = useRef(new Map());

  eventsRef.current = globeEvents;
  activeCrisisRef.current = activeCrisis;

  // Gently rotate toward newly spawned active crisis when idle
  useEffect(() => {
    if (
      activeCrisis &&
      typeof activeCrisis.lat === "number" &&
      typeof activeCrisis.lng === "number"
    ) {
      focusTargetRef.current = targetAnglesFor(activeCrisis.lat, activeCrisis.lng);
    } else {
      focusTargetRef.current = null;
    }
  }, [activeCrisis?.day, activeCrisis?.title, activeCrisis?.lat, activeCrisis?.lng]);

  useEffect(() => {
    const webglCanvas = webglCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    const container = containerRef.current;
    if (!webglCanvas || !overlayCanvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let size = container.offsetWidth || 320;

    const syncCanvasSizes = () => {
      size = container.offsetWidth || 320;
      overlayCanvas.width = Math.round(size * dpr);
      overlayCanvas.height = Math.round(size * dpr);
    };
    syncCanvasSizes();

    const globe = createGlobe(webglCanvas, {
      devicePixelRatio: dpr,
      width: size,
      height: size,
      phi: phiRef.current,
      theta: thetaRef.current,
      dark: 1,
      diffuse: 1.25,
      mapSamples: 14000,
      mapBrightness: 6.2,
      baseColor: [0.05, 0.16, 0.22],
      markerColor: [1, 0.16, 0.52],
      glowColor: [0.02, 0.58, 0.68],
      markers: [],
    });

    const onResize = () => {
      syncCanvasSizes();
      globe.update({ width: size, height: size });
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);
    window.addEventListener("resize", onResize);

    const ctx2d = overlayCanvas.getContext("2d");
    let rafId = 0;

    const renderFrame = (nowMs) => {
      if (container.offsetWidth > 0 && container.offsetWidth !== size) {
        syncCanvasSizes();
        globe.update({ width: size, height: size });
      }
      // Rotation update: drag velocity, smooth crisis focus, or gentle idle auto-spin
      if (!draggingRef.current) {
        const idleMs = nowMs - lastInteractAtRef.current;
        if (focusTargetRef.current && idleMs > 1200) {
          const { targetPhi, targetTheta } = focusTargetRef.current;
          // Shortest angular delta for phi
          let dPhi = ((targetPhi - phiRef.current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          const dTheta = targetTheta - thetaRef.current;
          phiRef.current += dPhi * 0.06;
          thetaRef.current += dTheta * 0.06;
          if (Math.abs(dPhi) < 0.015 && Math.abs(dTheta) < 0.015) {
            focusTargetRef.current = null;
          }
        } else {
          phiRef.current += velocityRef.current.phi;
          thetaRef.current = Math.max(
            -0.85,
            Math.min(0.85, thetaRef.current + velocityRef.current.theta),
          );
          velocityRef.current.phi *= 0.92;
          velocityRef.current.theta *= 0.92;

          if (idleMs > 900) {
            phiRef.current += 0.0025;
          }
        }
      }

      const phi = phiRef.current;
      const theta = thetaRef.current;

      if (rotationRef?.current) {
        rotationRef.current.phi = phi;
        rotationRef.current.theta = theta;
      }

      globe.update({ phi, theta });

      // Synchronized 2D pixelated outcome overlay
      if (ctx2d) {
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx2d.clearRect(0, 0, size, size);

        const events = eventsRef.current || [];
        for (const evt of events) {
          if (typeof evt.lat !== "number" || typeof evt.lng !== "number") continue;
          const proj = projectLatLng(evt.lat, evt.lng, phi, theta, GLOBE_RADIUS);
          if (proj.z < 0) continue;

          const cx = proj.x * size;
          const cy = proj.y * size;
          const depthAlpha = Math.min(1, 0.35 + (proj.z / GLOBE_RADIUS) * 0.85);
          const isMissed = evt.outcome === "missed";

          let cluster = clusterCacheRef.current.get(evt.id);
          if (!cluster) {
            cluster = getPixelCluster(evt);
            clusterCacheRef.current.set(evt.id, cluster);
          }

          const { blockSize, blocks } = cluster;
          const pitch = blockSize + 1;

          ctx2d.save();
          ctx2d.globalAlpha = depthAlpha;
          ctx2d.shadowBlur = isMissed ? 10 : 8;
          ctx2d.shadowColor = isMissed ? "rgba(255, 59, 59, 0.8)" : "rgba(74, 222, 128, 0.75)";

          for (const b of blocks) {
            const bx = Math.round(cx + b.gx * pitch - blockSize / 2);
            const by = Math.round(cy + b.gy * pitch - blockSize / 2);
            if (isMissed) {
              ctx2d.fillStyle = b.dist < 0.45 ? "#ff3b3b" : "#ef4444";
            } else {
              ctx2d.fillStyle = b.dist < 0.45 ? "#4ade80" : "#22c55e";
            }
            ctx2d.fillRect(bx, by, blockSize, blockSize);
          }
          ctx2d.restore();
        }
      }

      // Synchronized floating active crisis icon pin (DOM transform, zero React re-renders)
      const pinEl = pinRef.current;
      const crisis = activeCrisisRef.current;
      if (pinEl) {
        if (crisis && typeof crisis.lat === "number" && typeof crisis.lng === "number") {
          const proj = projectLatLng(crisis.lat, crisis.lng, phi, theta, GLOBE_RADIUS + 0.03);
          if (proj.z >= 0) {
            const px = proj.x * size;
            const py = proj.y * size;
            pinEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
            pinEl.style.opacity = "1";
            pinEl.style.pointerEvents = "auto";
          } else {
            pinEl.style.opacity = "0";
            pinEl.style.pointerEvents = "none";
          }
        } else {
          pinEl.style.opacity = "0";
          pinEl.style.pointerEvents = "none";
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("resize", onResize);
      globe.destroy();
    };
  }, []);

  const handlePointerDown = (e) => {
    if (e.target.closest("[data-crisis-pin='true']")) return;
    draggingRef.current = true;
    focusTargetRef.current = null;
    lastInteractAtRef.current = performance.now();
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    velocityRef.current = { phi: 0, theta: 0 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };

    const dPhi = dx * 0.0075;
    const dTheta = dy * 0.006;
    phiRef.current += dPhi;
    thetaRef.current = Math.max(-0.85, Math.min(0.85, thetaRef.current + dTheta));
    velocityRef.current = { phi: dPhi * 0.6, theta: dTheta * 0.45 };
    lastInteractAtRef.current = performance.now();
  };

  const handlePointerEnd = (e) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    lastInteractAtRef.current = performance.now();
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const isFanCrisis = activeCrisis?.category === "fan";

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      className={
        "relative z-10 flex items-center justify-center w-full h-full select-none cursor-grab active:cursor-grabbing touch-none " +
        (inCrtViewport ? "bg-[#040a0c]" : "")
      }
    >
      <div
        ref={containerRef}
        className={
          "aspect-square relative " +
          (inCrtViewport ? "h-[96%] max-w-full" : "w-[min(64vh,540px)]")
        }
      >
        <canvas ref={webglCanvasRef} className="w-full h-full opacity-95 block" />
        <canvas
          ref={overlayCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
        />

        {activeCrisis && (
          <button
            ref={pinRef}
            type="button"
            data-crisis-pin="true"
            onClick={(e) => {
              e.stopPropagation();
              playKeyClick();
              onCrisisPinClick?.();
            }}
            style={{ opacity: 0, pointerEvents: "none" }}
            title={`${activeCrisis.region}: ${activeCrisis.title}`}
            className={
              "absolute top-0 left-0 z-20 flex items-center justify-center w-9 h-9 rounded-full border-2 transition-opacity duration-150 cursor-pointer " +
              (isFanCrisis
                ? "border-[#00f0ff] bg-[#050A12]/90 text-[#00f0ff] shadow-[0_0_16px_rgba(0,240,255,0.65)] hover:scale-110"
                : "border-[#ff2a85] bg-[#160510]/90 text-[#ffb800] shadow-[0_0_18px_rgba(255,42,133,0.75)] hover:scale-110")
            }
          >
            <span
              className={
                "absolute inset-0 rounded-full animate-ping opacity-55 " +
                (isFanCrisis ? "bg-[#00f0ff]" : "bg-[#ff2a85]")
              }
            />
            {isFanCrisis ? (
              <Users className="relative w-4 h-4" />
            ) : (
              <AlertTriangle className="relative w-4 h-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
