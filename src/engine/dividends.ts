import { rules } from '../config/balance';
import { listingPrice } from './companies';
import type { Company, GameState, Player } from './types';

/** Avantages gagnés en rachetant la banque, du premier palier au dernier. */
export const BANK_PERKS = [
  { at: 10, text: 'Ta suspicion monte 25 % moins vite' },
  { at: 25, text: 'Les contrôles te prennent deux fois moins' },
  { at: 50, text: 'Tes impôts sont divisés par deux' },
  { at: 75, text: 'Ton compte ne peut plus être gelé' },
] as const;
type PerkStep = (typeof BANK_PERKS)[number]['at'];
/** Les parts de la banque sont au joueur : les bots n'ont jamais ces avantages. */
export const hasBankPerk = (s: GameState, p: Player, at: PerkStep) => !p.bot && s.bank.percent >= at;

/** Part de la valeur versée chaque jour de jeu par une crypto ou une action. */
export const yieldOf = (s: GameState, id: string) => rules(s).cryptos.find((c) => c.id === id)?.dividend ?? 0;
/** Ce que verse par jour ce que le joueur possède de ce titre. */
export const assetDividend = (s: GameState, p: Player, id: string) =>
  p.bot ? 0 : (p.crypto[id]?.qty ?? 0) * (s.cryptos.find((c) => c.id === id)?.price ?? 0) * yieldOf(s, id);
export const marketDividends = (s: GameState, p: Player) => (p.bot ? 0 : Object.keys(p.crypto).reduce((n, id) => n + assetDividend(s, p, id), 0));

export const bankDividend = (s: GameState, p: Player, spent = s.bank.spent) => (p.bot ? 0 : spent * rules(s).bank.dividend);

/** Une société en bourse verse un dividende sur les parts que son fondateur a gardées. */
export function firmDividend(s: GameState, c: Company): number {
  const { share, dividend } = rules(s).companies.listing;
  return (listingPrice(s, c) / share) * (1 - share) * dividend;
}
/** Tous les dividendes du joueur, par jour. */
export const dividends = (s: GameState, p: Player) => (p.bot ? 0
  : marketDividends(s, p) + bankDividend(s, p) + p.companies.reduce((n, c) => n + (c.listed ? firmDividend(s, c) : 0), 0));
