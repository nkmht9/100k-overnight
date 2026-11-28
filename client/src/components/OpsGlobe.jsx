import { useEffect, useRef } from "react";
import createGlobe from "cobe";

export default function OpsGlobe({ pings = [] }) {
  const canvasRef = useRef(null);
  const pingsRef = useRef(pings);
  pingsRef.current = pings;

  useEffect(() => {
    let phi = 0;
    let width = 0;

    const onResize = () => {
      if (canvasRef.current) width = canvasRef.current.offsetWidth;
    };
    window.addEventListener("resize", onResize);
    onResize();

    const globe = createGlobe(canvasRef.current, {
      devicePixelRatio: 2,
      width: width * 2,
      height: width * 2,
      phi: 0,
      theta: 0.25,
      dark: 1,
      diffuse: 1.2,
      mapSamples: 14000,
      mapBrightness: 5.5,
      baseColor: [0.06, 0.14, 0.2],
      markerColor: [1, 0.34, 0.22],
      glowColor: [0.12, 0.55, 0.62],
      markers: [],
      onRender: (state) => {
        phi += 0.0035;
        state.phi = phi;
        state.width = width * 2;
        state.height = width * 2;
        state.markers = pingsRef.current
          .filter((p) => typeof p.lat === "number" && typeof p.lng === "number")
          .map((p) => ({
            location: [p.lat, p.lng],
            size: p.severity === "critical" ? 0.1 : p.severity === "high" ? 0.08 : 0.06,
          }));
      },
    });

    return () => {
      globe.destroy();
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="relative flex items-center justify-center w-full h-full select-none pointer-events-none">
      <div className="w-[min(68vh,560px)] aspect-square relative">
        <canvas ref={canvasRef} className="w-full h-full opacity-95" />
      </div>
    </div>
  );
}
