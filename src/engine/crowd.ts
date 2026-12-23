import { rules } from '../config/balance';
import { quoteBuy, quoteSell } from './amm';
import { between, pick, rand } from './rng';
import type { Coin, GameState } from './types';

const NAMES = ['lulu_69', 'JeanMi', 'nadia.b', 'Théo du 13', 'momo93', 'Sylvie R.', 'xX_Enzo_Xx', 'papa_de_lea', 'Ophélie', 'le_vrai_Gégé', 'cam.ille', 'Bastien P.', 'tonton_crypto', 'Inès', 'Rachid', 'marie-jo', 'dylan4000', 'Hugo L.', 'la_mouette', 'Fatou', 'sam_bzh', 'Corinne', 'Yanis', 'prof_de_svt'];

/** Euros que les petits acheteurs sont prêts à laisser dans ce coin, selon son public, sa hype et la réputation du créateur. */
export function crowdAppetite(s: GameState, c: Coin): number {
  const reputation = s.players[c.id].reputation / 100;
  return c.dumped ? 0 : c.audience * (Math.max(rules(s).coin.crowd.floor, c.hype) / 100) * (0.35 + 0.65 * reputation);
}

function order(s: GameState, c: Coin, euros: number): void {
  c.orders = [...c.orders, { id: (c.orders[c.orders.length - 1]?.id ?? 0) + 1, t: s.t, who: pick(s.rng, 'chat', NAMES), euros }].slice(-16);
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
    if (R.fade) c.audience *= 1 - R.fade;
    if (rand(s.rng, 'chat') > R.pace) continue;
    const gap = crowdAppetite(s, c) - c.crowd.euros;
    // Plus l'envie est forte, plus il y a d'acheteurs différents dans le même battement.
    if (gap > 6) for (let i = 0; i < (gap > 150 ? 3 : gap > 40 ? 2 : 1); i++) crowdBuy(s, c, Math.max(between(s.rng, 'chat', 4, 12), gap * (R.buy / 2) * between(s.rng, 'chat', 0.3, 1.7)));
    else if (gap < -4 && c.crowd.tokens > 0) {
      const part = (-gap / c.crowd.euros) * (c.dumped ? R.panic : R.sell) * between(s.rng, 'chat', 0.5, 1.5);
      crowdSell(s, c, Math.min(1, Math.max(part, between(s.rng, 'chat', 3, 8) / c.crowd.euros)));
    }
    else if (!c.dumped && c.crowd.euros > 10) {
      // À l'équilibre, le marché vit quand même : l'un entre pendant que l'autre sort.
      const size = Math.min(60, Math.max(between(s.rng, 'chat', 3, 9), c.crowd.euros * between(s.rng, 'chat', 0.005, 0.03)));
      if (rand(s.rng, 'chat') < 0.5) crowdBuy(s, c, size); else crowdSell(s, c, Math.min(1, size / c.crowd.euros));
    }
  }
}

function crowdSell(s: GameState, c: Coin, part: number): void {
  const qty = c.crowd.tokens * part;
  const paid = quoteSell(c, qty);
  c.euros -= paid;
  c.tokens += qty;
  c.crowd.tokens -= qty;
  c.crowd.euros *= 1 - part;
  if (paid >= 1) order(s, c, -paid);
}

/** Gagne du public. Les premiers curieux achètent dans la foulée, sans attendre le prochain battement. */
export function gainAudience(s: GameState, c: Coin, people: number): number {
  if (!rules(s).coin.crowd.on) return 0;
  // Un public déjà très large connaît le coin : chaque nouvelle campagne y apporte un peu moins.
  c.audience += people / (1 + c.audience / 12000);
  const before = c.crowd.euros;
  for (let i = 0; i < 4; i++) crowdBuy(s, c, (crowdAppetite(s, c) - c.crowd.euros) * between(s.rng, 'chat', 0.04, 0.1));
  return c.crowd.euros - before;
}
