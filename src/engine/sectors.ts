import { rules, type SectorId } from '../config/balance';
import { potential, sectorTrend, unitOf } from './companies';
import { between, hash, pick, rand } from './rng';
import type { Company, GameState, Outcome, Player } from './types';

/**
 * Chaque secteur est un petit jeu à part. Tous partagent la même unité : `unitOf`, le bénéfice normal d'un battement.
 * `flow` : revenu continu, en part de cette unité. Les coups ponctuels passent par `earn`.
 */
export interface Sector {
  init: (s: GameState) => object;
  flow?: (s: GameState, c: Company) => number;
  tick?: (s: GameState, p: Player, c: Company) => void;
  act: (s: GameState, p: Player, c: Company, what: string, a: number, b: number) => Outcome;
  /** Ce qui attend une décision, ou rien. */
  todo: (s: GameState, c: Company) => string | null;
}

export const no = (message: string): Outcome => ({ ok: false, message });
const yes = (message: string, tone: 'good' | 'info' | 'bad' = 'good'): Outcome => ({ ok: true, message, tone });
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const MIN = 6;
const int = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n < max;
const chance = (s: GameState, p: number) => rand(s.rng, 'actions') < p;
const from = <T,>(s: GameState, list: readonly T[]) => pick(s.rng, 'actions', list);
/** Onde lente propre à une société : même partie, même instant, même valeur, entre 0 et 1. */
export const wave = (s: GameState, key: string, minutes: number, t = s.t) => {
  const h = hash(`${s.seed}/${key}`);
  return 0.5 + 0.5 * Math.sin(2 * Math.PI * (t / (minutes * MIN) + (h % 997) / 997));
};
/** Valeur fixe par période, pour ce qui change d'un coup. */
export const slot = (s: GameState, key: string, minutes: number, n: number, t = s.t) => hash(`${s.seed}/${key}/${Math.floor(t / (minutes * MIN))}`) % n;
export const slotLeft = (s: GameState, minutes: number) => minutes * MIN - (s.t % (minutes * MIN));

/** Encaisse un gain, moins la part des actionnaires. `principal` : mise récupérée, qui n'est pas un bénéfice. */
export function earn(s: GameState, p: Player, c: Company, units: number, principal = 0): number {
  const gain = (units - principal) * unitOf(s, c);
  const net = c.listed && gain > 0 ? gain * (1 - rules(s).companies.listing.share) : gain;
  p.cash += net + principal * unitOf(s, c);
  if (net > 0) p.stats.income += net;
  c.paid += net;
  return net + principal * unitOf(s, c);
}
function spend(s: GameState, p: Player, c: Company, units: number, invest = false): string | null {
  const euros = units * unitOf(s, c);
  if (p.cash + 1e-6 < euros) return `Il te faut ${eur(euros)} sur le compte.`;
  p.cash = Math.max(0, p.cash - euros);
  if (!invest) c.paid -= euros;
  return null;
}
export const costOf = (s: GameState, c: Company, units: number) => units * unitOf(s, c);
const success = (p: Player) => { p.stats.contracts = (p.stats.contracts ?? 0) + 1; p.xp += 8; };
const note = (c: Company, text: string, good: boolean) => { c.news = { text, good }; };
/** Lecture typée des données propres au secteur. */
export const data = <D,>(c: Company) => c.d as D;

// ---------- Nettoyage : répartir les équipes ----------
export interface Menage { clients: { name: string; need: number; crew: number; mood: number; pay: number }[] }
const PLACES = ['Tour Mercure', 'Lycée Pagnol', 'Piscine', 'Cinéma', 'Mairie annexe', 'Clinique', 'Parking Nord', 'Gymnase', 'Théâtre', 'Marché couvert', 'Hôtel du Parc', 'Bibliothèque'];
const client = (s: GameState, used: string[]) => ({ name: from(s, PLACES.filter((x) => !used.includes(x))), need: 1 + Math.floor(rand(s.rng, 'actions') * 3), crew: 0, mood: 70, pay: between(s.rng, 'actions', 0.7, 1.4) });
export const crews = (c: Company) => Math.min(9, 4 + Math.floor(c.level / 5));
export const crewsFree = (c: Company) => crews(c) - data<Menage>(c).clients.reduce((n, x) => n + x.crew, 0);
const menage: Sector = {
  init: (s) => { const clients: Menage['clients'] = []; for (let i = 0; i < 4; i++) clients.push(client(s, clients.map((x) => x.name))); clients.forEach((x) => { x.crew = 1; }); return { clients }; },
  flow: (_, c) => { const { clients } = data<Menage>(c); const all = clients.reduce((n, x) => n + x.pay, 0); return 0.1 + 1.7 * clients.reduce((n, x) => n + x.pay * Math.min(1, x.crew / x.need) * (0.4 + 0.6 * x.mood / 100), 0) / all; },
  tick: (s, _, c) => {
    const d = data<Menage>(c);
    d.clients.forEach((x, i) => {
      x.mood = Math.min(100, Math.max(0, x.mood + (x.crew >= x.need ? 0.25 : -0.12 * (x.need - x.crew))));
      // Les besoins bougent : il faut redéployer.
      if (chance(s, 1 / (45 * MIN))) x.need = Math.min(3, Math.max(1, x.need + (chance(s, 0.5) ? 1 : -1)));
      if (x.mood <= 0) { note(c, `${x.name} a résilié`, false); d.clients[i] = client(s, d.clients.map((y) => y.name)); }
    });
  },
  act: (_, _p, c, what, a, b) => {
    const x = data<Menage>(c).clients[a];
    if (what !== 'crew' || !x || Math.abs(b) !== 1) return no('Impossible.');
    if (b > 0 && crewsFree(c) < 1) return no('Aucune équipe libre.');
    if (x.crew + b < 0) return no('Personne à retirer.');
    x.crew += b;
    return yes(b > 0 ? `Une équipe part : ${x.name}.` : `Une équipe revient de : ${x.name}.`, 'info');
  },
  todo: (_, c) => { const { clients } = data<Menage>(c); const free = crewsFree(c); const short = clients.filter((x) => x.crew < x.need).length; const extra = clients.some((x) => x.crew > x.need); return short && (free > 0 || extra) ? `${short} client${short > 1 ? 's' : ''} mal servi${short > 1 ? 's' : ''}` : null; },
};

// ---------- Livraison : envoyer les camions ----------
export interface Livraison { trucks: { route: number; from: number; until: number; broken: boolean }[] }
export const ROUTES = [
  { name: 'En ville', minutes: 8, gain: 1.15, risk: 0.02 }, { name: 'Autoroute', minutes: 30, gain: 1.45, risk: 0.1 }, { name: 'Montagne', minutes: 18, gain: 2.5, risk: 0.36 },
] as const;
export const fleet = (c: Company) => Math.min(5, 2 + Math.floor(c.level / 6));
const livraison: Sector = {
  init: () => ({ trucks: [{ route: -1, from: 0, until: 0, broken: false }, { route: -1, from: 0, until: 0, broken: false }] }),
  flow: () => 0.2,
  tick: (s, p, c) => {
    const { trucks } = data<Livraison>(c);
    while (trucks.length < fleet(c)) trucks.push({ route: -1, from: 0, until: 0, broken: false });
    for (const x of trucks) {
      if (x.route < 0 || s.t < x.until) continue;
      const r = ROUTES[x.route];
      if (!x.broken && chance(s, r.risk)) { x.broken = true; x.from = s.t; x.until = s.t + 8 * MIN; note(c, `Camion en panne, trajet ${r.name.toLowerCase()}`, false); continue; }
      if (!x.broken) { const got = earn(s, p, c, (r.minutes * MIN * r.gain) / trucks.length); success(p); note(c, `Livré, ${eur(got)}`, true); }
      x.route = -1; x.broken = false;
    }
  },
  act: (s, _, c, what, a) => {
    if (what !== 'send' || !int(a, ROUTES.length)) return no('Trajet inconnu.');
    const free = data<Livraison>(c).trucks.filter((x) => x.route < 0);
    if (!free.length) return no('Tous les camions roulent.');
    Object.assign(free[0], { route: a, from: s.t, until: s.t + ROUTES[a].minutes * MIN });
    return yes(`Un camion part : ${ROUTES[a].name.toLowerCase()}.`, 'info');
  },
  todo: (_, c) => { const n = data<Livraison>(c).trucks.filter((x) => x.route < 0).length; return n ? `${n} camion${n > 1 ? 's' : ''} à l’arrêt` : null; },
};

// ---------- Immobilier : acheter, rénover, louer, revendre ----------
export interface Immo { homes: { name: string; size: number; fresh: boolean; worksUntil: number; rented: boolean; paid: number }[]; offers: { name: string; size: number; rate: number }[]; offersAt: number }
const HOMES = ['Studio rue Haute', 'Deux-pièces du port', 'Maison de ville', 'Loft des quais', 'Villa du lac', 'Local d’angle', 'Duplex du centre', 'Pavillon', 'Atelier', 'Penthouse'];
export const HOME_UNITS = 1080;
export const homeSlots = (c: Company) => Math.min(6, 3 + Math.floor(c.level / 8));
export const homeValue = (s: GameState, c: Company, h: { size: number; fresh?: boolean }, t = s.t) => HOME_UNITS * h.size * (h.fresh ? 1.35 : 1) * (0.7 + 0.6 * wave(s, `${c.id}/immo`, 420, t));
const homeOffer = (s: GameState) => ({ name: from(s, HOMES), size: between(s.rng, 'actions', 0.6, 1.4), rate: between(s.rng, 'actions', 0.82, 1.08) });
const immo: Sector = {
  init: (s) => ({ homes: [{ name: HOMES[0], size: 0.8, fresh: false, worksUntil: 0, rented: true, paid: 700 }], offers: [homeOffer(s), homeOffer(s)], offersAt: s.t + 40 * MIN }),
  flow: (s, c) => 0.1 + data<Immo>(c).homes.reduce((n, h) => n + (h.rented && s.t >= h.worksUntil ? (h.size * (h.fresh ? 1.6 : 1)) / 4.6 : 0), 0) * (3 / homeSlots(c)),
  tick: (s, _, c) => {
    const d = data<Immo>(c);
    if (s.t >= d.offersAt) { d.offers = [homeOffer(s), homeOffer(s)]; d.offersAt = s.t + 40 * MIN; }
    for (const h of d.homes) if (h.worksUntil && s.t >= h.worksUntil) { h.worksUntil = 0; h.fresh = true; note(c, `${h.name} est rénové`, true); }
  },
  act: (s, p, c, what, a) => {
    const d = data<Immo>(c);
    if (what === 'buy') {
      const o = d.offers[a];
      if (!o) return no('Offre expirée.');
      if (d.homes.length >= homeSlots(c)) return no('Plus de place, vends d’abord un bien.');
      const units = homeValue(s, c, o) * o.rate;
      const fail = spend(s, p, c, units, true); if (fail) return no(fail);
      d.homes.push({ name: o.name, size: o.size, fresh: false, worksUntil: 0, rented: false, paid: units });
      d.offers.splice(a, 1);
      return yes(`${o.name} acheté.`);
    }
    const h = d.homes[a];
    if (!h) return no('Bien introuvable.');
    if (h.worksUntil) return no('Travaux en cours.');
    if (what === 'rent') { h.rented = !h.rented; return yes(h.rented ? `${h.name} est loué.` : `${h.name} est libre.`, 'info'); }
    if (what === 'works') {
      if (h.fresh) return no('Déjà rénové.');
      const fail = spend(s, p, c, HOME_UNITS * h.size * 0.12, true); if (fail) return no(fail);
      h.paid += HOME_UNITS * h.size * 0.12;
      h.worksUntil = s.t + 20 * MIN;
      return yes('Travaux lancés.');
    }
    if (what === 'sell') {
      if (h.rented) return no('Libère le logement avant de vendre.');
      const units = homeValue(s, c, h);
      const got = earn(s, p, c, units, h.paid);
      if (units > h.paid) success(p);
      d.homes.splice(a, 1);
      note(c, `${h.name} vendu ${eur(got)}`, units > h.paid);
      return yes(`Vendu ${eur(got)}.`, units > h.paid ? 'good' : 'bad');
    }
    return no('Impossible.');
  },
  todo: (s, c) => { const d = data<Immo>(c); const idle = d.homes.filter((h) => !h.rented && !h.worksUntil).length; return idle ? `${idle} logement${idle > 1 ? 's' : ''} vide${idle > 1 ? 's' : ''}` : d.homes.length < homeSlots(c) && d.offers.some((o) => o.rate < 0.92) && homeValue(s, c, { size: 1 }) < HOME_UNITS ? 'Bonne affaire à saisir' : null; },
};

// ---------- Jeux vidéo : créer, corriger, sortir ----------
export interface Jeux { game: { name: string; genre: number; done: number; bugs: number; hype: number } | null; shelf: { name: string; score: number; left: number; rate: number; earned: number }[]; made: number }
export const GENRES = ['Course', 'Gestion', 'Aventure', 'Combat'] as const;
const TITLES = [['Pigeon Racer', 'Caddie Fury', 'Turbo Mamie'], ['Kebab Tycoon', 'Camping Boss', 'Laverie 3000'], ['Le Dernier Bus', 'Grotte 12', 'Sous le Lavabo'], ['Baston Brocante', 'Judo Voisins', 'Rixe au Marché']];
export const DEV_MINUTES = 35;
export const hotGenre = (s: GameState) => slot(s, 'genre', 90, 4);
const jeux: Sector = {
  init: () => ({ game: null, shelf: [], made: 0 }),
  flow: () => 0.12,
  tick: (s, p, c) => {
    const d = data<Jeux>(c);
    if (d.game && d.game.done < 100) {
      d.game.done = Math.min(100, d.game.done + 100 / (DEV_MINUTES * MIN));
      if (chance(s, 14 / (DEV_MINUTES * MIN))) d.game.bugs++;
    }
    for (const g of d.shelf) if (g.left > 0) { g.left--; g.earned += earn(s, p, c, g.rate); }
  },
  act: (s, p, c, what, a) => {
    const d = data<Jeux>(c);
    if (what === 'start') {
      if (d.game) return no('Un jeu est déjà en développement.');
      if (!int(a, 4)) return no('Genre inconnu.');
      const base = TITLES[a][d.made % 3]; const n = Math.floor(d.made / 3) + 1;
      d.game = { name: n > 1 ? `${base} ${n}` : base, genre: a, done: 0, bugs: 0, hype: 15 };
      d.made++;
      return yes(`Développement lancé : ${d.game.name}.`);
    }
    const g = d.game;
    if (!g) return no('Aucun jeu en cours.');
    if (what === 'fix') { if (!g.bugs) return no('Plus aucun bug.'); const n = Math.min(g.bugs, Math.max(0, Math.round(a / 12))); if (!n) return yes('Aucun bug corrigé cette fois.', 'bad'); g.bugs -= n; p.xp += 8; return yes(`${n} bug${n > 1 ? 's' : ''} corrigé${n > 1 ? 's' : ''}.`); }
    if (what === 'trailer') { if (g.hype >= 100) return no('Tout le monde l’attend déjà.'); const fail = spend(s, p, c, 22); if (fail) return no(fail); g.hype = Math.min(100, g.hype + 22); return yes('Bande-annonce diffusée, attente +22.'); }
    if (what === 'release') {
      if (g.done < 50) return no('Trop tôt, le jeu ne tourne pas encore.');
      const score = Math.max(5, Math.min(100, Math.round(g.done * 0.8 - g.bugs * 5 + (g.genre === hotGenre(s) ? 14 : 0) + between(s.rng, 'actions', -4, 12))));
      const total = DEV_MINUTES * MIN * 1.05 * (score / 70) ** 1.6 * (0.55 + g.hype / 130);
      d.shelf = [{ name: g.name, score, left: 60 * MIN, rate: total / (60 * MIN), earned: 0 }, ...d.shelf].slice(0, 5);
      d.game = null;
      if (score >= 60) success(p);
      note(c, `${g.name} noté ${score} sur 100`, score >= 60);
      return yes(`${g.name} est sorti : ${score} sur 100.`, score >= 60 ? 'good' : 'bad');
    }
    return no('Impossible.');
  },
  todo: (_, c) => { const { game } = data<Jeux>(c); return !game ? 'Aucun jeu en cours' : game.done >= 100 ? 'Jeu prêt à sortir' : game.bugs >= 5 ? `${game.bugs} bugs à corriger` : null; },
};

// ---------- Vêtements : suivre la mode ----------
export interface Vetements { run: { style: number; size: number; readyAt: number } | null; sales: { style: number; left: number; rate: number }[] }
export const STYLES = ['Sport', 'Chic', 'Rétro', 'Rue'] as const;
export const SIZES = [{ name: 'Petite', cost: 0.25, power: 0.75 }, { name: 'Moyenne', cost: 0.5, power: 1.35 }, { name: 'Grande', cost: 0.95, power: 2.1 }] as const;
/** Popularité d'un style, de 0 à 1. */
export const styleHeat = (s: GameState, i: number, t = s.t) => 0.75 * wave(s, `mode/${i}`, 95 + i * 17, t) + 0.25 * wave(s, `mode2/${i}`, 41 + i * 7, t);
const SEW = 15; const SELL = 30;
const mode: Sector = {
  init: () => ({ run: null, sales: [] }),
  flow: () => 0.15,
  tick: (s, p, c) => {
    const d = data<Vetements>(c);
    if (d.run && s.t >= d.run.readyAt) {
      d.sales = [{ style: d.run.style, left: SELL * MIN, rate: ((SEW + SELL) * SIZES[d.run.size].power) / SELL }, ...d.sales].slice(0, 3);
      const hot = styleHeat(s, d.run.style) > 0.55; if (hot) success(p);
      note(c, `Collection ${STYLES[d.run.style].toLowerCase()} en vente${hot ? ', elle plaît' : ', elle plaît peu'}`, hot);
      d.run = null;
    }
    for (const x of d.sales) if (x.left > 0) { x.left--; earn(s, p, c, x.rate * 1.65 * styleHeat(s, x.style) ** 1.3); }
    d.sales = d.sales.filter((x) => x.left > 0);
  },
  act: (s, p, c, what, a, b) => {
    const d = data<Vetements>(c);
    if (what !== 'launch' || !int(a, 4) || !int(b, 3)) return no('Collection impossible.');
    if (d.run) return no('Une collection est déjà en couture.');
    const fail = spend(s, p, c, SIZES[b].cost * (SEW + SELL) * MIN); if (fail) return no(fail);
    d.run = { style: a, size: b, readyAt: s.t + SEW * MIN };
    return yes(`Collection ${STYLES[a].toLowerCase()} lancée.`);
  },
  todo: (_, c) => (data<Vetements>(c).run ? null : 'Aucune collection en couture'),
};

// ---------- Transport : lignes et prix des billets ----------
export interface Transport { lines: { name: string; price: number }[] }
const LINES = ['Gare – Port', 'Centre – Aéroport', 'Lac – Stade', 'Campus – Halles', 'Nord – Sud'];
export const lineSlots = (c: Company) => Math.min(5, 2 + Math.floor(c.level / 5));
const best = (s: GameState, c: Company, i: number) => slot(s, `${c.id}/ligne/${i}`, 40 + i * 9, 5);
/** Remplissage visible : plein veut dire que l'on pourrait vendre plus cher. */
export const crowding = (s: GameState, c: Company, i: number) => { const gap = data<Transport>(c).lines[i].price - best(s, c, i); return Math.round(gap <= 0 ? Math.min(100, 88 - gap * 6) : Math.max(8, 88 - gap * 24)); };
const lineYield = (s: GameState, c: Company, i: number) => Math.max(0.1, 1 - 0.21 * Math.abs(data<Transport>(c).lines[i].price - best(s, c, i)));
export const LINE_COST = 240;
const transport: Sector = {
  init: () => ({ lines: [{ name: LINES[0], price: 2 }, { name: LINES[1], price: 2 }] }),
  flow: (s, c) => 0.1 + (1.2 * data<Transport>(c).lines.reduce((n, _, i) => n + lineYield(s, c, i), 0)) / lineSlots(c),
  act: (s, p, c, what, a, b) => {
    const { lines } = data<Transport>(c);
    if (what === 'open') { if (lines.length >= lineSlots(c)) return no('Développe la société pour ouvrir une ligne.'); const fail = spend(s, p, c, LINE_COST); if (fail) return no(fail); lines.push({ name: LINES[lines.length], price: 2 }); return yes(`Ligne ${lines[lines.length - 1].name} ouverte.`); }
    const l = lines[a];
    if (what !== 'price' || !l || Math.abs(b) !== 1) return no('Impossible.');
    if (l.price + b < 0 || l.price + b > 4) return no('Prix limite atteint.');
    l.price += b;
    const full = crowding(s, c, a);
    return yes(`${l.name} : rempli à ${full} %.`, full < 60 ? 'bad' : 'info');
  },
  todo: (s, c) => { const { lines } = data<Transport>(c); const off = lines.filter((_, i) => crowding(s, c, i) < 60 || crowding(s, c, i) >= 98).length; return lines.length < lineSlots(c) ? 'Une ligne à ouvrir' : off ? `${off} prix à revoir` : null; },
};

// ---------- Énergie : stocker et vendre au bon moment ----------
export interface Energie { charge: number; selling: boolean }
export const energyPrice = (s: GameState, c: Company, t = s.t) => 0.35 + 1.25 * (0.7 * wave(s, `${c.id}/prix`, 19, t) + 0.3 * wave(s, `${c.id}/prix2`, 7, t));
export const FULL_MINUTES = 14;
const energie: Sector = {
  init: () => ({ charge: 30, selling: false }),
  tick: (s, p, c) => {
    const d = data<Energie>(c); const step = 100 / (FULL_MINUTES * MIN);
    if (d.selling) {
      const out = Math.min(d.charge + step, step * 4);
      d.charge = Math.max(0, d.charge + step - out);
      earn(s, p, c, (out / step) * energyPrice(s, c) * 1.1);
      if (d.charge <= 0) { d.selling = false; success(p); note(c, 'Batteries vides, on recharge', true); }
    } else if (d.charge < 100) { d.charge = Math.min(100, d.charge + step); earn(s, p, c, 0.1); }
    // Batteries pleines : le surplus part à bas prix.
    else earn(s, p, c, 0.45);
  },
  act: (_, _p, c, what) => { const d = data<Energie>(c); if (what !== 'toggle') return no('Impossible.'); if (!d.selling && d.charge < 5) return no('Batteries vides.'); d.selling = !d.selling; return yes(d.selling ? 'Tu vends.' : 'Tu stockes.', 'info'); },
  todo: (s, c) => { const d = data<Energie>(c); return !d.selling && d.charge >= 100 ? 'Batteries pleines' : !d.selling && d.charge > 50 && energyPrice(s, c) > 1.3 ? 'Prix très haut' : null; },
};

// ---------- Médicaments : financer des recherches ----------
export interface Pharma { labs: ({ name: string; risk: number; phase: number; until: number } | null)[] }
export const RISKS = [{ name: 'Prudente', odds: 0.92, gain: 2.1 }, { name: 'Ambitieuse', odds: 0.8, gain: 3.4 }, { name: 'Audacieuse', odds: 0.62, gain: 7.6 }] as const;
const DRUGS = ['Mirabel 200', 'Nozalor', 'Tousstop', 'Sérénix', 'Dormivite', 'Allergan’t', 'Vitaflore', 'Rhumex', 'Calmadou', 'Febrilib'];
export const PHASE = 12;
export const labCount = (c: Company) => Math.min(4, 2 + Math.floor(c.level / 8));
/** Valeur de revente d'une recherche réussie jusqu'ici, ou de son arrivée au bout. */
export const drugWorth = (lab: { risk: number; phase: number }, labs: number) => (3 * PHASE * MIN * RISKS[lab.risk].gain * [0.15, 0.42, 0.7, 1][lab.phase]) / labs;
const pharma: Sector = {
  init: () => ({ labs: [null, null] }),
  flow: () => 0.15,
  tick: (s, p, c) => {
    const { labs } = data<Pharma>(c);
    while (labs.length < labCount(c)) labs.push(null);
    labs.forEach((x, i) => {
      if (!x || !x.until || s.t < x.until) return;
      x.until = 0;
      if (!chance(s, RISKS[x.risk].odds)) { note(c, `${x.name} abandonné en phase ${x.phase + 1}`, false); labs[i] = null; return; }
      x.phase++;
      if (x.phase >= 3) { const got = earn(s, p, c, drugWorth(x, labs.length)); success(p); note(c, `${x.name} autorisé, ${eur(got)}`, true); labs[i] = null; }
    });
  },
  act: (s, p, c, what, a, b) => {
    const { labs } = data<Pharma>(c);
    if (!int(a, labs.length)) return no('Laboratoire introuvable.');
    const x = labs[a];
    const fee = (PHASE * MIN * 0.28) / labs.length;
    if (what === 'fund') { if (x) return no('Laboratoire occupé.'); if (!int(b, 3)) return no('Recherche inconnue.'); const fail = spend(s, p, c, fee); if (fail) return no(fail); labs[a] = { name: from(s, DRUGS.filter((n) => !labs.some((l) => l?.name === n))), risk: b, phase: 0, until: s.t + PHASE * MIN }; return yes(`Recherche lancée : ${labs[a]!.name}.`); }
    if (!x || x.until) return no('Rien à décider pour l’instant.');
    if (what === 'next') { const fail = spend(s, p, c, fee); if (fail) return no(fail); x.until = s.t + PHASE * MIN; return yes(`${x.name} passe en phase ${x.phase + 1}.`); }
    if (what === 'license') { const got = earn(s, p, c, drugWorth(x, labs.length)); success(p); labs[a] = null; return yes(`Licence vendue ${eur(got)}.`); }
    return no('Impossible.');
  },
  todo: (_, c) => { const { labs } = data<Pharma>(c); const wait = labs.filter((x) => x && !x.until).length; const free = labs.filter((x) => !x).length; return wait ? `${wait} résultat${wait > 1 ? 's' : ''} à examiner` : free ? `${free} laboratoire${free > 1 ? 's' : ''} libre${free > 1 ? 's' : ''}` : null; },
};

// ---------- Fusées : préparer un lancement ----------
export interface Spatial { checks: number[]; busy: { i: number; until: number } | null; heavy: boolean; builtAt: number; flights: number; lost: number }
export const CHECKS = ['Moteurs', 'Carburant', 'Guidage', 'Équipage'] as const;
export const WEATHER = [{ name: 'Ciel clair', odds: 0.08 }, { name: 'Nuageux', odds: 0 }, { name: 'Vent fort', odds: -0.2 }] as const;
export const skyOf = (s: GameState, c: Company) => slot(s, `${c.id}/meteo`, 9, 3);
export const launchOdds = (s: GameState, c: Company) => { const d = data<Spatial>(c); return Math.min(0.97, Math.max(0.05, 0.38 + 0.13 * d.checks.length + WEATHER[skyOf(s, c)].odds - (d.heavy ? 0.12 : 0))); };
export const CHECK_MIN = 6;
const spatial: Sector = {
  init: (s) => ({ checks: [], busy: null, heavy: false, builtAt: s.t, flights: 0, lost: 0 }),
  flow: () => 0.15,
  tick: (s, _, c) => { const d = data<Spatial>(c); if (d.busy && s.t >= d.busy.until) { d.checks.push(d.busy.i); d.busy = null; } },
  act: (s, p, c, what, a) => {
    const d = data<Spatial>(c);
    if (s.t < d.builtAt) return no('La prochaine fusée n’est pas encore montée.');
    if (what === 'check') { if (!int(a, 4) || d.checks.includes(a)) return no('Déjà vérifié.'); if (d.busy) return no('Une vérification est en cours.'); d.busy = { i: a, until: s.t + CHECK_MIN * MIN }; return yes(`Vérification : ${CHECKS[a].toLowerCase()}.`, 'info'); }
    if (what === 'payload') { d.heavy = !d.heavy; return yes(d.heavy ? 'Gros satellite embarqué.' : 'Petit satellite embarqué.', 'info'); }
    if (what === 'launch') {
      const ok = chance(s, launchOdds(s, c)); const heavy = d.heavy;
      Object.assign(d, { checks: [], busy: null, builtAt: s.t + (ok ? 8 : 16) * MIN });
      if (ok) { d.flights++; const got = earn(s, p, c, 32 * MIN * (heavy ? 2.75 : 1.9)); success(p); note(c, `Lancement réussi, ${eur(got)}`, true); return yes(`En orbite ! +${eur(got)}.`); }
      d.lost++; note(c, 'La fusée a explosé', false);
      return yes('La fusée a explosé au décollage.', 'bad');
    }
    return no('Impossible.');
  },
  todo: (s, c) => { const d = data<Spatial>(c); return s.t < d.builtAt || d.busy ? null : d.checks.length >= 4 ? 'Fusée prête' : 'Une vérification à lancer'; },
};

// ---------- Télévision : composer la grille ----------
export interface Media { grid: { show: number; since: number }[] }
export const SLOTS = ['Matin', 'Soirée', 'Nuit'] as const;
export const SHOWS = ['Infos', 'Sport', 'Film', 'Jeu', 'Série'] as const;
/** Audience d'un programme sur une case, de 5 à 45 environ. Un programme trop longtemps à l'antenne lasse. */
export function audience(s: GameState, c: Company, i: number, show: number, since: number): number {
  const taste = 12 + 30 * wave(s, `${c.id}/tv/${i}/${show}`, 85 + show * 13 + i * 9);
  return Math.max(3, Math.round(taste - Math.min(16, Math.max(0, (s.t - since) / MIN - 35) * 0.25)));
}
export const rival = (s: GameState, c: Company, i: number) => { const show = slot(s, `${c.id}/rival/${i}`, 50, 5); return { show, score: 16 + slot(s, `${c.id}/rivalforce/${i}`, 50, 14) }; };
/** Sondage : les deux programmes les plus demandés en ce moment, sans dire lequel est premier. */
export const poll = (s: GameState, c: Company, i: number) => SHOWS.map((_, k) => ({ k, v: audience(s, c, i, k, s.t) })).sort((a, b) => b.v - a.v).slice(0, 2).map((x) => x.k).sort((a, b) => a - b);
const media: Sector = {
  init: (s) => ({ grid: [{ show: 0, since: s.t }, { show: 2, since: s.t }, { show: 4, since: s.t }] }),
  flow: (s, c) => 0.1 + data<Media>(c).grid.reduce((n, g, i) => { const a = audience(s, c, i, g.show, g.since); return n + (a / 42) * (a > rival(s, c, i).score ? 0.52 : 0.24); }, 0),
  act: (s, _, c, what, a, b) => {
    const g = data<Media>(c).grid[a];
    if (what !== 'show' || !g || !int(b, 5)) return no('Programme inconnu.');
    if (g.show === b) return no('Déjà à l’antenne.');
    if (s.t - g.since < 3 * MIN) return no('Laisse-lui au moins trois minutes d’antenne.');
    Object.assign(g, { show: b, since: s.t });
    const mine = audience(s, c, a, b, s.t);
    return yes(`${SHOWS[b]} : ${mine} % d’audience.`, mine > rival(s, c, a).score ? 'good' : 'info');
  },
  todo: (s, c) => { const n = data<Media>(c).grid.filter((g, i) => audience(s, c, i, g.show, g.since) <= rival(s, c, i).score).length; return n >= 2 ? `Battu sur ${n} cases` : null; },
};

export const SECTORS: Record<SectorId, Sector> = { menage, livraison, immo, jeux, mode, transport, energie, pharma, spatial, media };
export const firmTodo = (s: GameState, c: Company) => SECTORS[c.sector].todo(s, c);
/** Conjoncture et potentiel, pour l'affichage. */
export const climate = (s: GameState, c: Company) => ({ now: sectorTrend(s, c.sector), potential: potential(s, c) });
