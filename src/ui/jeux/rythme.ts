/**
 * Le direct, sans affichage : l'ambiance monte à chaque tap et retombe toute seule, d'autant plus vite qu'elle est haute.
 * À chaque hauteur correspond donc un rythme. La zone à tenir se déplace ; taper sans s'arrêter la dépasse toujours.
 */
export interface Live { time: number; level: number; zone: number; goal: number; width: number; nextMove: number; inside: number; hard: number }
export const LIVE_SECONDS = 28;
const GRACE = 2.5;
const TAP = 9;
const FALL = 0.62;
const SPOTS = [16, 34, 52, 68];

/** `hard` : 0 pour un petit public, 1 pour un très grand. */
export const newLive = (hard: number): Live => ({ time: 0, level: 0, zone: 34, goal: 34, width: 34 - 8 * hard, nextMove: 5, inside: 0, hard });
export const tapLive = (x: Live): Live => ({ ...x, level: Math.min(100, x.level + TAP) });
export const insideZone = (x: Live) => Math.abs(x.level - x.zone) <= x.width / 2;
export function stepLive(x: Live, dt: number, random: () => number): Live {
  const time = x.time + dt;
  let { goal, nextMove } = x;
  if (time >= nextMove) {
    const others = SPOTS.filter((s) => s !== goal);
    goal = others[Math.floor(random() * others.length)];
    nextMove = time + 4.6 - 1.2 * x.hard - (time / LIVE_SECONDS) * 0.8;
  }
  const travel = (30 + 14 * x.hard) * dt;
  const zone = Math.abs(goal - x.zone) <= travel ? goal : x.zone + Math.sign(goal - x.zone) * travel;
  const level = Math.max(0, x.level * (1 - FALL * dt));
  const next = { ...x, time, goal, nextMove, zone, level, width: 34 - 8 * x.hard - (time / LIVE_SECONDS) * 6 };
  return { ...next, inside: x.inside + (time > GRACE && insideZone(next) ? dt : 0) };
}
/** Note sur 100 : tenir la zone les neuf dixièmes du temps vaut la note maximale. */
export const liveScore = (x: Live) => Math.round(Math.min(100, (x.inside / ((LIVE_SECONDS - GRACE) * 0.9)) * 100));
