import { rules } from '../config/balance';
import { between, gaussian, hash } from './rng';
import { cryptoSpec } from './selectors';
import type { Crypto, GameState } from './types';

/** Ajoute un point à la courbe fine et, de temps en temps, à la courbe longue. */
export function record(s: GameState, curve: { history: number[]; long: number[] }, price: number): void {
  const { recent, every, long } = rules(s).history;
  curve.history.push(price);
  if (curve.history.length > recent) curve.history.shift();
  if (long && (s.t + s.marketShift) % every === 0) {
    curve.long.push(price);
    if (curve.long.length > long) curve.long.shift();
  }
}

/** Les actions ont leur propre hasard : les cours des cryptos sont les mêmes avec ou sans elles. */
const streamOf = (s: GameState, id: string) => (cryptoSpec(s, id).kind === 'action' ? 'stocks' : 'market');

/** Prix de fond : tendance de plusieurs heures en temps réel, de quelques dizaines de secondes en partie rapide. */
function slowStep(s: GameState, c: Crypto): number {
  const M = rules(s).market;
  const spec = cryptoSpec(s, c.id);
  const stream = streamOf(s, c.id);
  const now = s.t + s.marketShift;
  if (now >= c.regimeUntil) {
    c.trend = between(s.rng, stream, -1, 1) * spec.trend;
    c.regimeUntil = now + Math.round(between(s.rng, stream, M.regimeMin, M.regimeMax));
  }
  const pull = spec.kind === 'stable' ? M.stablePull * Math.log((spec.price * Math.exp(spec.drift * now)) / c.slow) : 0;
  const flash = s.flash?.crypto === c.id ? s.flash.push : 0;
  const step = flash + spec.drift + c.trend + pull + spec.vol * gaussian(s.rng, stream) - spec.vol ** 2 / 2;
  return Math.max(spec.price * M.floorRatio, c.slow * Math.exp(step));
}

export function market(s: GameState): void {
  const M = rules(s).market;
  for (const c of s.cryptos) {
    c.slow = slowStep(s, c);
    if (!M.waves) c.price = c.slow;
    else {
      // Le prix annoncé au battement précédent devient le prix courant, puis on tire le suivant.
      c.price = c.next;
      const size = cryptoSpec(s, c.id).wave ?? 0;
      c.waveSpeed = c.waveSpeed * (1 - M.waveDrag) - c.wave * M.wavePull * 0.35 + size * 0.055 * gaussian(s.rng, streamOf(s, c.id));
      c.wave = c.wave * (1 - M.wavePull) + c.waveSpeed;
      c.next = c.slow * Math.exp(c.wave);
    }
    record(s, c, c.price);
  }
}

/** Prix d'une crypto `second` secondes après un battement, entre deux prix connus. Même seed, même instant : même prix. */
function between10(s: GameState, id: string, t: number, second: number, from: number, to: number): number {
  const x = second / rules(s).tickSeconds;
  const size = (cryptoSpec(s, id).wave ?? 0) * rules(s).market.micro;
  const noise = (hash(`${s.seed}/${id}/${t + s.marketShift}/${second}`) / 4294967296 - 0.5) * 2;
  // L'agitation s'annule aux deux bouts : la courbe passe exactement par les prix du moteur.
  return from * Math.exp(Math.log(to / from) * x + size * noise * Math.sqrt(x * (1 - x)) * 2);
}

/** L'état vu à la seconde près. Les actions du joueur s'appliquent sur cette vue, donc au prix affiché. */
export function atSecond(s: GameState, second: number): GameState {
  if (!rules(s).market.waves || second <= 0) return s;
  const k = Math.min(rules(s).tickSeconds - 1, Math.floor(second));
  return { ...s, cryptos: s.cryptos.map((c) => ({ ...c, price: between10(s, c.id, s.t, k, c.history[c.history.length - 1], c.next) })) };
}

/** Courbe à la seconde des derniers battements, jusqu'à l'instant présent. */
export function secondsSeries(s: GameState, c: Crypto, ticks: number, second: number): number[] {
  const n = rules(s).tickSeconds;
  const h = c.history.slice(-ticks - 1);
  const out: number[] = [];
  for (let i = 0; i < h.length - 1; i++) for (let k = 0; k < n; k++) out.push(k ? between10(s, c.id, s.t - (h.length - 1 - i), k, h[i], h[i + 1]) : h[i]);
  const last = h[h.length - 1];
  for (let k = 0; k <= Math.min(n - 1, second); k++) out.push(k ? between10(s, c.id, s.t, k, last, c.next) : last);
  return out;
}
