import { rules } from '../config/balance';
import { quoteBuy, quoteSell, type Pool } from './amm';
import { companiesProfit } from './companies';
import { dividends } from './dividends';
import { sharesWorth } from './friendCoins';
import { estateIncome, estateSpent } from './estate';
import { shopFactor } from './manage';
import { DAY_NAMES } from './content';
import { fullSets } from './items';
import type { Bug, BusinessId, Coin, Crypto, GameState, Player } from './types';

export const cryptoOf = (s: GameState, id: string): Crypto | undefined => s.cryptos.find((c) => c.id === id);
export const coinOf = (s: GameState, id: number): Coin | undefined => s.coins.find((c) => c.id === id);
export const cryptoSpec = (s: GameState, id: string) => rules(s).cryptos.find((c) => c.id === id)!;
export const businessSpec = (s: GameState, id: BusinessId) => rules(s).businesses.find((b) => b.id === id)!;

/** Exemplaires possédés, chantiers de construction compris. */
export const countOf = (p: Player, id: BusinessId) =>
  p.sites.filter((x) => x.id === id).length + p.works.filter((w) => w.id === id && w.site === null).length;
/** Rang d'un atout. Les bots n'en ont pas. */
export const perk = (p: Player, id: string) => p.perks[id] ?? 0;
/** Durée d'un chantier pour ce joueur. */
export const buildTicks = (p: Player, ticks: number) => Math.max(1, Math.round(ticks * (1 - 0.12 * perk(p, 'vitesse'))));
/** Prix du prochain exemplaire, arrondi à 10 €. */
export const businessPrice = (s: GameState, p: Player, id: BusinessId) =>
  Math.round((businessSpec(s, id).price * (1 + rules(s).businessPriceGrowth * countOf(p, id)) * (1 - 0.04 * perk(p, 'negoce'))) / 10) * 10;
/** Effet des améliorations sur le revenu et le coffre. */
export const levelFactor = (s: GameState, level: number) => 1 + rules(s).upgrade.gain * level;
export const upgradePrice = (s: GameState, id: BusinessId, level: number) =>
  Math.round((businessSpec(s, id).price * rules(s).upgrade.cost * (level + 1)) / 10) * 10;
export const upgradeTicks = (s: GameState, id: BusinessId, level: number) =>
  Math.round(businessSpec(s, id).build * rules(s).upgrade.time * (level + 1));
export const isUpgrading = (p: Player, site: number) => p.works.some((w) => w.site === site);
/** Le prochain business à améliorer pour ce type : le moins avancé qui n'est pas déjà en travaux. */
export function nextUpgrade(s: GameState, p: Player, id: BusinessId): number {
  let best = -1;
  p.sites.forEach((x, i) => {
    if (x.id === id && x.level < rules(s).upgrade.max && !isUpgrading(p, i) && (best < 0 || x.level < p.sites[best].level)) best = i;
  });
  return best;
}
export const workSlots = (s: GameState, p: Player) =>
  rules(s).slots.base + rules(s).slots.more.filter((n) => p.sites.length >= n).length + perk(p, 'contremaitre');

export const isFrozen = (s: GameState, p: Player) => p.frozenUntil > s.t;
/** Prix cassé proposé par un bug. */
export const bugPrice = (s: GameState, p: Player, bug: Bug) => businessPrice(s, p, bug.business) * (bug.rate ?? rules(s).bugs.discount);
export const activeBug = (s: GameState): Bug | null => s.bugs.find((b) => s.t >= b.startsAt && s.t < b.endsAt) ?? null;

export const vaultCapacity = (s: GameState, p: Player) =>
  (1 + 0.1 * perk(p, 'coffre')) * p.sites.reduce((sum, x) => sum + businessSpec(s, x.id).capacity * levelFactor(s, x.level), 0);
/** Place que les chantiers en cours ajouteront au coffre. */
export const vaultComing = (s: GameState, p: Player) =>
  (1 + 0.1 * perk(p, 'coffre')) * p.works.reduce((sum, w) => sum + businessSpec(s, w.id).capacity * (w.site === null ? 1 : rules(s).upgrade.gain), 0);
export const vaultRoom = (s: GameState, p: Player) => Math.max(0, vaultCapacity(s, p) - p.vault);

/** La ferme suit la moyenne des cryptos classiques par rapport au départ. */
export function marketFactor(s: GameState): number {
  const R = rules(s);
  const classics = R.cryptos.filter((c) => c.kind === 'classique');
  const avg = classics.reduce((sum, c) => sum + cryptoOf(s, c.id)!.price / c.price, 0) / classics.length;
  return Math.min(R.farm.maxFactor, Math.max(R.farm.minFactor, avg));
}

export function businessIncome(s: GameState, id: BusinessId): number {
  const b = businessSpec(s, id);
  return b.income * (b.marketLinked ? marketFactor(s) : 1);
}
/** Une bonne réputation attire des clients, une mauvaise les fait fuir. */
export const customerFactor = (s: GameState, p: Player) => 1 + ((p.reputation - 50) / 50) * rules(s).reputation.incomeBonus;
/** Événements en cours et paliers du mode infini. */
export const boostFactor = (s: GameState, p: Player) =>
  p.boosts.reduce((f, b) => (b.until > s.t ? f * b.factor : f), 1)
  * (1 + 0.04 * perk(p, 'vitrine')) * (1 + rules(s).life.setBonus * fullSets(p)) * (p.bot || !s.control ? 1 : 1 + rules(s).control.bonus * (s.control.stage - 1));
/** Revenus des commerces seuls. */
export function shopIncome(s: GameState, p: Player): number {
  if (!p.sites.length) return 0;
  return customerFactor(s, p) * boostFactor(s, p) * p.sites.reduce((sum, x) => sum + levelFactor(s, x.level) * businessIncome(s, x.id) * shopFactor(s, p, x.id), 0);
}

/** Revenus par jour, bénéfices des sociétés compris. Peut être négatif si elles perdent de l'argent. */
export const dailyIncome = (s: GameState, p: Player) => shopIncome(s, p) + companiesProfit(s, p) + estateIncome(s, p) + dividends(s, p);

export const cryptoValue = (s: GameState, p: Player) =>
  s.cryptos.reduce((sum, c) => sum + (p.crypto[c.id]?.qty ?? 0) * c.price, 0);
export const coinsValue = (s: GameState, p: Player) =>
  s.coins.reduce((sum, c) => sum + quoteSell(c, p.tokens[c.id]?.qty ?? 0), 0);
export const liquid = (s: GameState, p: Player) => p.cash + cryptoValue(s, p) + coinsValue(s, p);
export const fortune = (s: GameState, p: Player) => p.vault + liquid(s, p);

/** Part des jetons du créateur déjà vendue pendant la fenêtre de surveillance, plus `extra`. */
export function creatorSoldShare(s: GameState, coin: Coin, extra = 0): number {
  const held = s.players[coin.id].tokens[coin.id]?.qty ?? 0;
  const sold = coin.creatorSales.reduce((sum, x) => sum + (x.t > s.t - rules(s).coin.dumpWindow ? x.qty : 0), 0);
  const base = held + sold;
  return base > 0 ? (sold + extra) / base : 0;
}
/** La vente de cette part des jetons restants ferait-elle franchir le seuil de vente massive ? */
export function wouldDump(s: GameState, coin: Coin, fraction: number): boolean {
  const held = s.players[coin.id].tokens[coin.id]?.qty ?? 0;
  const limit = rules(s).coin.dumpThreshold + 1e-9;
  return creatorSoldShare(s, coin) <= limit && creatorSoldShare(s, coin, held * fraction) > limit;
}

export const quoteCoinBuy = (coin: Coin, euros: number) => quoteBuy(coin, euros);
export const quoteCoinSell = (coin: Pool, qty: number) => quoteSell(coin, qty);

/** Patrimoine : la fortune, plus la moitié du prix des business et de leurs améliorations. Sert de score sans date de fin. */
export const worth = (s: GameState, p: Player) => fortune(s, p) + 0.5 * p.sites.reduce(
  (sum, x) => sum + businessSpec(s, x.id).price * (1 + (rules(s).upgrade.cost * x.level * (x.level + 1)) / 2), 0)
  + p.companies.reduce((sum, c) => sum + 0.5 * c.invested, 0) + 0.5 * estateSpent(p) + (p.bot ? 0 : s.bank.spent + sharesWorth(p));

/** Ce qui peut encore être placé dans une crypto. Infini quand il n'y a pas de plafond. */
export function cryptoRoom(s: GameState, p: Player, id: string): number {
  const { base, days: normal, stockDays } = rules(s).cryptoCap;
  const days = cryptoSpec(s, id).kind === 'action' ? stockDays : normal;
  if (!base) return Infinity;
  return Math.max(0, base + days * Math.max(0, dailyIncome(s, p)) - (p.crypto[id]?.qty ?? 0) * cryptoOf(s, id)!.price);
}

/** Classement : l'argent à l'abri, puis la fortune pour départager. Sans date de fin, c'est le patrimoine qui compte. */
export const ranking = (s: GameState): Player[] => {
  if (s.total === null) {
    const w = s.players.map((p) => worth(s, p));
    return [...s.players].sort((a, b) => w[b.id] - w[a.id] || a.id - b.id);
  }
  return [...s.players].sort((a, b) => b.vault - a.vault || fortune(s, b) - fortune(s, a) || a.id - b.id);
};

/** Numéro du jour (0 pour le premier). Les vraies journées changent à minuit, heure locale du départ. */
export const dayOf = (s: GameState, t: number) => Math.floor((s.startOfDay + t) / rules(s).time.dayTicks);

export function clock(s: GameState, t: number): { day: number; dayName: string; hour: number; minute: number; label: string } {
  const { dayTicks, dayStartHour, dayEndHour } = rules(s).time;
  const span = rules(s).realTime ? 24 : dayEndHour - dayStartHour;
  const end = !rules(s).realTime && s.total !== null && t >= s.total;
  const at = s.startOfDay + t;
  const day = end ? rules(s).time.days - 1 : Math.floor(at / dayTicks);
  const minutes = Math.floor(((end ? dayTicks : at % dayTicks) / dayTicks) * span * 60);
  const hour = dayStartHour + Math.floor(minutes / 60);
  const minute = minutes % 60;
  return { day, dayName: DAY_NAMES[(s.startWeekday + day) % 7], hour, minute, label: `${hour} h ${String(minute).padStart(2, '0')}` };
}
