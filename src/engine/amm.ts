import { BALANCES } from '../config/balance';

/** Identique dans tous les modes. */
const COIN = BALANCES.rapide.coin;

/** Produit constant x*y=k, avec une réserve de départ virtuelle : elle fixe le prix mais n'est jamais payable. */
export interface Pool { euros: number; tokens: number }

export const newPool = (): Pool => ({ euros: COIN.virtualEuros, tokens: COIN.virtualTokens });
export const poolPrice = (p: Pool) => p.euros / p.tokens;
/** Euros réellement versés par les acheteurs et encore dans la réserve. */
export const realEuros = (p: Pool) => Math.max(0, p.euros - COIN.virtualEuros);
export const quoteBuy = (p: Pool, euros: number) => (p.tokens * euros) / (p.euros + euros);
export const quoteSell = (p: Pool, qty: number) => Math.min((p.euros * qty) / (p.tokens + qty), realEuros(p));
