import { rules, type Mode } from '../config/balance';
import { flashTick } from './life';
import { market } from './market';
import { newGame } from './state';
import type { GameState } from './types';

/** Départ commun d'un salon : la graine et l'heure du lancement suffisent à retrouver le même jour et les mêmes cours partout. */
export interface Origin { seed: string; mode: Mode; start: { weekday: number; hour: number; minute: number } }

/**
 * Cale une partie sur le salon : même jour, même heure, mêmes cours, mêmes flashs info. `tick` : battements écoulés depuis la création du salon.
 * L'argent, les boutiques et les chantiers ne bougent pas. Les cryptos détenues gardent leur valeur, seule la quantité s'adapte au nouveau cours.
 */
export function joinClock(state: GameState, origin: Origin, tick: number): GameState {
  const s = structuredClone(state);
  const ref = newGame(origin);
  // Le marché a son propre hasard, que ni les joueurs ni les bots ne touchent : on peut le rejouer seul.
  while (ref.t < tick) { ref.t++; if (rules(ref).life.on) flashTick(ref); market(ref); }
  const shift = tick - s.t;
  s.startOfDay = ref.startOfDay + shift;
  s.startWeekday = ref.startWeekday;
  if (ref.total !== null) s.total = ref.total - shift;
  for (const p of s.players) for (const [id, pos] of Object.entries(p.crypto)) {
    const from = s.cryptos.find((c) => c.id === id)?.price; const to = ref.cryptos.find((c) => c.id === id)?.price;
    if (from && to) pos.qty *= from / to;
  }
  s.seed = ref.seed;
  s.marketShift = shift;
  s.cryptos = ref.cryptos;
  s.rng.market = ref.rng.market;
  s.rng.stocks = ref.rng.stocks;
  s.flash = ref.flash && { ...ref.flash, until: ref.flash.until - shift };
  s.nextFlashAt = ref.nextFlashAt - shift;
  return s;
}
