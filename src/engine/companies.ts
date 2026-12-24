import { rules, type SectorId } from '../config/balance';
import { recordMove } from './actions';
import { hash } from './rng';
import type { Action, Company, GameState, Outcome, Player } from './types';

type CompanyAction = Extract<Action, { type: 'found' | 'hire' | 'fire' | 'bonus' | 'grow' | 'list' | 'sellCompany' | 'buyBank' }>;
const no = (message: string): Outcome => ({ ok: false, message });
const yes = (message: string, tone: 'good' | 'info' | 'bad' = 'good'): Outcome => ({ ok: true, message, tone });
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;

export const sectorOf = (s: GameState, id: SectorId) => rules(s).companies.sectors.find((x) => x.id === id)!;

/** Conjoncture d'un secteur, autour de 1. Une vague lente, propre à la partie, lisible sans rien stocker. */
export function sectorTrend(s: GameState, id: SectorId, t = s.t): number {
  const { swing } = sectorOf(s, id);
  const h = hash(`${s.seed}/${id}`);
  const period = (3 + (h % 60) / 10) * rules(s).time.dayTicks;
  return 1 + swing * Math.sin(2 * Math.PI * (t / period + (h % 997) / 997));
}

/** Frais de création : le prix du secteur, plus cher à chaque société déjà possédée. */
export const foundPrice = (s: GameState, p: Player, id: SectorId) =>
  Math.round((sectorOf(s, id).price * rules(s).companies.priceGrowth ** p.companies.length) / 100) * 100;
export const staffNeeded = (c: Company) => 2 + c.level;
/** Chiffre d'affaires par jour à effectif complet, en conjoncture normale. */
export const potential = (s: GameState, c: Company) => sectorOf(s, c.sector).revenue * rules(s).companies.revenueGrowth ** (c.level - 1);
export const wages = (s: GameState, c: Company) => (potential(s, c) * rules(s).companies.wageShare * c.staff) / staffNeeded(c);
export const sales = (s: GameState, c: Company) =>
  potential(s, c) * Math.min(1, c.staff / staffNeeded(c)) * (0.5 + 0.6 * (c.morale / 100)) * sectorTrend(s, c.sector)
  * rules(s).manage.strategies[c.strategy].sales * (c.crisis ? rules(s).manage.crisis : 1) * (c.contract ? rules(s).manage.contractSales : 1);
/** Bénéfice par jour pour le joueur. Peut être négatif. */
export function profit(s: GameState, c: Company): number {
  const net = sales(s, c) - wages(s, c);
  return c.listed && net > 0 ? net * (1 - rules(s).companies.listing.share) : net;
}
export const companiesProfit = (s: GameState, p: Player) => (p.companies.length ? p.companies.reduce((n, c) => n + profit(s, c), 0) : 0);
export const hirePrice = (s: GameState, c: Company) => Math.ceil((potential(s, c) * 0.25) / staffNeeded(c));
export const bonusPrice = (s: GameState, c: Company) => Math.ceil(wages(s, c) * rules(s).companies.bonusDays);
export const growPrice = (s: GameState, c: Company) =>
  Math.round((sectorOf(s, c.sector).price * 0.5 * rules(s).companies.costGrowth ** (c.level - 1)) / 10) * 10;
export const growTicks = (s: GameState, c: Company) => Math.round(rules(s).companies.growTicks * c.level ** 1.4 * rules(s).manage.strategies[c.strategy].growth);
export const listingPrice = (s: GameState, c: Company) => Math.round(potential(s, c) * (1 - rules(s).companies.wageShare) * rules(s).companies.listing.days);
export const resale = (s: GameState, c: Company) => Math.round(c.invested * (c.listed ? 0.3 : rules(s).companies.resale));

/** Prix du prochain pour cent de la banque, et moment où il pourra être acheté. */
export const bankPrice = (s: GameState) => Math.round((rules(s).bank.price * rules(s).bank.growth ** s.bank.percent) / 100) * 100;
export const bankReadyAt = (s: GameState) => s.bank.boughtAt + rules(s).bank.cooldown;
/** Pour passer chaque palier, la banque exige des sociétés solides : une de plus à chaque dizaine de pour cent. */
export function bankNeeds(s: GameState): { count: number; level: number } {
  const step = Math.floor(s.bank.percent / 10);
  return { count: Math.min(10, step + 1), level: step * 4 + 2 };
}
export const bankOpen = (s: GameState, p: Player) => {
  const need = bankNeeds(s);
  return p.companies.filter((c) => c.level >= need.level).length >= need.count;
};

export function companyAction(s: GameState, p: Player, a: CompanyAction): Outcome {
  const R = rules(s);
  const C = R.companies;
  if (!C.on) return no('Pas dans cette partie.');
  const pay = (euros: number) => { if (p.cash + 1e-6 < euros) return false; p.cash = Math.max(0, p.cash - euros); return true; };
  if (a.type === 'found') {
    const sector = C.sectors.find((x) => x.id === a.sector);
    const name = a.name.trim().slice(0, 22);
    if (!sector) return no('Secteur inconnu.');
    if (!name) return no('Donne un nom à ta société.');
    if (p.companies.length >= C.max) return no(`${C.max} sociétés au plus.`);
    const price = foundPrice(s, p, a.sector);
    if (!pay(price)) return no(`Il te faut ${eur(price)} sur le compte.`);
    p.companies.push({ id: s.nextCompanyId++, sector: a.sector, name, foundedAt: s.t, level: 1, staff: 1, morale: 70, growth: null, listed: false, invested: price,
      strategy: 'equilibre', strategyAt: -1e6, offers: [], offersAt: s.t, contract: null, last: null, crisis: null });
    p.stats.founded++;
    return yes(`${name} est créée. Il lui faut ${staffNeeded(p.companies[p.companies.length - 1])} employés.`);
  }
  if (a.type === 'buyBank') {
    if (!R.bank.on) return no('La banque n’est pas à vendre ici.');
    const need = bankNeeds(s);
    if (!bankOpen(s, p)) return no(`Il te faut ${need.count} société${need.count > 1 ? 's' : ''} de niveau ${need.level}.`);
    if (s.t < bankReadyAt(s)) return no('Un seul achat à la fois, attends le prochain.');
    const price = bankPrice(s);
    if (!pay(price)) return no(`Il te faut ${eur(price)} sur le compte.`);
    s.bank.percent++;
    s.bank.spent += price;
    s.bank.boughtAt = s.t;
    if (s.bank.percent >= 100) { s.finished = true; return yes('La banque est à toi.'); }
    return yes(`Tu possèdes ${s.bank.percent} % de la banque.`);
  }
  const c = p.companies.find((x) => x.id === a.company);
  if (!c) return no('Société introuvable.');
  switch (a.type) {
    case 'hire': {
      const n = Math.min(Math.floor(a.count), staffNeeded(c) - c.staff);
      if (!(n > 0)) return no('L’équipe est au complet.');
      const price = hirePrice(s, c) * n;
      if (!pay(price)) return no(`Il te faut ${eur(price)} sur le compte.`);
      c.staff += n;
      return yes(`${n} embauche${n > 1 ? 's' : ''} chez ${c.name}.`);
    }
    case 'fire':
      if (c.staff <= 1) return no('Il faut garder au moins une personne.');
      c.staff--;
      c.morale = Math.max(0, c.morale - 12);
      return yes(`Un départ chez ${c.name}. Le moral baisse.`, 'info');
    case 'bonus': {
      const price = bonusPrice(s, c);
      if (c.morale >= 95) return no('Le moral est déjà au plus haut.');
      if (!pay(price)) return no(`Il te faut ${eur(price)} sur le compte.`);
      c.morale = Math.min(100, c.morale + 30);
      return yes(`Prime versée chez ${c.name}.`);
    }
    case 'grow': {
      if (c.growth) return no('Déjà en développement.');
      if (c.level >= C.maxLevel) return no('Niveau maximum atteint.');
      const price = growPrice(s, c);
      if (!pay(price)) return no(`Il te faut ${eur(price)} sur le compte.`);
      c.invested += price;
      c.growth = { startsAt: s.t, endsAt: s.t + growTicks(s, c) };
      return yes(`${c.name} se développe.`);
    }
    case 'list': {
      if (c.listed) return no('Déjà en bourse.');
      if (c.level < C.listing.level) return no(`Il faut le niveau ${C.listing.level}.`);
      const cash = listingPrice(s, c);
      c.listed = true;
      p.cash += cash;
      recordMove(s, p, `Entrée en bourse de ${c.name}`, cash);
      return yes(`${c.name} entre en bourse : +${eur(cash)}.`);
    }
    case 'sellCompany': {
      const cash = resale(s, c);
      p.cash += cash;
      p.companies = p.companies.filter((x) => x !== c);
      recordMove(s, p, `Revente de ${c.name}`, cash - c.invested);
      return yes(`${c.name} vendue ${eur(cash)}.`, 'info');
    }
  }
}

/** Le moral s'use avec le temps, plus vite quand l'équipe est trop petite. Les développements se terminent même en absence. */
export function companiesTick(s: GameState, p: Player): void {
  const { moraleLoss } = rules(s).companies;
  for (const c of p.companies) {
    const short = c.staff < staffNeeded(c) ? 1.6 : 1;
    c.morale = Math.max(10, c.morale - (moraleLoss * short * rules(s).manage.strategies[c.strategy].loss) / rules(s).time.dayTicks);
    if (c.growth && s.t >= c.growth.endsAt) { c.growth = null; c.level++; p.xp += 10; }
  }
}
