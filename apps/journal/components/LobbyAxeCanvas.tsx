"use client";

import { useEffect, useRef } from "react";

type AxeBranch = { id: string; couleur: string; joursValides?: number; missionsTerminees?: number };
type Props = { branches: AxeBranch[]; selectedId: string; rotation: boolean };

const NFIL = 250;
const M = 24;

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [143, 211, 255];
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

type Fil = { pts: { x: number; y: number; z: number }[]; disc: string; rgb: [number, number, number]; hue: number; seed: number };

/** Axe vivant : l'arbre de lumiere reconstruit en filaments 3D, colore par discipline. */
export default function LobbyAxe({ branches, selectedId, rotation }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selRef = useRef(selectedId);
  selRef.current = selectedId;
  const growthRef = useRef<Record<string, number>>({});
  growthRef.current = Object.fromEntries(branches.map(b => [b.id, Math.min(1, .4 + .6 * (1 - Math.exp(-((b.joursValides ?? 0) + (b.missionsTerminees ?? 0) * .35) / 8)))]));
  const rotationRef = useRef(rotation);
  rotationRef.current = rotation;

  const sig = branches.map((b) => b.id + b.couleur).join(",");

  useEffect(() => {
    const hostEl = wrapRef.current;
    const canvasEl = canvasRef.current;
    if (!hostEl || !canvasEl) return;
    const ctx0 = canvasEl.getContext("2d");
    if (!ctx0) return;
    // Rebind en consts non-null pour que le narrowing traverse les closures (frame/resize).
    const wrap = hostEl;
    const cv = canvasEl;
    const ctx = ctx0;

    const DPR = Math.min(1.6, window.devicePixelRatio || 1);
    const reduce = window.matchMedia("(prefers-reduced-motion:reduce)").matches;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const list = branches.length ? branches : [{ id: "_", couleur: "#8fd3ff" }];
    const N = list.length;
    let W = 0, H = 0, raf = 0, rot = 0, dragging = false, lastX = 0;
    let visible = true, dernierDessin = 0;
    const growth: Record<string, number> = {};
    let fils: Fil[] = [];
    const SP: number[] = [];

    function cm(P: { x: number; y: number; z: number }[], m: number) {
      const out: { x: number; y: number; z: number }[] = [], n = P.length;
      for (let s = 0; s < n - 1; s++) {
        const p0 = P[s - 1] || P[s], p1 = P[s], p2 = P[s + 1], p3 = P[s + 2] || P[s + 1];
        for (let j = 0; j < m; j++) {
          const t = j / m, t2 = t * t, t3 = t2 * t;
          out.push({
            x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
            y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
            z: 0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
          });
        }
      }
      out.push(P[n - 1]);
      return out;
    }

    function build() {
      fils = [];
      for (let i = 0; i < NFIL; i++) {
        const a = rnd(0, 6.283), rr = rnd(0.25, 0.98);
        const rx = Math.cos(a) * rr, rz = Math.sin(a) * rr;
        const a2 = a + rnd(-0.3, 0.3), rr2 = rr * rnd(0.5, 0.72);
        const trunkA = rnd(0, 6.283), trunkR = rnd(0, 0.06);
        const tx = Math.cos(trunkA) * trunkR, tz = Math.sin(trunkA) * trunkR;
        const bAng = rnd(0, 6.283), bR = rnd(0.22, 0.62), tipY = rnd(0.86, 1.12);
        const tipx = Math.cos(bAng) * bR, tipz = Math.sin(bAng) * bR;
        const wig = () => rnd(-0.03, 0.03);
        const P = [
          { x: rx, y: 0, z: rz },
          { x: Math.cos(a2) * rr2, y: 0, z: Math.sin(a2) * rr2 },
          { x: tx, y: 0.20, z: tz },
          { x: tx, y: 0.38, z: tz },
          { x: (tx + tipx) * 0.5 + wig(), y: 0.61, z: (tz + tipz) * 0.5 + wig() },
          { x: tipx, y: tipY, z: tipz },
        ];
        const disc = list[Math.min(N - 1, Math.floor((bAng / 6.283) * N))];
        fils.push({ pts: cm(P, M), disc: disc.id, rgb: hexToRgb(disc.couleur), hue: rnd(188, 210), seed: rnd(0, 60) });
      }
    }
    function resize() {
      W = wrap.clientWidth || 1; H = wrap.clientHeight || 1;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      cv.style.width = W + "px"; cv.style.height = H + "px";
    }
    function frame(t: number) {
      raf = requestAnimationFrame(frame);
      if (!visible || t - dernierDessin < 33) return;
      dernierDessin = t;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!dragging && rotationRef.current) rot += 0.0026;
      const ca = Math.cos(rot), sa = Math.sin(rot);
      const S = Math.min(W * 0.82, H * 0.6), cx = W / 2, gy = H * 0.74, f = 2.8, cp = Math.cos(0.5), sp = Math.sin(0.5);
      const sel = selRef.current;
      for (const [id, target] of Object.entries(growthRef.current)) {
        const value = growth[id] ?? .05;
        growth[id] = reduce ? target : Math.min(target, value + Math.max(.002, (target - value) * .055));
      }
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      // sol lumineux (plan qui recule)
      let g = ctx.createRadialGradient(cx, gy, 0, cx, gy, S * 0.95);
      g.addColorStop(0, "rgba(150,210,255,.24)"); g.addColorStop(.6, "rgba(150,210,255,.07)"); g.addColorStop(1, "rgba(150,210,255,0)");
      ctx.save(); ctx.translate(cx, gy); ctx.scale(1, 0.4); ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, S * 0.95, 0, 6.283); ctx.fill(); ctx.restore();
      // halo couronne
      g = ctx.createRadialGradient(cx, gy - S * 0.9, 0, cx, gy - S * 0.9, S * 0.5);
      g.addColorStop(0, "rgba(205,240,255,.18)"); g.addColorStop(1, "rgba(205,240,255,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < fils.length; i++) {
        const fl = fils[i], P = fl.pts;
        let minY = 1e9, maxY = -1e9, zsum = 0;
        const exposed = Math.max(2, Math.floor(P.length * (growth[fl.disc] ?? .2)));
        for (let k = 0; k < exposed; k++) {
          const p = P[k];
          const rx = p.x * ca - p.z * sa, rz0 = p.x * sa + p.z * ca;
          const y2 = p.y * cp - rz0 * sp, z2 = p.y * sp + rz0 * cp, ps = f / (f + z2);
          const sx = cx + rx * S * ps, sy = gy - y2 * S * ps;
          SP[k * 2] = sx; SP[k * 2 + 1] = sy; if (sy < minY) minY = sy; if (sy > maxY) maxY = sy; zsum += z2;
        }
        const n = exposed, depth = zsum / n;
        const fog = Math.max(0.25, Math.min(1, 0.72 - depth * 0.55));
        const dim = sel && fl.disc !== sel ? 0.16 : 1;
        const grad = ctx.createLinearGradient(0, maxY, 0, minY);
        if (sel && fl.disc === sel) {
          const c = fl.rgb;
          grad.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0)`);
          grad.addColorStop(0.15, `rgba(${c[0]},${c[1]},${c[2]},.85)`);
          grad.addColorStop(0.55, `rgba(${(c[0] + 255) >> 1},${(c[1] + 255) >> 1},${(c[2] + 255) >> 1},.92)`);
          grad.addColorStop(1, "rgba(255,255,255,1)");
        } else {
          grad.addColorStop(0, `hsla(${fl.hue},75%,60%,0)`);
          grad.addColorStop(0.12, `hsla(${fl.hue},78%,62%,.5)`);
          grad.addColorStop(0.40, "rgba(220,245,255,.9)");
          grad.addColorStop(1, "rgba(255,255,255,1)");
        }
        ctx.strokeStyle = grad; ctx.setLineDash([]); ctx.lineWidth = 5.5; ctx.globalAlpha = 0.09 * fog * dim;
        ctx.beginPath(); ctx.moveTo(SP[0], SP[1]); for (let k = 1; k < n; k++) ctx.lineTo(SP[k * 2], SP[k * 2 + 1]); ctx.stroke();
        ctx.lineWidth = 1.7; ctx.globalAlpha = 0.62 * fog * dim;
        ctx.setLineDash([5, 13]); ctx.lineDashOffset = reduce ? fl.seed : fl.seed - t * 0.05;
        ctx.beginPath(); ctx.moveTo(SP[0], SP[1]); for (let k = 1; k < n; k++) ctx.lineTo(SP[k * 2], SP[k * 2 + 1]); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = .85 * fog * dim;
        ctx.fillStyle = "#d8faff"; ctx.beginPath(); ctx.arc(SP[(n-1)*2], SP[(n-1)*2+1], 2.1, 0, 6.283); ctx.fill();
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }

    resize(); build();
    const ro = new ResizeObserver(resize); ro.observe(wrap);
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(wrap);
    const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; wrap.setPointerCapture(e.pointerId); };
    const onMove = (e: PointerEvent) => { if (dragging) { rot += (e.clientX - lastX) * 0.007; lastX = e.clientX; } };
    const onUp = () => { dragging = false; };
    wrap.addEventListener("pointerdown", onDown);
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointercancel", onUp);
    window.addEventListener("pointerup", onUp);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      wrap.removeEventListener("pointerdown", onDown);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointercancel", onUp);
      window.removeEventListener("pointerup", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  return (
    <div ref={wrapRef} className="lobby-axe">
      <canvas ref={canvasRef} className="lobby-axe-canvas" />
    </div>
  );
}
