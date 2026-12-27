import { rules, type SectorId } from '../config/balance';
import { recordMove } from './actions';
import { BANK_PERKS, bankDividend } from './dividends';
import { hash } from './rng';
import { earn, SECTORS } from './sectors';
import type { Action, Company, GameState, Outcome, Player } from './types';

type CompanyAction = Extract<Action, { type: 'found' | 'firm' | 'grow' | 'list' | 'sellCompany' | 'buyBank' }>;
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
/** Chiffre d'affaires de référence par jour à ce niveau. */
export const potential = (s: GameState, c: Company) => sectorOf(s, c.sector).revenue * rules(s).companies.revenueGrowth ** (c.level - 1);
/** Bénéfice normal d'un battement : l'unité de compte des dix secteurs. */
export const unitOf = (s: GameState, c: Company) => (potential(s, c) * rules(s).companies.margin * sectorTrend(s, c.sector)) / rules(s).time.dayTicks;
/** Bénéfice par jour, au rythme de la dernière demi-heure. */
export const profit = (s: GameState, c: Company) => c.rate * rules(s).time.dayTicks;
export const companiesProfit = (s: GameState, p: Player) => (p.companies.length ? p.companies.reduce((n, c) => n + profit(s, c), 0) : 0);
export const growPrice = (s: GameState, c: Company) =>
  Math.round((sectorOf(s, c.sector).price * 0.5 * rules(s).companies.costGrowth ** (c.level - 1)) / 10) * 10;
export const growTicks = (s: GameState, c: Company) => Math.round(rules(s).companies.growTicks * c.level ** 1.4);
export const listingPrice = (s: GameState, c: Company) => Math.round(potential(s, c) * rules(s).companies.margin * rules(s).companies.listing.days);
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
    const c: Company = { id: s.nextCompanyId++, sector: a.sector, name, foundedAt: s.t, level: 1, growth: null, listed: false, invested: price, rate: 0, paid: 0, news: null, d: {} };
    c.d = SECTORS[a.sector].init(s);
    p.companies.push(c);
    p.stats.founded++;
    return yes(`${name} est créée.`);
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
    const won = BANK_PERKS.find((x) => x.at === s.bank.percent);
    return yes(`Tu possèdes ${s.bank.percent} % de la banque : ${eur(bankDividend(s, p))} par jour.${won ? ` ${won.text}.` : ''}`);
  }
  const c = p.companies.find((x) => x.id === a.company);
  if (!c) return no('Société introuvable.');
  switch (a.type) {
    case 'firm':
      return SECTORS[c.sector].act(s, p, c, a.act, a.a ?? 0, a.b ?? 0);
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

/** Fait tourner chaque société, même en absence. Renvoie l'argent encaissé. */
export function companiesTick(s: GameState, p: Player): number {
  const before = p.cash;
  for (const c of p.companies) {
    const sector = SECTORS[c.sector];
    // Un fond commun tombe toujours, même sans s'en occuper.
    earn(s, p, c, rules(s).companies.base + (sector.flow?.(s, c) ?? 0));
    sector.tick?.(s, p, c);
    // Les frais et gains décidés entre deux battements comptent dans celui-ci.
    c.rate += (c.paid - c.rate) / 180;
    c.paid = 0;
    if (c.growth && s.t >= c.growth.endsAt) { c.growth = null; c.level++; p.xp += 10; }
  }
  return p.cash - before;
}
