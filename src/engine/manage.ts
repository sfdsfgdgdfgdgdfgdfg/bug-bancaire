import { rules } from '../config/balance';
import { addSuspicion, changeReputation, recordMove } from './actions';
import { potential, staffNeeded } from './companies';
import { CLIENTS, CRISES } from './manageContent';
import { between, hash, pick, rand } from './rng';
import { businessSpec, levelFactor } from './selectors';
import type { Action, BusinessId, Company, GameState, Offer, Outcome, Player, ShopState } from './types';

type ManageAction = Extract<Action, { type: 'restock' | 'setPrice' | 'repair' | 'strategy' | 'signContract' | 'helpContract' | 'crisis' }>;
const no = (message: string): Outcome => ({ ok: false, message });
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const clamp = (n: number) => Math.min(100, Math.max(0, n));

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

/** Vitesse de travail d'une équipe sur un contrat, 1 pour une équipe complète et motivée. */
export const workSpeed = (s: GameState, c: Company) =>
  Math.min(1, c.staff / staffNeeded(c)) * (0.45 + 0.6 * (c.morale / 100)) * (c.strategy === 'volume' ? rules(s).manage.strategies.volume.sales : 1);
/** Avancement prévu à l'échéance si rien ne change : au-dessus de 1, le contrat sera tenu. */
export function contractOutlook(s: GameState, c: Company): number {
  const k = c.contract;
  return k ? k.done + ((k.until - s.t) * workSpeed(s, c)) / k.work : 0;
}

function offer(s: GameState, c: Company): Offer {
  const day = rules(s).time.dayTicks;
  const work = between(s.rng, 'actions', rules(s).manage.contractMin, rules(s).manage.contractMax) * day;
  // Marge entre le travail à fournir et le délai : les contrats serrés paient beaucoup mieux.
  const slack = between(s.rng, 'actions', 1.02, 1.7);
  const pay = potential(s, c) * (work / day) * (2.9 - slack) * between(s.rng, 'actions', 0.9, 1.15);
  return { id: Math.floor(rand(s.rng, 'actions') * 1e9), client: pick(s.rng, 'actions', CLIENTS), work: Math.round(work), time: Math.round(work * slack), pay: Math.round(pay / 10) * 10 };
}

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
  const c = p.companies.find((x) => x.id === a.company);
  if (!c) return no('Société introuvable.');
  switch (a.type) {
    case 'strategy':
      if (!(a.strategy in M.strategies)) return no('Stratégie inconnue.');
      if (s.t < c.strategyAt + M.strategyWait) return no('L’équipe s’adapte encore au dernier changement.');
      c.strategy = a.strategy;
      c.strategyAt = s.t;
      return { ok: true, tone: 'info', message: `${c.name} change de stratégie.` };
    case 'signContract': {
      const o = c.offers.find((x) => x.id === a.offer);
      if (!o) return no('Cette offre a expiré.');
      if (c.contract) return no('Un contrat est déjà en cours.');
      c.contract = { client: o.client, work: o.work, pay: o.pay, done: 0, startsAt: s.t, until: s.t + o.time };
      c.offers = c.offers.filter((x) => x !== o);
      return { ok: true, tone: 'good', message: `Contrat signé avec ${o.client[0].toLowerCase()}${o.client.slice(1)}.` };
    }
    case 'helpContract': {
      if (!c.contract) return no('Aucun contrat en cours.');
      const score = Number.isFinite(a.score) ? clamp(a.score) : 0;
      if (score < rules(s).life.passMark) return { ok: true, tone: 'bad', message: 'Tu as plus gêné qu’aidé.' };
      const add = M.help * (score / 60);
      c.contract.done += add;
      p.xp += 12;
      return { ok: true, tone: 'good', message: `Contrat avancé de ${Math.round(add * 100)} %.` };
    }
    case 'crisis': {
      const crisis = CRISES.find((x) => x.id === c.crisis);
      const option = crisis?.choices[a.choice];
      if (!crisis || !option) return no('Le problème est déjà réglé.');
      const day = potential(s, c);
      const sure = option.outcomes.length === 1 ? Math.max(0, -(option.outcomes[0].cash ?? 0)) * day : 0;
      if (sure > p.cash + 1e-6) return no(`Il te faut ${eur(sure)} sur le compte.`);
      let r = rand(s.rng, 'actions');
      const e = option.outcomes.find((o) => (r -= o.p ?? 1) < 0) ?? option.outcomes[option.outcomes.length - 1];
      const cash = Math.max(-p.cash, (e.cash ?? 0) * day);
      p.cash += cash;
      if (cash) recordMove(s, p, `${c.name} : ${crisis.title.toLowerCase()}`, cash);
      c.morale = clamp(c.morale + (e.morale ?? 0));
      c.staff = Math.max(1, Math.min(staffNeeded(c), c.staff + (e.staff ?? 0)));
      if (e.reputation) changeReputation(p, e.reputation);
      c.crisis = null;
      p.xp += 12;
      p.stats.managed = (p.stats.managed ?? 0) + 1;
      if (e.suspicion) addSuspicion(s, p, e.suspicion);
      return { ok: true, tone: cash < 0 || (e.morale ?? 0) < 0 ? 'info' : 'good', gain: cash || undefined, message: `${e.text}${cash ? ` ${cash > 0 ? '+' : '−'}${eur(Math.abs(cash))}.` : ''}` };
    }
  }
}

/** Stocks, pannes, offres, contrats et crises. Tout avance en absence, sans jamais s'accumuler au-delà de limites fixes. */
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
  if (!p.companies.length) return;
  let crises = p.companies.filter((c) => c.crisis).length;
  for (const c of p.companies) {
    if (c.contract) {
      const k = c.contract;
      k.done += workSpeed(s, c) / k.work;
      if (k.done >= 1 || s.t >= k.until) {
        const won = k.done >= 1;
        const cash = won ? k.pay * (c.strategy === 'qualite' ? M.strategies.qualite.contract : 1) : -Math.min(p.cash, k.pay * M.penalty);
        p.cash += cash;
        recordMove(s, p, `${c.name} : contrat ${won ? 'tenu' : 'manqué'}`, cash);
        c.last = { client: k.client, won, cash };
        c.contract = null;
        if (won) { p.stats.contracts = (p.stats.contracts ?? 0) + 1; p.xp += 20; c.morale = clamp(c.morale + 6); } else { c.morale = clamp(c.morale - 10); changeReputation(p, -2); }
      }
    }
    if (s.t >= c.offersAt) {
      c.offers = [offer(s, c), offer(s, c)];
      c.offersAt = s.t + Math.round(between(s.rng, 'actions', M.offersMin, M.offersMax));
    }
    if (!c.crisis && crises < M.maxCrises && rand(s.rng, 'actions') < M.crisisPerDay / day) {
      c.crisis = pick(s.rng, 'actions', CRISES).id;
      crises++;
    }
  }
}
