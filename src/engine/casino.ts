import { recordMove } from './actions';
import { rand } from './rng';
import type { CasinoPlay, GameState, Hand, Outcome, Player, RouletteBet } from './types';

const no = (message: string): Outcome => ({ ok: false, message });
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;

/** Machine à sous : poids de chaque symbole et gain pour trois identiques. Deux cerises rendent 1,5 fois la mise. Retour moyen : 92,7 %. */
export const REELS = [
  { id: 'cerise', name: 'Cerise', weight: 6, pays: 6 }, { id: 'citron', name: 'Citron', weight: 5, pays: 10 },
  { id: 'cloche', name: 'Cloche', weight: 4, pays: 18 }, { id: 'barre', name: 'Barre', weight: 3, pays: 40 },
  { id: 'prune', name: 'Mirabelle', weight: 2, pays: 110 }, { id: 'sept', name: 'Sept', weight: 1, pays: 500 },
] as const;
const TOTAL = REELS.reduce((n, x) => n + x.weight, 0);
export const TWO_CHERRIES = 1.5;
export function slotPays(r: number[]): number {
  if (r[0] === r[1] && r[1] === r[2]) return REELS[r[0]].pays;
  return r.filter((x) => x === 0).length === 2 ? TWO_CHERRIES : 0;
}

export const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
/** Multiplicateur total rendu, mise comprise. Le zéro fait perdre tout sauf le numéro 0. */
export function roulettePays(bet: RouletteBet, n: number): number {
  if (typeof bet === 'number') return bet === n ? 36 : 0;
  if (n === 0) return 0;
  switch (bet) {
    case 'rouge': return RED.includes(n) ? 2 : 0;
    case 'noir': return RED.includes(n) ? 0 : 2;
    case 'pair': return n % 2 ? 0 : 2;
    case 'impair': return n % 2 ? 2 : 0;
    case 'd1': return n <= 12 ? 3 : 0;
    case 'd2': return n > 12 && n <= 24 ? 3 : 0;
    case 'd3': return n > 24 ? 3 : 0;
  }
}
const BETS = ['rouge', 'noir', 'pair', 'impair', 'd1', 'd2', 'd3'];

/** Valeur d'une main : l'as vaut 11 tant que cela ne fait pas sauter. */
export function handValue(cards: number[]): number {
  let sum = cards.reduce((n, c) => n + (c === 1 ? 11 : Math.min(10, c)), 0);
  for (let aces = cards.filter((c) => c === 1).length; sum > 21 && aces > 0; aces--) sum -= 10;
  return sum;
}

/** Mise maximale : tout le solde, en euros ronds. L'argent au coffre reste à l'abri. */
export const maxBet = (p: Player) => Math.max(0, Math.floor(p.cash));

/** Fusée : elle explose à un multiplicateur tiré au départ. S'arrêter à n'importe quel moment rend 96 % en moyenne. */
export const ROCKET_BACK = 0.96;
export const ROCKET_MAX = 200;
/** Mines : multiplicateur après `safe` cases ouvertes, à 97 % des chances réelles. */
export const MINE_CHOICES = [3, 5, 10] as const;
export function minesPays(bombs: number, safe: number): number {
  let odds = 1;
  for (let i = 0; i < safe; i++) odds *= (25 - i) / (25 - bombs - i);
  return safe ? 0.97 * odds : 1;
}
/** Plinko : dix rebonds, onze cases, symétriques. Retour moyen : 97,5 % en doux, 96,7 % en fou. */
export const PLINKO = { doux: [6, 2.5, 1.6, 1.2, 0.9, 0.5, 0.9, 1.2, 1.6, 2.5, 6], fou: [50, 9, 2.8, 1, 0.4, 0.2, 0.4, 1, 2.8, 9, 50] };
/** Course : chance de gagner et cote de chaque pigeon. Retour moyen : environ 95 %. */
export const PIGEONS = [{ name: 'Turbo', odds: 0.38, pays: 2.5 }, { name: 'Miette', odds: 0.26, pays: 3.6 }, { name: 'Gégé', odds: 0.18, pays: 5.3 }, { name: 'Plume', odds: 0.12, pays: 8 }, { name: 'Boiteux', odds: 0.06, pays: 16 }];

function settle(s: GameState, p: Player, bet: number, back: number, label: string): void {
  p.cash += back;
  p.stats.casinoNet += back - bet;
  if (Math.abs(back - bet) >= 1) recordMove(s, p, label, back - bet);
}

function finishHand(s: GameState, p: Player, h: Hand): Outcome {
  const mine = handValue(h.player);
  const natural = mine === 21 && h.player.length === 2;
  if (mine <= 21 && !natural) while (handValue(h.dealer) < 17) h.dealer.push(card(s));
  const bank = handValue(h.dealer);
  const bankNatural = bank === 21 && h.dealer.length === 2;
  let rate = 0;
  if (mine > 21) h.result = 'saute';
  else if (natural && !bankNatural) { rate = 2.5; h.result = 'blackjack'; }
  else if (bankNatural && !natural) h.result = 'perdu';
  else if (bank > 21 || mine > bank) { rate = 2; h.result = 'gagne'; }
  else if (mine === bank) { rate = 1; h.result = 'egalite'; }
  else h.result = 'perdu';
  settle(s, p, h.bet, h.bet * rate, 'Blackjack');
  return { ok: true, tone: rate > 1 ? 'good' : rate === 1 ? 'info' : 'bad', message: '', gain: h.bet * (rate - 1) };
}
const card = (s: GameState) => 1 + Math.floor(rand(s.rng, 'actions') * 13);

function takeMines(s: GameState, p: Player): Outcome {
  const m = s.casino.mines!;
  m.done = 'pris';
  const back = m.bet * minesPays(m.bombs.length, m.open.length);
  settle(s, p, m.bet, back, 'Mines');
  return { ok: true, tone: 'good', message: '', gain: back - m.bet };
}

/** Tous les tirages sont faits par le moteur, avec les probabilités affichées au joueur. */
export function casinoAction(s: GameState, p: Player, a: CasinoPlay): Outcome {
  const hand = s.casino.hand;
  const playing = hand && !hand.result;
  if ('bet' in a) {
    if (a.game === 'deal' && playing) return no('Finis d’abord cette main.');
    if (a.game === 'rocket' && s.casino.rocket) return no('Une fusée est déjà en vol.');
    if (a.game === 'mines' && (s.casino.mines && !s.casino.mines.done || !MINE_CHOICES.some((n) => n === a.bombs))) return no('Finis d’abord cette grille.');
    if (a.game === 'race' && !PIGEONS[a.on]) return no('Pigeon inconnu.');
    if (!Number.isFinite(a.bet) || a.bet < 1 || a.bet > maxBet(p) + 1e-6 || a.bet > p.cash) return no(`Mise entre 1 € et ${eur(maxBet(p))}.`);
    if (a.game === 'roulette' && !(typeof a.on === 'number' ? Number.isInteger(a.on) && a.on >= 0 && a.on <= 36 : BETS.includes(a.on))) return no('Pari inconnu.');
    p.cash -= a.bet;
    p.stats.casinoPlays++;
  }
  switch (a.game) {
    case 'slots': {
      const reels = [0, 1, 2].map(() => {
        let r = rand(s.rng, 'actions') * TOTAL;
        return REELS.findIndex((x) => (r -= x.weight) < 0);
      });
      const back = a.bet * slotPays(reels);
      s.casino.reels = reels;
      settle(s, p, a.bet, back, 'Machine à sous');
      return { ok: true, tone: back > a.bet ? 'good' : 'bad', message: back ? `${eur(back)} gagnés.` : 'Perdu.', gain: back - a.bet };
    }
    case 'roulette': {
      const n = Math.floor(rand(s.rng, 'actions') * 37);
      const back = a.bet * roulettePays(a.on, n);
      s.casino.numbers = [...s.casino.numbers, n].slice(-10);
      settle(s, p, a.bet, back, 'Roulette');
      return { ok: true, tone: back ? 'good' : 'bad', message: back ? `${eur(back)} gagnés.` : 'Perdu.', gain: back - a.bet };
    }
    case 'rocket':
      s.casino.rocket = { bet: a.bet, crash: Math.max(1, Math.min(ROCKET_MAX, ROCKET_BACK / (1 - rand(s.rng, 'actions')))) };
      return { ok: true, tone: 'info', message: '' };
    case 'cashout': {
      const r = s.casino.rocket;
      if (!r) return no('Aucune fusée en vol.');
      const at = Math.floor(a.at * 100) / 100;
      s.casino.rocket = null;
      const won = at >= 1 && at <= r.crash;
      settle(s, p, r.bet, won ? r.bet * at : 0, 'Fusée');
      return { ok: true, tone: won ? 'good' : 'bad', message: '', gain: won ? r.bet * (at - 1) : -r.bet };
    }
    case 'crash': {
      const r = s.casino.rocket;
      if (!r) return no('Aucune fusée en vol.');
      s.casino.rocket = null;
      settle(s, p, r.bet, 0, 'Fusée');
      return { ok: true, tone: 'bad', message: '', gain: -r.bet };
    }
    case 'mines': {
      const cells = Array.from({ length: 25 }, (_, i) => i);
      const bombs = Array.from({ length: a.bombs }, () => cells.splice(Math.floor(rand(s.rng, 'actions') * cells.length), 1)[0]);
      s.casino.mines = { bet: a.bet, bombs, open: [], done: null };
      return { ok: true, tone: 'info', message: '' };
    }
    case 'dig': {
      const m = s.casino.mines;
      if (!m || m.done || !Number.isInteger(a.cell) || a.cell < 0 || a.cell > 24 || m.open.includes(a.cell)) return no('Case impossible.');
      if (m.bombs.includes(a.cell)) {
        m.open.push(a.cell);
        m.done = 'saute';
        settle(s, p, m.bet, 0, 'Mines');
        return { ok: true, tone: 'bad', message: '', gain: -m.bet };
      }
      m.open.push(a.cell);
      // Toutes les cases sûres sont ouvertes : les gains tombent tout seuls.
      return m.open.length === 25 - m.bombs.length ? takeMines(s, p) : { ok: true, tone: 'info', message: '' };
    }
    case 'take':
      return s.casino.mines && !s.casino.mines.done && s.casino.mines.open.length ? takeMines(s, p) : no('Ouvre au moins une case.');
    case 'plinko': {
      s.casino.path = Array.from({ length: 10 }, () => (rand(s.rng, 'actions') < 0.5 ? 0 : 1));
      const back = a.bet * PLINKO[a.wild ? 'fou' : 'doux'][s.casino.path.reduce((n, x) => n + x, 0)];
      settle(s, p, a.bet, back, 'Plinko');
      return { ok: true, tone: back > a.bet ? 'good' : 'bad', message: '', gain: back - a.bet };
    }
    case 'race': {
      let r = rand(s.rng, 'actions');
      const first = PIGEONS.findIndex((x) => (r -= x.odds) < 0);
      s.casino.winner = first < 0 ? 0 : first;
      const back = s.casino.winner === a.on ? a.bet * PIGEONS[a.on].pays : 0;
      settle(s, p, a.bet, back, 'Course de pigeons');
      return { ok: true, tone: back ? 'good' : 'bad', message: '', gain: back - a.bet };
    }
    case 'deal': {
      const h: Hand = { bet: a.bet, player: [card(s), card(s)], dealer: [card(s)], result: null };
      s.casino.hand = h;
      if (handValue(h.player) === 21) { h.dealer.push(card(s)); return finishHand(s, p, h); }
      return { ok: true, tone: 'info', message: '' };
    }
    case 'hit':
      if (!playing) return no('Aucune main en cours.');
      hand.player.push(card(s));
      return handValue(hand.player) >= 21 ? finishHand(s, p, hand) : { ok: true, tone: 'info', message: '' };
    case 'stand':
      return playing ? finishHand(s, p, hand) : no('Aucune main en cours.');
    case 'double':
      if (!playing || hand.player.length !== 2) return no('Doubler se fait sur les deux premières cartes.');
      if (p.cash < hand.bet) return no('Pas assez d’argent sur le compte.');
      p.cash -= hand.bet;
      hand.bet *= 2;
      hand.player.push(card(s));
      return finishHand(s, p, hand);
  }
}
