import { rules } from '../config/balance';
import { recordMove } from './actions';
import { between, intBetween, pick } from './rng';
import { wave } from './sectors';
import type { Action, GameState, Home, HomeOffer, Outcome, Player, Tenant } from './types';

/** Un type de bien. `price` : prix d'un bien en bon état, au marché moyen. */
export interface HomeKind { id: string; name: string; price: number; extras: string[] }
export const HOME_KINDS: HomeKind[] = [
  { id: 'chambre', name: 'Chambre de bonne', price: 4000, extras: [] },
  { id: 'studio', name: 'Studio', price: 12000, extras: ['balcon'] },
  { id: 'deux', name: 'Deux-pièces', price: 35000, extras: ['balcon'] },
  { id: 'maison', name: 'Maison de ville', price: 100000, extras: ['jardin', 'solaire'] },
  { id: 'loft', name: 'Loft', price: 300000, extras: ['balcon', 'solaire'] },
  { id: 'villa', name: 'Villa', price: 1e6, extras: ['jardin', 'piscine', 'solaire'] },
  { id: 'immeuble', name: 'Immeuble', price: 4e6, extras: ['balcon', 'ascenseur', 'solaire'] },
  { id: 'hotel', name: 'Hôtel particulier', price: 15e6, extras: ['jardin', 'piscine', 'ascenseur'] },
  { id: 'chateau', name: 'Château', price: 60e6, extras: ['jardin', 'piscine', 'tours'] },
  { id: 'tour', name: 'Tour', price: 250e6, extras: ['ascenseur', 'solaire', 'toit'] },
];
/** Une amélioration. Parts du prix du bien par niveau ; `value` reste sous `cost`, la revente seule ne suffit pas à la rembourser. */
export interface HomeUpgrade { id: string; name: string; text: string; max: number; cost: number; rent: number; value: number; minutes: number }
export const HOME_UPGRADES: HomeUpgrade[] = [
  { id: 'cuisine', name: 'Cuisine', text: 'Loyer +10 %', max: 3, cost: 0.07, rent: 0.1, value: 0.05, minutes: 8 },
  { id: 'bain', name: 'Salle de bain', text: 'Loyer +8 %', max: 3, cost: 0.055, rent: 0.08, value: 0.04, minutes: 6 },
  { id: 'isolation', name: 'Isolation', text: 'S’use moins vite, loyer +4 %', max: 3, cost: 0.05, rent: 0.04, value: 0.03, minutes: 12 },
  { id: 'deco', name: 'Décoration', text: 'Les locataires paient 6 % de plus', max: 3, cost: 0.04, rent: 0.06, value: 0.02, minutes: 4 },
  { id: 'balcon', name: 'Balcon', text: 'Loyer +12 %', max: 1, cost: 0.08, rent: 0.12, value: 0.07, minutes: 15 },
  { id: 'jardin', name: 'Jardin', text: 'Loyer +9 %, valeur en hausse', max: 2, cost: 0.07, rent: 0.09, value: 0.065, minutes: 12 },
  { id: 'piscine', name: 'Piscine', text: 'Loyer +20 %', max: 1, cost: 0.14, rent: 0.2, value: 0.11, minutes: 30 },
  { id: 'solaire', name: 'Panneaux solaires', text: 'Loyer +9 %', max: 2, cost: 0.06, rent: 0.09, value: 0.04, minutes: 10 },
  { id: 'ascenseur', name: 'Ascenseur', text: 'Loyer +16 %', max: 1, cost: 0.11, rent: 0.16, value: 0.08, minutes: 25 },
  { id: 'tours', name: 'Tours restaurées', text: 'Loyer +22 %', max: 1, cost: 0.15, rent: 0.22, value: 0.12, minutes: 40 },
  { id: 'toit', name: 'Bar sur le toit', text: 'Loyer +22 %', max: 1, cost: 0.15, rent: 0.22, value: 0.1, minutes: 40 },
];
const STREETS = ['rue des Lilas', 'quai Nord', 'place du Marché', 'rue Haute', 'avenue de la Gare', 'impasse du Four', 'rue des Bains', 'boulevard Sud', 'rue du Moulin', 'allée des Tilleuls', 'rue Mirabelle', 'chemin du Lac'];
const PEOPLE = ['Mme Girard', 'Karim et Lou', 'M. Petit', 'Awa', 'La famille Moreau', 'Un étudiant', 'Deux infirmières', 'M. Nguyen', 'Sofia', 'Un DJ', 'Les Lambert', 'Une retraitée', 'Trois colocs', 'Hugo', 'Mme Diallo'];
const MIN = 6;

export const homeKind = (id: string) => HOME_KINDS.find((k) => k.id === id)!;
export const homeUpgrades = (h: { kind: string }) => { const { extras } = homeKind(h.kind); return HOME_UPGRADES.filter((u, i) => i < 4 || extras.includes(u.id)); };
const sum = (h: { up: Record<string, number> }, f: (u: HomeUpgrade) => number) => HOME_UPGRADES.reduce((n, u) => n + (h.up[u.id] ?? 0) * f(u), 0);
/** Niveau du marché pour un type de bien, autour de 1. */
export const homeMarket = (s: GameState, kind: string, t = s.t) => 0.86 + 0.28 * wave(s, `biens/${kind}`, 330, t);
export const homeWorth = (s: GameState, h: { kind: string; cond: number; up: Record<string, number> }, t = s.t) =>
  homeKind(h.kind).price * (1 + sum(h, (u) => u.value)) * (0.7 + 0.3 * h.cond / 100) * homeMarket(s, h.kind, t);
export const homeSale = (s: GameState, h: Home) => homeWorth(s, h) * (1 - rules(s).homes.fee);
/** Loyer par jour d'un bien loué à un locataire ordinaire. */
export const homeRent = (s: GameState, h: Home) => homeKind(h.kind).price * rules(s).homes.rent * (1 + sum(h, (u) => u.rent)) * (0.55 + 0.45 * h.cond / 100);
/** Loyer vraiment encaissé par jour, travaux et gérant compris. */
export const homeIncome = (s: GameState, p: Player, h: Home) => (h.tenant ? homeRent(s, h) * h.tenant.pay * (h.work ? 0.5 : 1) * (p.agent ? 1 - rules(s).homes.agent : 1) : 0);
export const homesIncome = (s: GameState, p: Player) => (p.homes.length ? p.homes.reduce((n, h) => n + homeIncome(s, p, h), 0) : 0);
export const homesWorth = (s: GameState, p: Player) => (p.homes.length ? p.homes.reduce((n, h) => n + homeSale(s, h), 0) : 0);
export const offerPrice = (s: GameState, o: HomeOffer) => Math.round(homeWorth(s, o) * o.rate);
export const homeUpgradePrice = (h: Home, id: string) => { const u = HOME_UPGRADES.find((x) => x.id === id)!; return Math.round(homeKind(h.kind).price * u.cost * (1 + 0.35 * (h.up[id] ?? 0))); };
export const homeRepairPrice = (h: Home) => Math.round(homeKind(h.kind).price * 0.2 * (1 - h.cond / 100));
export const homeWorkTicks = (h: Home, id: string) => Math.round(MIN * (id === 'etat' ? 4 + 12 * (1 - h.cond / 100) : HOME_UPGRADES.find((u) => u.id === id)!.minutes * (1 + 0.5 * (h.up[id] ?? 0))));

/** Trois biens en vitrine, à la portée du joueur ou un peu au-dessus. */
function showcase(s: GameState, p: Player): HomeOffer[] {
  const reach = Math.max(p.cash, 0.15 * homesWorth(s, p));
  const top = Math.max(1, HOME_KINDS.filter((k) => k.price * 0.7 <= reach).length);
  // Trois types différents : le plus cher possible, un en dessous, et un au-dessus ou plus bas encore.
  const last = HOME_KINDS.length - 1;
  const base = Math.min(last, top - 1);
  const kinds = [...new Set([base, Math.max(0, base - 1), Math.min(last, base + 1), Math.max(0, base - 2), Math.min(last, base + 2)])].slice(0, 3);
  return kinds.map((at) => {
    return { kind: HOME_KINDS[at].id, street: pick(s.rng, 'actions', STREETS), cond: intBetween(s.rng, 'actions', 25, 95), rate: between(s.rng, 'actions', 0.96, 1.12), up: {} };
  });
}
/** Deux candidats : l'un tranquille, l'autre paie mieux mais use le logement. */
function candidates(s: GameState): Tenant[] {
  const hours = () => Math.round(between(s.rng, 'actions', 3, 8) * 60 * MIN);
  const first = pick(s.rng, 'actions', PEOPLE);
  return [
    { name: first, pay: between(s.rng, 'actions', 0.86, 1), wear: 0.6, length: hours(), until: 0 },
    { name: pick(s.rng, 'actions', PEOPLE.filter((x) => x !== first)), pay: between(s.rng, 'actions', 1.12, 1.35), wear: 2.1, length: hours(), until: 0 },
  ];
}
const settle = (s: GameState, h: Home, x: Tenant) => { h.tenant = { ...x, until: s.t + x.length }; h.candidates = []; };

/** Loyers, usure, travaux et fins de bail. Renvoie le loyer du battement. */
export function estateTick(s: GameState, p: Player): number {
  const R = rules(s).homes;
  if (s.t >= s.agency.until) s.agency = { offers: showcase(s, p), until: s.t + R.refresh };
  const income = homesIncome(s, p) / rules(s).time.dayTicks;
  for (const h of p.homes) {
    if (h.work && s.t >= h.work.endsAt) {
      if (h.work.what === 'etat') h.cond = 100; else h.up[h.work.what] = (h.up[h.work.what] ?? 0) + 1;
      h.work = null;
      p.xp += 8;
    }
    if (h.tenant) {
      h.cond = Math.max(10, h.cond - (R.wear * h.tenant.wear * (1 - 0.22 * (h.up.isolation ?? 0))) / (60 * MIN));
      if (s.t >= h.tenant.until) { h.tenant = null; h.candidates = candidates(s); }
    }
    if (!h.tenant && p.agent && h.candidates.length) settle(s, h, h.candidates[0]);
  }
  return income;
}

type HomeAction = Extract<Action, { type: 'home' }>;
export function homeAction(s: GameState, p: Player, a: HomeAction): Outcome {
  const R = rules(s).homes;
  const no = (message: string): Outcome => ({ ok: false, message });
  const yes = (message: string, tone: 'good' | 'info' | 'bad' = 'good'): Outcome => ({ ok: true, message, tone });
  const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
  const pay = (n: number) => { if (p.cash + 1e-6 < n) return false; p.cash = Math.max(0, p.cash - n); return true; };
  if (!R.on) return no('Pas dans cette partie.');
  if (a.act === 'agent') { p.agent = !p.agent; return yes(p.agent ? 'Le gérant s’occupe des locataires.' : 'Tu choisis tes locataires.', 'info'); }
  if (a.act === 'buy') {
    const o = s.agency.offers[a.id];
    if (!o) return no('Ce bien est déjà vendu.');
    if (p.homes.length >= R.max) return no(`${R.max} biens au plus.`);
    const price = offerPrice(s, o);
    if (!pay(price)) return no(`Il te faut ${eur(price)} sur le compte.`);
    p.homes.push({ id: s.nextHomeId++, kind: o.kind, street: o.street, cond: o.cond, up: {}, paid: price, work: null, tenant: null, candidates: candidates(s), fixedAt: -1e6 });
    s.agency.offers.splice(a.id, 1);
    p.xp += 15;
    return yes(`${homeKind(o.kind).name} acheté. Trouve un locataire.`);
  }
  const h = p.homes.find((x) => x.id === a.id);
  if (!h) return no('Bien introuvable.');
  switch (a.act) {
    case 'rent': {
      const x = h.candidates[Number(a.what)];
      if (h.tenant || !x) return no('Ce candidat n’est plus là.');
      settle(s, h, x);
      return yes(`${x.name} emménage.`);
    }
    case 'work': {
      if (h.work) return no('Des travaux sont déjà en cours.');
      const what = a.what ?? '';
      if (what === 'etat' ? h.cond >= 95 : !homeUpgrades(h).some((u) => u.id === what && (h.up[what] ?? 0) < u.max)) return no('Rien à faire ici.');
      const price = what === 'etat' ? homeRepairPrice(h) : homeUpgradePrice(h, what);
      if (!pay(price)) return no(`Il te faut ${eur(price)} sur le compte.`);
      h.paid += price;
      h.work = { what, startsAt: s.t, endsAt: s.t + homeWorkTicks(h, what) };
      return yes('Travaux lancés.');
    }
    case 'fix': {
      const score = Number(a.what);
      if (s.t < h.fixedAt + R.fixWait) return no('Laisse passer un peu de temps avant de bricoler encore.');
      if (h.cond >= 95) return no('Tout est en bon état.');
      h.fixedAt = s.t;
      if (!(score >= 40)) return yes('Raté, rien n’est réparé.', 'bad');
      const gain = Math.round(Math.min(100, score) / 4);
      h.cond = Math.min(100, h.cond + gain);
      return yes(`État +${gain}.`);
    }
    case 'sell': {
      if (h.work) return no('Attends la fin des travaux.');
      const cash = homeSale(s, h);
      p.cash += cash;
      p.homes = p.homes.filter((x) => x !== h);
      recordMove(s, p, `Vente : ${homeKind(h.kind).name}, ${h.street}`, cash - h.paid);
      return yes(`Vendu ${eur(cash)}, ${cash >= h.paid ? 'gain' : 'perte'} de ${eur(Math.abs(cash - h.paid))}.`, cash >= h.paid ? 'good' : 'bad');
    }
  }
  return no('Impossible.');
}
