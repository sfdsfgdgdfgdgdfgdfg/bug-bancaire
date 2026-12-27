/** Règles des nouveaux petits boulots, sans affichage, pour pouvoir les vérifier. */
export type Dice = () => number;
const pickOf = (n: number, rnd: Dice) => Math.floor(rnd() * n);

/* Caisse : tout est en centimes. */
export const MONEY = [2000, 1000, 500, 200, 100, 50, 20, 10] as const;
export const CAISSE = [
  { step: 100, max: 900, goal: 10, shown: true, items: 1 },
  { step: 50, max: 1900, goal: 9, shown: false, items: 1 },
  { step: 10, max: 4900, goal: 8, shown: false, items: 1 },
  { step: 10, max: 4500, goal: 8, shown: false, items: 2 },
];
export interface Client { prices: number[]; gives: number; due: number }
export function newClient(tier: number, rnd: Dice = Math.random): Client {
  const L = CAISSE[tier];
  const prices = Array.from({ length: L.items }, () => L.step * (1 + pickOf(Math.floor(L.max / L.items / L.step), rnd)));
  const total = prices.reduce((a, b) => a + b, 0);
  const gives = [500, 1000, 2000, 5000].find((n) => n > total)!;
  return { prices, gives, due: gives - total };
}

/* Plomberie : un tuyau est un masque de sorties. 1 haut, 2 droite, 4 bas, 8 gauche. */
export const PLOMBERIE = [{ size: 3, goal: 6 }, { size: 4, goal: 5 }, { size: 5, goal: 4 }, { size: 6, goal: 3 }];
const MOVES = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export const turn = (m: number) => ((m << 1) | (m >> 3)) & 15;
/** Cases atteintes par l'eau, qui entre en haut à gauche et doit sortir en bas à droite. */
export function flow(pipes: number[], size: number): { wet: Set<number>; done: boolean } {
  const wet = new Set<number>();
  if (pipes[0] & 8) wet.add(0);
  for (const at of wet) MOVES.forEach(([dx, dy], d) => {
    const x = (at % size) + dx; const y = Math.floor(at / size) + dy; const to = y * size + x;
    if (x >= 0 && y >= 0 && x < size && y < size && pipes[at] & (1 << d) && pipes[to] & (1 << ((d + 2) % 4))) wet.add(to);
  });
  const last = size * size - 1;
  return { wet, done: wet.has(last) && !!(pipes[last] & 2) };
}
/** Grille toujours faisable : un chemin est tracé d'abord, puis chaque tuyau est tourné au hasard. */
export function newPipes(size: number, rnd: Dice = Math.random): number[] {
  const last = size * size - 1;
  const seen = new Set([0]);
  const walk = (at: number): number[] | null => {
    if (at === last) return [at];
    const ways = MOVES.map((m) => [m, rnd()] as const).sort((a, b) => a[1] - b[1]);
    for (const [[dx, dy]] of ways) {
      const x = (at % size) + dx; const y = Math.floor(at / size) + dy; const to = y * size + x;
      if (x < 0 || y < 0 || x >= size || y >= size || seen.has(to)) continue;
      seen.add(to);
      const rest = walk(to);
      if (rest) return [at, ...rest];
    }
    return null;
  };
  const path = walk(0)!;
  const pipes = Array.from({ length: size * size }, () => [3, 5, 7][pickOf(3, rnd)]);
  const way = (a: number, b: number) => MOVES.findIndex(([dx, dy]) => b - a === dy * size + dx);
  path.forEach((at, i) => { pipes[at] = (i ? 1 << way(at, path[i - 1]) : 8) | (i < path.length - 1 ? 1 << way(at, path[i + 1]) : 2); });
  for (let i = 0; i < pipes.length; i++) for (let k = pickOf(4, rnd); k > 0; k--) pipes[i] = turn(pipes[i]);
  while (flow(pipes, size).done) pipes[0] = turn(pipes[0]);
  return pipes;
}

/* Plateau : un pendule à l'envers. `hand` : -1 pousse à gauche, 1 à droite, 0 laisse. */
export const PLATEAU = [
  { fall: 1.1, gust: 0.6, glasses: 3 }, { fall: 1.5, gust: 0.9, glasses: 3 }, { fall: 2, gust: 1.2, glasses: 3 }, { fall: 2.6, gust: 1.5, glasses: 2 },
];
export interface Tray { angle: number; speed: number; gust: number; until: number }
export const newTray = (rnd: Dice = Math.random): Tray => ({ angle: rnd() < 0.5 ? -0.05 : 0.05, speed: 0, gust: 0, until: 0.8 });
/** Avance le plateau. Au-delà de 1, un verre tombe. */
export function sway(t: Tray, hand: number, tier: number, dt: number, now: number, rnd: Dice = Math.random): void {
  const L = PLATEAU[tier];
  if (now >= t.until) { t.gust = (rnd() * 2 - 1) * L.gust; t.until = now + 0.7 + rnd() * 1.1; }
  t.speed += (L.fall * t.angle + t.gust + hand * (2.6 + L.fall * 0.9)) * dt;
  t.speed *= 1 - 0.7 * dt;
  t.angle += t.speed * dt;
}

/* Tri : la consigne change en route. */
export const TRI = [{ goal: 20, every: 99, each: 4, urgent: 0 }, { goal: 26, every: 7, each: 2.6, urgent: 0 }, { goal: 28, every: 6, each: 2, urgent: 0.25 }, { goal: 32, every: 5, each: 1.5, urgent: 0.35 }];
export interface Parcel { blue: boolean; round: boolean; number: number; urgent: boolean }
export const RULES: { left: string; right: string; goesRight: (p: Parcel) => boolean }[] = [
  { left: 'Rouge', right: 'Bleu', goesRight: (p) => p.blue },
  { left: 'Rond', right: 'Carré', goesRight: (p) => !p.round },
  { left: 'Pair', right: 'Impair', goesRight: (p) => p.number % 2 === 1 },
];
export const newParcel = (tier: number, rnd: Dice = Math.random): Parcel => ({ blue: rnd() < 0.5, round: rnd() < 0.5, number: 1 + pickOf(9, rnd), urgent: rnd() < TRI[tier].urgent });
/** Un colis urgent part du côté opposé. */
export const isRight = (p: Parcel, rule: number) => RULES[rule].goesRight(p) !== p.urgent;
