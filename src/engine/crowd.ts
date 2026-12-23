import { rules } from '../config/balance';
import { quoteBuy, quoteSell } from './amm';
import { between, pick, rand } from './rng';
import type { Coin, GameState } from './types';

const NAMES = ['lulu_69', 'JeanMi', 'nadia.b', 'Théo du 13', 'momo93', 'Sylvie R.', 'xX_Enzo_Xx', 'papa_de_lea', 'Ophélie', 'le_vrai_Gégé', 'cam.ille', 'Bastien P.', 'tonton_crypto', 'Inès', 'Rachid', 'marie-jo', 'dylan4000', 'Hugo L.', 'la_mouette', 'Fatou', 'sam_bzh', 'Corinne', 'Yanis', 'prof_de_svt'];

/** Euros que les petits acheteurs sont prêts à laisser dans ce coin, selon son public, sa hype et la réputation du créateur. */
export function crowdAppetite(s: GameState, c: Coin): number {
  const reputation = s.players[c.id].reputation / 100;
  return c.dumped ? 0 : c.audience * (c.hype / 100) * (0.35 + 0.65 * reputation);
}

function order(s: GameState, c: Coin, euros: number): void {
  c.orders = [...c.orders, { t: s.t, who: pick(s.rng, 'chat', NAMES), euros }].slice(-12);
}

export function crowdBuy(s: GameState, c: Coin, euros: number): void {
  if (euros < 1) return;
  const qty = quoteBuy(c, euros);
  c.euros += euros;
  c.tokens -= qty;
  c.crowd.tokens += qty;
  c.crowd.euros += euros;
  order(s, c, euros);
}

/** Les petits acheteurs entrent quand un coin fait parler de lui et ressortent quand il se tait. */
export function crowdTick(s: GameState): void {
  const R = rules(s).coin.crowd;
  for (const c of s.coins) {
    if (rand(s.rng, 'chat') > R.pace) continue;
    const gap = crowdAppetite(s, c) - c.crowd.euros;
    if (gap > 4) crowdBuy(s, c, Math.max(2, gap * R.buy * between(s.rng, 'chat', 0.4, 1.6)));
    else if (gap < -4 && c.crowd.tokens > 0) {
      const part = Math.min(1, (-gap / c.crowd.euros) * (c.dumped ? R.panic : R.sell) * between(s.rng, 'chat', 0.5, 1.5));
      const qty = c.crowd.tokens * part;
      const paid = quoteSell(c, qty);
      c.euros -= paid;
      c.tokens += qty;
      c.crowd.tokens -= qty;
      c.crowd.euros *= 1 - part;
      if (paid >= 1) order(s, c, -paid);
    }
  }
}

/** Gagne du public. Les premiers curieux achètent dans la foulée, sans attendre le prochain battement. */
export function gainAudience(s: GameState, c: Coin, people: number): number {
  if (!rules(s).coin.crowd.on) return 0;
  c.audience += people;
  const before = c.crowd.euros;
  for (let i = 0; i < 4; i++) crowdBuy(s, c, (crowdAppetite(s, c) - c.crowd.euros) * between(s.rng, 'chat', 0.04, 0.1));
  return c.crowd.euros - before;
}
