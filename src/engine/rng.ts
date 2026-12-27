import type { Rng } from './types';

/** Transforme un texte en entier 32 bits (FNV-1a). */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function createRng(seed: string): Rng {
  const s = (name: string) => hash(`${seed}/${name}`);
  return { market: s('market'), events: s('events'), bots: s('bots'), actions: s('actions'), chat: s('chat'), stocks: s('stocks') };
}

/** Mulberry32 : avance le flux demandé et renvoie un nombre dans [0, 1[. */
export function rand(rng: Rng, stream: keyof Rng): number {
  const a = (rng[stream] + 0x6d2b79f5) >>> 0;
  rng[stream] = a;
  let x = Math.imul(a ^ (a >>> 15), 1 | a);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

export const between = (rng: Rng, stream: keyof Rng, min: number, max: number) => min + rand(rng, stream) * (max - min);
export const intBetween = (rng: Rng, stream: keyof Rng, min: number, max: number) =>
  Math.floor(between(rng, stream, min, max + 1));
export const pick = <T,>(rng: Rng, stream: keyof Rng, list: readonly T[]): T => list[Math.floor(rand(rng, stream) * list.length)];

export function gaussian(rng: Rng, stream: keyof Rng): number {
  return Math.sqrt(-2 * Math.log(1 - rand(rng, stream))) * Math.cos(2 * Math.PI * rand(rng, stream));
}
