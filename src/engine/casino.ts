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

/** Mise maximale : un dixième du solde, pour qu'une soirée au casino ne décide pas de la partie. */
export const maxBet = (p: Player) => Math.max(5, Math.floor(Math.min(p.cash, Math.max(20, p.cash * 0.1))));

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

/** Tous les tirages sont faits par le moteur, avec les probabilités affichées au joueur. */
export function casinoAction(s: GameState, p: Player, a: CasinoPlay): Outcome {
  const hand = s.casino.hand;
  const playing = hand && !hand.result;
  if (a.game === 'slots' || a.game === 'roulette' || a.game === 'deal') {
    if (a.game === 'deal' && playing) return no('Finis d’abord cette main.');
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
