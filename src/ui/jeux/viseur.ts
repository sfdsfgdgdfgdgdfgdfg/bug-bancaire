/**
 * Le direct, sans affichage : un curseur va et vient sur une barre, il faut l'arrêter dans la zone.
 * Douze essais, un seul tap chacun. Laisser passer le curseur trop longtemps compte comme raté.
 */
export type Hit = 'parfait' | 'bon' | 'rate';
export interface Aim { round: number; pos: number; dir: 1 | -1; zone: number; width: number; speed: number; age: number; pause: number; hits: Hit[] }
export const ROUNDS = 12;
const PAUSE = 0.55;
const PATIENCE = 4.2;
/** Un tap parti trop tôt, au moment où l'essai commence, ne compte pas. */
const SETTLE = 0.18;

/** Zone large et curseur lent au début, plus serré à la fin et devant un grand public. `hard` va de 0 à 1. */
function round(n: number, pos: number, dir: 1 | -1, hits: Hit[], hard: number, random: () => number): Aim {
  const k = n / (ROUNDS - 1);
  const width = 24 - 8 * k - 3 * hard;
  const room = 100 - width;
  // Jamais tout près du curseur : taper sans regarder ne tombe pas dedans.
  let zone = width / 2 + random() * room;
  for (let i = 0; i < 12 && Math.abs(zone - pos) < 30; i++) zone = width / 2 + random() * room;
  return { round: n, pos, dir, zone, width, speed: 62 + 42 * k + 14 * hard, age: 0, pause: 0, hits };
}
export const newAim = (hard: number, random: () => number): Aim => round(0, 0, 1, [], hard, random);
const close = (x: Aim, hit: Hit): Aim => ({ ...x, pause: PAUSE, hits: [...x.hits, hit] });
export function tapAim(x: Aim): Aim {
  if (x.pause > 0 || x.age < SETTLE || isOver(x)) return x;
  const off = Math.abs(x.pos - x.zone);
  return close(x, off <= x.width / 6 ? 'parfait' : off <= x.width / 2 ? 'bon' : 'rate');
}
export const isOver = (x: Aim) => x.hits.length >= ROUNDS && x.pause <= 0;
export function stepAim(x: Aim, dt: number, hard: number, random: () => number): Aim {
  if (x.pause > 0) {
    const pause = x.pause - dt;
    if (pause > 0 || x.hits.length >= ROUNDS) return { ...x, pause: Math.max(0, pause) };
    return round(x.round + 1, x.pos, x.dir, x.hits, hard, random);
  }
  let pos = x.pos + x.dir * x.speed * dt; let { dir } = x;
  if (pos >= 100) { pos = 200 - pos; dir = -1; } else if (pos <= 0) { pos = -pos; dir = 1; }
  const next = { ...x, pos, dir, age: x.age + dt };
  return next.age > PATIENCE ? close(next, 'rate') : next;
}
export const aimScore = (x: Aim) => Math.round((x.hits.reduce((n, h) => n + (h === 'parfait' ? 1 : h === 'bon' ? 0.75 : 0), 0) / ROUNDS) * 100);
