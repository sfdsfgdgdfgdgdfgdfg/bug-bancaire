import { useEffect, useRef, useState } from 'react';
import { calm, cap, roll, useLoop, type GameProps } from './outils';

const W = 330; const H = 430; const LANE = W / 3;
/** Vitesse de départ et accélération, écart entre obstacles (début, fin), vies, chance d'un second obstacle et moment où il apparaît, colis pour le maximum. */
const LEVELS = [
  { speed: 170, gain: 4, every: [1.1, 0.78], lives: 3, twin: 0.12, from: 12, goal: 11 },
  { speed: 210, gain: 6, every: [0.92, 0.58], lives: 3, twin: 0.35, from: 7, goal: 16 },
  { speed: 250, gain: 8, every: [0.8, 0.48], lives: 3, twin: 0.45, from: 5, goal: 20 },
  { speed: 290, gain: 10, every: [0.7, 0.42], lives: 2, twin: 0.55, from: 3, goal: 23 },
];
interface Thing { lane: number; y: number; kind: 'car' | 'cone' | 'box'; color: string; gone?: boolean }

export function Livraison({ tier, onEnd }: GameProps) {
  const L = LEVELS[tier];
  const canvas = useRef<HTMLCanvasElement>(null);
  const s = useRef({ lane: 1, x: LANE * 1.5, things: [] as Thing[], next: 0.6, lives: L.lives, boxes: 0, hurt: 0, road: 0, over: false });
  const [hud, setHud] = useState({ lives: L.lives, boxes: 0, left: 35 });
  const steer = (d: number) => { s.current.lane = Math.max(0, Math.min(2, s.current.lane + d)); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') steer(-1); if (e.key === 'ArrowRight') steer(1); };
    window.addEventListener('keydown', key);
    const c = canvas.current!; const r = Math.min(3, devicePixelRatio || 1);
    c.width = W * r; c.height = H * r; c.getContext('2d')!.scale(r, r);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useLoop((dt, t) => {
    const g = s.current; const x = canvas.current?.getContext('2d');
    if (!x || g.over) return;
    const speed = (L.speed + t * L.gain) * (calm() ? 0.75 : 1);
    g.road = (g.road + speed * dt) % 60;
    g.hurt = Math.max(0, g.hurt - dt);
    g.x += (LANE * (g.lane + 0.5) - g.x) * Math.min(1, dt * 16);
    if (t >= g.next) {
      g.next = t + L.every[0] + (L.every[1] - L.every[0]) * Math.min(1, t / 28);
      const free = [0, 1, 2].filter((l) => !g.things.some((o) => o.lane === l && o.y < 60));
      const lane = free[roll(free.length)] ?? 1;
      g.things.push({ lane, y: -60, kind: Math.random() < 0.42 ? 'box' : Math.random() < 0.75 ? 'car' : 'cone', color: ['#e23d32', '#1467d6', '#6b4fa8', '#fff'][roll(4)] });
      // Jamais trois voies bouchées : un second obstacle au plus.
      if (t > L.from && Math.random() < L.twin) { const l2 = (lane + 1 + roll(2)) % 3; g.things.push({ lane: l2, y: -60, kind: Math.random() < 0.4 ? 'box' : 'car', color: '#8d7889' }); }
    }
    for (const o of g.things) {
      o.y += speed * dt;
      if (o.gone || Math.abs(o.y - (H - 70)) > 44 || Math.abs(LANE * (o.lane + 0.5) - g.x) > 48) continue;
      if (o.kind === 'box') { o.gone = true; g.boxes++; } else if (!g.hurt) { o.gone = true; g.lives--; g.hurt = 1; }
    }
    g.things = g.things.filter((o) => o.y < H + 70 && !o.gone);

    x.fillStyle = '#4b4358'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#ffe08a'; for (let y = -60 + g.road; y < H; y += 60) { x.fillRect(LANE - 2, y, 4, 30); x.fillRect(LANE * 2 - 2, y, 4, 30); }
    x.fillStyle = '#e8dfe6'; x.fillRect(0, 0, 6, H); x.fillRect(W - 6, 0, 6, H);
    const box = (a: number, b: number, w: number, h: number, r: number, c: string) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
    for (const o of g.things) {
      const cx = LANE * (o.lane + 0.5);
      if (o.kind === 'car') { box(cx - 25, o.y - 36, 50, 78, 12, '#0003'); box(cx - 25, o.y - 40, 50, 78, 12, o.color); box(cx - 19, o.y - 22, 38, 16, 4, '#bfe9ee'); box(cx - 19, o.y + 14, 38, 11, 4, '#2b0c29'); box(cx - 21, o.y + 32, 10, 6, 2, '#ff6b5e'); box(cx + 11, o.y + 32, 10, 6, 2, '#ff6b5e'); }
      else if (o.kind === 'cone') { x.fillStyle = '#ff7a2e'; x.beginPath(); x.moveTo(cx, o.y - 24); x.lineTo(cx + 18, o.y + 18); x.lineTo(cx - 18, o.y + 18); x.fill(); box(cx - 24, o.y + 16, 48, 8, 3, '#d85a12'); box(cx - 10, o.y - 2, 20, 7, 1, '#fff'); }
      else { box(cx - 19, o.y - 15, 38, 34, 4, '#b97a3c'); box(cx - 19, o.y - 19, 38, 34, 4, '#e0a35e'); box(cx - 4, o.y - 19, 8, 34, 0, '#f7b916'); }
    }
    if (!(g.hurt && Math.floor(g.hurt * 4) % 2)) {
      const y = H - 70; const tilt = (LANE * (g.lane + 0.5) - g.x) / 120;
      x.save(); x.translate(g.x, y); x.rotate(tilt);
      box(-6, -38, 12, 20, 5, '#14051f'); box(-6, 26, 12, 20, 5, '#14051f'); box(-13, -26, 26, 58, 11, '#00a896'); box(-27, -24, 54, 6, 3, '#2b0c29');
      box(-18, 10, 36, 28, 5, '#f7b916'); box(-18, 10, 36, 8, 4, '#ffd55c'); x.fillStyle = '#e23d32'; x.beginPath(); x.arc(0, -4, 13, 0, 7); x.fill(); box(-10, -14, 20, 7, 3, '#bfe9ee');
      x.restore();
    }
    const left = Math.max(0, 35 - t);
    if (g.lives !== hud.lives || g.boxes !== hud.boxes || Math.ceil(left) !== hud.left) setHud({ lives: g.lives, boxes: g.boxes, left: Math.ceil(left) });
    if (g.lives <= 0 || left <= 0) { g.over = true; onEnd(cap((Math.min(35, t) / 35) * 35 + (g.boxes / L.goal) * 65)); }
  });
  return (
    <>
      <div className="jbar"><div className="gauge"><i style={{ width: `${(hud.left / 35) * 100}%` }} /></div><b>{hud.boxes} colis, {hud.lives} {hud.lives > 1 ? 'vies' : 'vie'}</b></div>
      <canvas ref={canvas} className="route" style={{ aspectRatio: `${W}/${H}` }} aria-label="Route à trois voies"
        onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); steer(e.clientX - r.left < r.width / 2 ? -1 : 1); }} />
      <div className="duo"><button onPointerDown={() => steer(-1)} aria-label="Aller à gauche">Gauche</button><button onPointerDown={() => steer(1)} aria-label="Aller à droite">Droite</button></div>
    </>
  );
}
