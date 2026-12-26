import { rules } from '../config/balance';
import { hash, pick, rand } from './rng';
import { businessSpec, levelFactor } from './selectors';
import type { Action, BusinessId, GameState, Outcome, Player, ShopState } from './types';

type ManageAction = Extract<Action, { type: 'restock' | 'setPrice' | 'repair' }>;
const no = (message: string): Outcome => ({ ok: false, message });
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;

const FRESH: ShopState = { stock: 100, price: 1, broken: false };
export const shopOf = (p: Player, id: BusinessId): ShopState => p.shops[id] ?? FRESH;
const own = (p: Player, id: BusinessId): ShopState => (p.shops[id] ??= { ...FRESH });

/** Demande du moment pour une boutique : 0 faible, 1 normale, 2 forte. Elle change par périodes, sans rien stocker. */
export function demandOf(s: GameState, id: BusinessId): { level: 0 | 1 | 2; until: number } {
  const M = rules(s).manage;
  const shift = hash(`${s.seed}/${id}`) % M.demandTicks;
  const slot = Math.floor((s.t + shift) / M.demandTicks);
  return { level: (hash(`${s.seed}/${id}/${slot}`) % 3) as 0 | 1 | 2, until: (slot + 1) * M.demandTicks - shift };
}
/** Un prix adapté à la demande rapporte plus, un prix à contresens fait fuir. */
export function priceFactor(s: GameState, p: Player, id: BusinessId): number {
  const M = rules(s).manage;
  const gap = Math.abs(shopOf(p, id).price - demandOf(s, id).level);
  return gap === 0 ? M.priceMatch : gap === 1 ? 1 : M.priceMiss;
}
/** Effet de la gestion sur les revenus d'un type de boutique. Neutre pour les bots et en partie rapide. */
export function shopFactor(s: GameState, p: Player, id: BusinessId): number {
  const M = rules(s).manage;
  if (!M.on || p.bot) return 1;
  const shop = shopOf(p, id);
  return (shop.stock > 0 ? M.stocked : M.empty) * priceFactor(s, p, id) * (shop.broken ? M.broken : 1);
}
/** Revenu normal d'un type de boutique par jour, avant gestion. */
export const shopBase = (s: GameState, p: Player, id: BusinessId) =>
  p.sites.reduce((n, x) => n + (x.id === id ? levelFactor(s, x.level) * businessSpec(s, id).income : 0), 0);
export const restockPrice = (s: GameState, p: Player, id: BusinessId) =>
  Math.ceil((shopBase(s, p, id) * rules(s).manage.stockCost * (100 - shopOf(p, id).stock)) / 100);
export const repairPrice = (s: GameState, p: Player, id: BusinessId) => Math.ceil(shopBase(s, p, id) * rules(s).manage.repairCost);

export function manageAction(s: GameState, p: Player, a: ManageAction): Outcome {
  const M = rules(s).manage;
  if (!M.on) return no('Pas dans cette partie.');
  const pay = (euros: number) => { if (p.cash + 1e-6 < euros) return false; p.cash = Math.max(0, p.cash - euros); return true; };
  switch (a.type) {
    case 'restock': {
      const ids = (a.business ? [a.business] : rules(s).businesses.map((b) => b.id)).filter((id) => shopBase(s, p, id) > 0 && shopOf(p, id).stock < 95);
      if (!ids.length) return no('Les stocks sont pleins.');
      const total = ids.reduce((n, id) => n + restockPrice(s, p, id), 0);
      if (!pay(total)) return no(`Il te faut ${eur(total)} sur le compte.`);
      for (const id of ids) own(p, id).stock = 100;
      p.stats.managed = (p.stats.managed ?? 0) + 1;
      p.xp += 2;
      return { ok: true, tone: 'good', message: `Stock refait pour ${eur(total)}.` };
    }
    case 'setPrice': {
      if (![0, 1, 2].includes(a.price) || shopBase(s, p, a.business) <= 0) return no('Prix impossible.');
      own(p, a.business).price = a.price;
      const f = priceFactor(s, p, a.business);
      return { ok: true, tone: f > 1 ? 'good' : f < 1 ? 'bad' : 'info', message: f > 1 ? 'Bon prix pour la demande actuelle.' : f < 1 ? 'À ce prix, les clients fuient.' : 'Prix changé.' };
    }
    case 'repair': {
      if (!shopOf(p, a.business).broken || shopBase(s, p, a.business) <= 0) return no('Rien à réparer.');
      if (a.score !== undefined) {
        if (!(a.score >= rules(s).life.passMark)) return { ok: true, tone: 'bad', message: 'Réparation ratée, réessaie ou appelle quelqu’un.' };
        p.xp += 12;
      } else if (!pay(repairPrice(s, p, a.business))) return no(`Il te faut ${eur(repairPrice(s, p, a.business))} sur le compte.`);
      own(p, a.business).broken = false;
      p.stats.managed = (p.stats.managed ?? 0) + 1;
      return { ok: true, tone: 'good', message: 'Réparé, tout repart.' };
    }
  }
}

/** Stocks et pannes. Tout avance en absence, avec deux pannes au plus. */
export function manageTick(s: GameState, p: Player): void {
  const M = rules(s).manage;
  const day = rules(s).time.dayTicks;
  const owned = new Set(p.sites.map((x) => x.id));
  let broken = 0;
  for (const id of owned) {
    const shop = own(p, id);
    shop.stock = Math.max(0, shop.stock - (100 * 24) / (M.stockHours * day));
    if (shop.broken) broken++;
  }
  if (owned.size && broken < M.maxBroken && rand(s.rng, 'actions') < (owned.size * M.breakPerDay) / day) {
    const sound = [...owned].filter((id) => !shopOf(p, id).broken);
    if (sound.length) own(p, pick(s.rng, 'actions', sound)).broken = true;
  }
}
