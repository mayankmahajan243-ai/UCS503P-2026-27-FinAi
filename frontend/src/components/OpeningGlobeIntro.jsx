import React, { useEffect, useRef, useState, useCallback } from "react";

const HOLD_DURATION_MS = 5600;
const EXIT_DURATION_MS = 850;
const SKIP_DURATION_MS = 380;

const DEG2RAD = Math.PI / 180;

// Simplified continent/island [lon, lat] polygons for crisp dot-matrix earth rendering
const LAND_POLYGONS = [
  // North & Central America
  [[-166,65],[-162,70],[-140,70],[-125,70],[-110,73],[-95,74],[-82,69],[-78,62],[-65,60],[-55,52],[-60,46],[-67,45],[-71,41],[-76,35],[-81,31],[-80,25],[-82,25],[-83,29],[-89,30],[-97,26],[-96,19],[-90,21],[-87,21],[-88,16],[-83,14],[-83,9],[-78,8],[-80,7],[-85,10],[-92,14],[-105,20],[-110,24],[-114,31],[-117,32],[-122,38],[-124,43],[-124,49],[-131,55],[-140,59],[-152,60],[-161,58],[-165,62]],
  // Greenland
  [[-55,68],[-52,76],[-35,82],[-18,81],[-20,72],[-35,66],[-44,60],[-51,64]],
  // South America
  [[-78,9],[-72,12],[-62,10],[-50,1],[-35,-6],[-38,-13],[-41,-22],[-48,-26],[-53,-33],[-58,-38],[-65,-43],[-68,-52],[-72,-54],[-75,-46],[-72,-35],[-70,-20],[-77,-12],[-81,-5],[-79,2]],
  // Europe + Scandinavia
  [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8,54],[8,57],[5,61],[12,66],[20,70],[30,70],[40,67],[55,68],[60,60],[55,50],[46,45],[38,45],[30,46],[28,41],[24,38],[22,37],[19,40],[15,38],[12,42],[9,44],[4,43],[0,39],[-5,36]],
  // Great Britain & Ireland
  [[-10,52],[-6,55],[-5,58],[-1,57],[1,52],[-5,50],[-9,52]],
  // Africa
  [[-17,15],[-13,28],[-6,36],[3,37],[11,37],[11,33],[20,32],[32,31],[39,21],[43,12],[51,12],[45,2],[40,-5],[40,-15],[35,-24],[28,-33],[18,-35],[15,-26],[12,-16],[12,-5],[9,4],[2,6],[-8,5],[-15,11]],
  // Madagascar
  [[44,-25],[47,-25],[50,-15],[49,-12],[44,-18]],
  // Asia (Middle East, India, East & SE Asia, Siberia)
  [[32,31],[36,36],[42,41],[50,40],[54,44],[60,55],[60,68],[75,72],[100,76],[130,72],[165,67],[176,65],[162,59],[158,52],[142,54],[135,44],[129,40],[126,35],[121,39],[119,35],[122,30],[117,24],[109,20],[108,12],[104,2],[100,6],[98,15],[92,22],[87,21],[80,13],[77,8],[72,19],[68,23],[61,25],[56,26],[49,29],[58,22],[52,15],[44,13],[39,21],[35,28]],
  // Japan
  [[130,32],[132,34],[137,35],[141,38],[145,44],[141,45],[139,39],[134,35],[130,33]],
  // Borneo & Sumatra / Java / Sulawesi region
  [[96,5],[104,-5],[106,-6],[114,-8],[114,-3],[118,5],[110,2],[104,-1]],
  // Australia
  [[114,-22],[122,-17],[131,-12],[136,-12],[137,-15],[142,-11],[146,-18],[153,-27],[151,-34],[147,-38],[139,-36],[133,-33],[122,-34],[115,-34],[114,-27]],
  // New Zealand
  [[167,-46],[172,-43],[178,-37],[174,-35],[170,-42]],
];

// Selective global financial centers with warm amber or teal accents
const FINANCIAL_HUBS = [
  { lon: 72.88,  lat: 19.07, color: "amber", strength: 1.0 },  // Mumbai (NSE)
  { lon: -0.12,  lat: 51.51, color: "teal",  strength: 0.9 },  // London (LSE)
  { lon: -74.01, lat: 40.71, color: "amber", strength: 0.95 }, // New York (NYSE)
  { lon: 139.69, lat: 35.69, color: "teal",  strength: 0.9 },  // Tokyo (TSE)
  { lon: 103.82, lat: 1.35,  color: "amber", strength: 0.85 }, // Singapore (SGX)
  { lon: 114.17, lat: 22.32, color: "amber", strength: 0.85 }, // Hong Kong (HKEX)
  { lon: 8.68,   lat: 50.11, color: "teal",  strength: 0.78 }, // Frankfurt (FWB)
  { lon: 55.27,  lat: 25.20, color: "teal",  strength: 0.76 }, // Dubai (DFM)
  { lon: 151.21, lat: -33.87, color: "teal", strength: 0.72 }, // Sydney (ASX)
  { lon: -46.63, lat: -23.55, color: "amber", strength: 0.72 }, // Sao Paulo (B3)
];

// Great-circle telemetry arcs connecting hubs
const HUB_ARCS = [
  [0, 1, "amber"], // Mumbai <-> London
  [1, 2, "teal"],  // London <-> New York
  [0, 4, "amber"], // Mumbai <-> Singapore
  [4, 3, "teal"],  // Singapore <-> Tokyo
  [0, 7, "teal"],  // Mumbai <-> Dubai
  [5, 8, "amber"], // Hong Kong <-> Sydney
];

function pointInPolygon(lon, lat, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = (yi > lat) !== (yj > lat) &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isLand(lon, lat) {
  for (let i = 0; i < LAND_POLYGONS.length; i++) {
    if (pointInPolygon(lon, lat, LAND_POLYGONS[i])) return true;
  }
  return false;
}

function latLonToVec(lonDeg, latDeg) {
  const lon = lonDeg * DEG2RAD;
  const lat = latDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return {
    x: cosLat * Math.sin(lon),
    y: Math.sin(lat),
    z: cosLat * Math.cos(lon),
  };
}

// Precompute uniform Fibonacci sphere dot-matrix land lattice once
function buildGlobeGeometry() {
  const landDots = [];
  const totalSamples = 5600;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < totalSamples; i++) {
    const y = 1 - (i / (totalSamples - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * radiusAtY;
    const z = Math.sin(theta) * radiusAtY;

    const lat = Math.asin(y) / DEG2RAD;
    const lon = Math.atan2(x, z) / DEG2RAD;

    if (isLand(lon, lat)) {
      landDots.push({
        x: Math.cos(lat * DEG2RAD) * Math.sin(lon * DEG2RAD),
        y: Math.sin(lat * DEG2RAD),
        z: Math.cos(lat * DEG2RAD) * Math.cos(lon * DEG2RAD),
        lonRad: lon * DEG2RAD,
        latRad: lat * DEG2RAD,
      });
    }
  }

  const hubs = FINANCIAL_HUBS.map((h) => ({
    ...h,
    ...latLonToVec(h.lon, h.lat),
  }));

  const arcs = HUB_ARCS.map(([aIdx, bIdx, color]) => {
    const a = hubs[aIdx];
    const b = hubs[bIdx];
    const pts = [];
    const steps = 36;
    const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
    const omega = Math.acos(dot);
    const sinOmega = Math.sin(omega) || 1e-4;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const wA = Math.sin((1 - t) * omega) / sinOmega;
      const wB = Math.sin(t * omega) / sinOmega;
      const elev = 1 + Math.sin(t * Math.PI) * 0.14;
      pts.push({
        x: (wA * a.x + wB * b.x) * elev,
        y: (wA * a.y + wB * b.y) * elev,
        z: (wA * a.z + wB * b.z) * elev,
      });
    }
    return { pts, color };
  });

  // Subtle ambient space micro-particles around the sphere
  const dust = [];
  for (let i = 0; i < 42; i++) {
    const a = (i * 137.508) % 360;
    const r = 1.18 + ((i * 29) % 45) / 100;
    const speed = 0.08 + ((i * 17) % 20) / 100;
    dust.push({
      angle: a * DEG2RAD,
      radiusMult: r,
      yBias: (((i * 53) % 100) / 50 - 1) * 0.72,
      size: i % 5 === 0 ? 1.5 : 0.95,
      color: i % 7 === 0 ? "amber" : i % 5 === 0 ? "teal" : "slate",
      speed,
    });
  }

  return { landDots, hubs, arcs, dust };
}

function rotatePoint(p, yaw, tilt) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const x1 = p.x * cy + p.z * sy;
  const z1 = -p.x * sy + p.z * cy;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const y2 = p.y * ct - z1 * st;
  const z2 = p.y * st + z1 * ct;
  return { x: x1, y: y2, z: z2 };
}

function StaticSvgGlobeFallback() {
  return (
    <svg
      className="intro-svg-fallback"
      viewBox="0 0 400 400"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="fsGlobeFill" cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#141c29" />
          <stop offset="65%" stopColor="#080c12" />
          <stop offset="100%" stopColor="#030508" />
        </radialGradient>
        <radialGradient id="fsAmberGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="fsTealGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="158" fill="url(#fsGlobeFill)" stroke="rgba(226,232,240,0.22)" strokeWidth="1.2" />
      {[-60, -30, 0, 30, 60].map((lat) => {
        const ry = Math.cos(lat * DEG2RAD) * 158;
        const cy = 200 - Math.sin(lat * DEG2RAD) * 158;
        return (
          <ellipse
            key={lat}
            cx="200"
            cy={cy}
            rx={ry}
            ry={ry * 0.22}
            fill="none"
            stroke="rgba(203,213,225,0.10)"
            strokeWidth="0.9"
          />
        );
      })}
      {[0.28, 0.58, 0.88].map((scaleX, i) => (
        <ellipse
          key={i}
          cx="200"
          cy="200"
          rx={158 * scaleX}
          ry="158"
          fill="none"
          stroke="rgba(203,213,225,0.09)"
          strokeWidth="0.9"
        />
      ))}
      <circle cx="242" cy="172" r="16" fill="url(#fsAmberGlow)" />
      <circle cx="242" cy="172" r="3" fill="#fbbf24" />
      <circle cx="176" cy="138" r="14" fill="url(#fsTealGlow)" />
      <circle cx="176" cy="138" r="2.6" fill="#2dd4bf" />
      <circle cx="272" cy="196" r="12" fill="url(#fsAmberGlow)" />
      <circle cx="272" cy="196" r="2.4" fill="#f59e0b" />
      <path d="M 176 138 Q 214 118 242 172" fill="none" stroke="rgba(245,158,11,0.55)" strokeWidth="1.3" />
      <path d="M 242 172 Q 262 174 272 196" fill="none" stroke="rgba(45,212,191,0.55)" strokeWidth="1.3" />
    </svg>
  );
}

export default function OpeningGlobeIntro({ onStartExit, onFinish }) {
  const canvasRef = useRef(null);
  const geometryRef = useRef(null);
  const [phase, setPhase] = useState("playing"); // "playing" | "exiting"
  const [canvasFailed, setCanvasFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const finishedRef = useRef(false);
  const exitingRef = useRef(false);

  const beginExit = useCallback((isSkip = false) => {
    if (exitingRef.current || finishedRef.current) return;
    exitingRef.current = true;
    setPhase("exiting");
    onStartExit?.();
    const fadeMs = reducedMotion ? 220 : (isSkip ? SKIP_DURATION_MS : EXIT_DURATION_MS);
    window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onFinish?.();
      }
    }, fadeMs);
  }, [onStartExit, onFinish, reducedMotion]);

  // Listen to reduced-motion preference changes & Escape key to skip
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onMq = (e) => setReducedMotion(e.matches);
    mq?.addEventListener?.("change", onMq);

    const onKey = (e) => {
      if (e.key === "Escape") beginExit(true);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      mq?.removeEventListener?.("change", onMq);
      window.removeEventListener("keydown", onKey);
    };
  }, [beginExit]);

  // Auto-transition timer (brief under reduced motion, ~5.6s otherwise)
  useEffect(() => {
    const holdMs = reducedMotion ? 1600 : HOLD_DURATION_MS;
    const timer = window.setTimeout(() => beginExit(false), holdMs);
    return () => window.clearTimeout(timer);
  }, [beginExit, reducedMotion]);

  // Canvas 2D digital globe renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let ctx;
    try {
      ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D context unavailable");
    } catch {
      setCanvasFailed(true);
      return;
    }

    if (!geometryRef.current) {
      geometryRef.current = buildGlobeGeometry();
    }
    const { landDots, hubs, arcs, dust } = geometryRef.current;

    let animId = 0;
    const startTime = performance.now();
    // Initial yaw ~ -0.75 rad sweeps Europe/Africa -> Middle East -> India (NSE) -> East Asia
    const baseYaw = -0.82;
    const tilt = 0.28;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const drawFrame = (now) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const elapsed = reducedMotion ? 2200 : Math.max(0, now - startTime);
      const tSec = elapsed / 1000;

      if (!reducedMotion && !exitingRef.current) {
        setProgress(Math.min(1, elapsed / HOLD_DURATION_MS));
      }

      ctx.clearRect(0, 0, w, h);

      // Subtle analytical coordinate grid behind the globe
      const gridStep = w < 640 ? 38 : 48;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.028)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = (w / 2) % gridStep; gx < w; gx += gridStep) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = (h / 2) % gridStep; gy < h; gy += gridStep) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();

      const cx = w / 2;
      const cy = h * 0.485;
      const R = Math.min(w * (w < 640 ? 0.39 : 0.29), h * 0.35, 315);
      const yaw = baseYaw - tSec * 0.145;

      // Ambient outer rim halo
      const outerHalo = ctx.createRadialGradient(cx, cy, R * 0.84, cx, cy, R * 1.32);
      outerHalo.addColorStop(0, "rgba(148, 163, 184, 0.10)");
      outerHalo.addColorStop(0.45, "rgba(20, 184, 166, 0.045)");
      outerHalo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = outerHalo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.32, 0, Math.PI * 2);
      ctx.fill();

      // Subtle orbiting dust particles
      dust.forEach((d) => {
        const ang = d.angle + tSec * d.speed;
        const px = cx + Math.cos(ang) * R * d.radiusMult;
        const py = cy + Math.sin(ang) * R * d.radiusMult * 0.36 + d.yBias * R * 0.72;
        ctx.fillStyle =
          d.color === "amber"
            ? "rgba(245, 158, 11, 0.42)"
            : d.color === "teal"
              ? "rgba(45, 212, 191, 0.38)"
              : "rgba(203, 213, 225, 0.25)";
        ctx.beginPath();
        ctx.arc(px, py, d.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // Sphere dark charcoal body fill
      const sphereGrad = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.28, R * 0.1, cx, cy, R);
      sphereGrad.addColorStop(0, "#121721");
      sphereGrad.addColorStop(0.58, "#080b10");
      sphereGrad.addColorStop(1, "#030406");
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      // Fine latitude & longitude spherical graticule lines
      for (let latDeg = -60; latDeg <= 60; latDeg += 30) {
        ctx.beginPath();
        let started = false;
        for (let lonDeg = -180; lonDeg <= 180; lonDeg += 8) {
          const rp = rotatePoint(latLonToVec(lonDeg, latDeg), yaw, tilt);
          if (rp.z > 0) {
            const sx = cx + rp.x * R;
            const sy = cy - rp.y * R;
            if (!started) {
              ctx.moveTo(sx, sy);
              started = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = latDeg === 0 ? "rgba(226, 232, 240, 0.14)" : "rgba(203, 213, 225, 0.07)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      for (let lonDeg = -180; lonDeg < 180; lonDeg += 30) {
        ctx.beginPath();
        let started = false;
        for (let latDeg = -84; latDeg <= 84; latDeg += 6) {
          const rp = rotatePoint(latLonToVec(lonDeg, latDeg), yaw, tilt);
          if (rp.z > 0) {
            const sx = cx + rp.x * R;
            const sy = cy - rp.y * R;
            if (!started) {
              ctx.moveTo(sx, sy);
              started = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = "rgba(203, 213, 225, 0.07)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Sweeping spotlight wave center longitudes (amber & teal sweep across regions)
      const amberSweepLon = ((tSec * 0.72) % (Math.PI * 2)) - Math.PI;
      const tealSweepLon = (((tSec * 0.55) + 2.4) % (Math.PI * 2)) - Math.PI;

      // Render back-hemisphere dots faintly first, then crisp front-hemisphere dots
      const backDots = [];
      const frontDots = [];
      for (let i = 0; i < landDots.length; i++) {
        const d = landDots[i];
        const rp = rotatePoint(d, yaw, tilt);
        if (rp.z < 0) {
          backDots.push({ sx: cx + rp.x * R, sy: cy - rp.y * R, z: rp.z });
        } else {
          // Angular distance to sweeping regional illumination waves
          const dAmber = Math.abs(Math.atan2(Math.sin(d.lonRad - amberSweepLon), Math.cos(d.lonRad - amberSweepLon)));
          const dTeal = Math.abs(Math.atan2(Math.sin(d.lonRad - tealSweepLon), Math.cos(d.lonRad - tealSweepLon)));
          const amberGlow = Math.max(0, 1 - dAmber / 0.52);
          const tealGlow = Math.max(0, 1 - dTeal / 0.48);
          frontDots.push({
            sx: cx + rp.x * R,
            sy: cy - rp.y * R,
            z: rp.z,
            amberGlow: amberGlow * amberGlow,
            tealGlow: tealGlow * tealGlow,
          });
        }
      }

      ctx.fillStyle = "rgba(148, 163, 184, 0.12)";
      for (let i = 0; i < backDots.length; i++) {
        const p = backDots[i];
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < frontDots.length; i++) {
        const p = frontDots[i];
        const depthAlpha = 0.34 + p.z * 0.62;
        const size = (w < 640 ? 1.25 : 1.55) + p.z * 0.65;

        if (p.amberGlow > 0.14 && p.amberGlow >= p.tealGlow) {
          const blend = Math.min(1, p.amberGlow * 0.95);
          ctx.fillStyle = `rgba(245, 178, 52, ${(depthAlpha * (0.45 + blend * 0.55)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, size + blend * 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.tealGlow > 0.14) {
          const blend = Math.min(1, p.tealGlow * 0.95);
          ctx.fillStyle = `rgba(45, 212, 191, ${(depthAlpha * (0.45 + blend * 0.55)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, size + blend * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(218, 224, 232, ${depthAlpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Great-circle arcs + moving signal packet
      for (let a = 0; a < arcs.length; a++) {
        const arc = arcs[a];
        const isAmber = arc.color === "amber";
        ctx.beginPath();
        let moved = false;
        const projected = [];
        for (let s = 0; s < arc.pts.length; s++) {
          const rp = rotatePoint(arc.pts[s], yaw, tilt);
          projected.push(rp);
          if (rp.z > -0.08) {
            const sx = cx + rp.x * R;
            const sy = cy - rp.y * R;
            if (!moved) {
              ctx.moveTo(sx, sy);
              moved = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          } else {
            moved = false;
          }
        }
        ctx.strokeStyle = isAmber ? "rgba(245, 158, 11, 0.34)" : "rgba(45, 212, 191, 0.32)";
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Moving packet along arc
        const packetIdx = Math.floor(((tSec * 0.42 + a * 0.19) % 1) * (projected.length - 1));
        const pp = projected[packetIdx];
        if (pp && pp.z > 0) {
          const px = cx + pp.x * R;
          const py = cy - pp.y * R;
          ctx.fillStyle = isAmber ? "#fbbf24" : "#5eead4";
          ctx.beginPath();
          ctx.arc(px, py, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Financial hub pulses + radial spikes
      for (let i = 0; i < hubs.length; i++) {
        const hub = hubs[i];
        const rp = rotatePoint(hub, yaw, tilt);
        if (rp.z <= 0.02) continue;

        const baseX = cx + rp.x * R;
        const baseY = cy - rp.y * R;
        const pulse = 0.5 + 0.5 * Math.sin(tSec * 2.8 + i * 1.1);
        const spikeLen = R * (0.07 + 0.06 * hub.strength * (0.65 + 0.35 * pulse));
        const tipX = cx + rp.x * (R + spikeLen);
        const tipY = cy - rp.y * (R + spikeLen);
        const isAmber = hub.color === "amber";

        // Soft radial bloom
        const glowR = 14 + pulse * 8;
        const bloom = ctx.createRadialGradient(baseX, baseY, 1, baseX, baseY, glowR);
        bloom.addColorStop(0, isAmber ? "rgba(245, 158, 11, 0.55)" : "rgba(45, 212, 191, 0.5)");
        bloom.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(baseX, baseY, glowR, 0, Math.PI * 2);
        ctx.fill();

        // Radial telemetry spike
        const spikeGrad = ctx.createLinearGradient(baseX, baseY, tipX, tipY);
        spikeGrad.addColorStop(0, isAmber ? "rgba(251, 191, 36, 0.95)" : "rgba(45, 212, 191, 0.95)");
        spikeGrad.addColorStop(1, isAmber ? "rgba(245, 158, 11, 0.05)" : "rgba(45, 212, 191, 0.05)");
        ctx.strokeStyle = spikeGrad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        // Core hub dot
        ctx.fillStyle = isAmber ? "#fde68a" : "#99f6e4";
        ctx.beginPath();
        ctx.arc(baseX, baseY, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp Fresnel edge ring
      ctx.strokeStyle = "rgba(226, 232, 240, 0.22)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      if (!reducedMotion) {
        animId = window.requestAnimationFrame(drawFrame);
      }
    };

    if (reducedMotion) {
      drawFrame(performance.now());
    } else {
      animId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      window.removeEventListener("resize", resize);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, [reducedMotion]);

  return (
    <div
      className={`intro-overlay ${phase === "exiting" ? "is-exiting" : ""} ${reducedMotion ? "is-reduced" : ""}`}
      role="dialog"
      aria-label="FinSight AI Opening Experience"
    >
      {/* Subtle brand signature top-left */}
      <div className="intro-brand">
        <span className="intro-brand-mark">F</span>
        <div className="intro-brand-text">
          <strong>FinSight</strong>
          <span>Global Market Intelligence</span>
        </div>
      </div>

      {/* Main globe stage */}
      <div className="intro-stage">
        {canvasFailed ? (
          <StaticSvgGlobeFallback />
        ) : (
          <canvas ref={canvasRef} className="intro-canvas" />
        )}
      </div>

      {/* Minimal footer controls */}
      <div className="intro-footer">
        <div className="intro-caption">
          <span className="intro-caption-dot" />
          <span>GLOBAL FINANCIAL TOPOLOGY · INITIALIZING WORKSPACE</span>
        </div>

        <div className="intro-actions">
          <div className="intro-progress-track" aria-hidden="true">
            <div
              className="intro-progress-fill"
              style={{ width: `${reducedMotion ? 100 : Math.round(progress * 100)}%` }}
            />
          </div>

          <button
            type="button"
            className="intro-skip-btn"
            onClick={() => beginExit(true)}
            aria-label="Skip intro"
          >
            Skip intro
          </button>
        </div>
      </div>
    </div>
  );
}
