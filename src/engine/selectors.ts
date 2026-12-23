import { BALANCE, TOTAL_SECONDS } from '../config/balance';
import { quoteBuy, quoteSell } from './amm';
import { DAY_NAMES } from './content';
import type { Bug, BusinessId, Coin, Crypto, GameState, Player } from './types';

export const cryptoOf = (s: GameState, id: string): Crypto | undefined => s.cryptos.find((c) => c.id === id);
export const coinOf = (s: GameState, id: number): Coin | undefined => s.coins.find((c) => c.id === id);
export const cryptoSpec = (id: string) => BALANCE.cryptos.find((c) => c.id === id)!;
export const businessSpec = (id: BusinessId) => BALANCE.businesses.find((b) => b.id === id)!;

/** Prix du prochain exemplaire, arrondi à 10 €. */
export const businessPrice = (p: Player, id: BusinessId) =>
  Math.round((businessSpec(id).price * (1 + BALANCE.businessPriceGrowth * p.businesses[id])) / 10) * 10;

export const isFrozen = (s: GameState, p: Player) => p.frozenUntil > s.t;
export const activeBug = (s: GameState): Bug | null => s.bugs.find((b) => s.t >= b.startsAt && s.t < b.endsAt) ?? null;

export const vaultCapacity = (p: Player) =>
  BALANCE.businesses.reduce((sum, b) => sum + b.capacity * p.businesses[b.id], 0);
export const vaultRoom = (p: Player) => Math.max(0, vaultCapacity(p) - p.vault);

/** La ferme suit la moyenne des cryptos classiques par rapport à lundi matin. */
export function marketFactor(s: GameState): number {
  const classics = BALANCE.cryptos.filter((c) => c.kind === 'classique');
  const avg = classics.reduce((sum, c) => sum + cryptoOf(s, c.id)!.price / c.price, 0) / classics.length;
  return Math.min(BALANCE.farm.maxFactor, Math.max(BALANCE.farm.minFactor, avg));
}

export function businessIncome(s: GameState, id: BusinessId): number {
  const b = businessSpec(id);
  return b.income * (b.marketLinked ? marketFactor(s) : 1);
}
/** Une bonne réputation attire des clients, une mauvaise les fait fuir. */
export const customerFactor = (p: Player) => 1 + ((p.reputation - 50) / 50) * BALANCE.reputation.incomeBonus;
export const dailyIncome = (s: GameState, p: Player) => customerFactor(p) *
  BALANCE.businesses.reduce((sum, b) => sum + p.businesses[b.id] * businessIncome(s, b.id), 0);

export const cryptoValue = (s: GameState, p: Player) =>
  s.cryptos.reduce((sum, c) => sum + (p.crypto[c.id]?.qty ?? 0) * c.price, 0);
export const coinsValue = (s: GameState, p: Player) =>
  s.coins.reduce((sum, c) => sum + quoteSell(c, p.tokens[c.id]?.qty ?? 0), 0);
export const liquid = (s: GameState, p: Player) => p.cash + cryptoValue(s, p) + coinsValue(s, p);
export const fortune = (s: GameState, p: Player) => p.vault + liquid(s, p);

/** Part des jetons du créateur déjà vendue pendant la fenêtre de surveillance, plus `extra`. */
export function creatorSoldShare(s: GameState, coin: Coin, extra = 0): number {
  const held = s.players[coin.id].tokens[coin.id]?.qty ?? 0;
  const sold = coin.creatorSales.reduce((sum, x) => sum + (x.t > s.t - BALANCE.coin.dumpWindow ? x.qty : 0), 0);
  const base = held + sold;
  return base > 0 ? (sold + extra) / base : 0;
}
/** La vente de cette part des jetons restants ferait-elle franchir le seuil de vente massive ? */
export function wouldDump(s: GameState, coin: Coin, fraction: number): boolean {
  const held = s.players[coin.id].tokens[coin.id]?.qty ?? 0;
  const limit = BALANCE.coin.dumpThreshold + 1e-9;
  return creatorSoldShare(s, coin) <= limit && creatorSoldShare(s, coin, held * fraction) > limit;
}

export const quoteCoinBuy = (coin: Coin, euros: number) => quoteBuy(coin, euros);
export const quoteCoinSell = (coin: Coin, qty: number) => quoteSell(coin, qty);

/** Classement officiel : l'argent à l'abri, puis la fortune totale pour départager. */
export const ranking = (s: GameState): Player[] =>
  [...s.players].sort((a, b) => b.vault - a.vault || fortune(s, b) - fortune(s, a) || a.id - b.id);

export function clock(t: number): { day: number; dayName: string; hour: number; minute: number; label: string } {
  const { daySeconds, dayStartHour, dayEndHour, days } = BALANCE.time;
  const end = t >= TOTAL_SECONDS;
  const day = end ? days - 1 : Math.floor(t / daySeconds);
  const minutes = Math.floor(((end ? daySeconds : t % daySeconds) / daySeconds) * (dayEndHour - dayStartHour) * 60);
  const hour = dayStartHour + Math.floor(minutes / 60);
  const minute = minutes % 60;
  return { day, dayName: DAY_NAMES[day], hour, minute, label: `${hour} h ${String(minute).padStart(2, '0')}` };
}
