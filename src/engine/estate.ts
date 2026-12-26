import { rules } from '../config/balance';
import { PROPERTIES, SHARES, type PropertySpec } from './estateContent';
import type { Action, GameState, Outcome, Player } from './types';

const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const specOf = (id: string) => PROPERTIES.find((x) => x.id === id);
const share = (x: PropertySpec, id: string) => { const i = x.upgrades.findIndex(([u]) => u === id); return i < 0 ? 0 : SHARES[x.upgrades.length][i]; };

export const propertyUpgradePrice = (x: PropertySpec, id: string) => Math.round(x.price * share(x, id));
/** Revenu par jour gagné avec cette amélioration. */
export const propertyUpgradeIncome = (s: GameState, x: PropertySpec, id: string) => x.income * share(x, id) * rules(s).homes.factor;
/** Revenu par jour d'un bien avec les améliorations données. */
export const propertyIncome = (s: GameState, x: PropertySpec, upgrades: string[] = []) => x.income * rules(s).homes.factor * (1 + upgrades.reduce((n, id) => n + share(x, id), 0));
export const estateIncome = (s: GameState, p: Player) => PROPERTIES.reduce((n, x) => (p.estate[x.id] ? n + propertyIncome(s, x, p.estate[x.id]) : n), 0);
/** Argent mis dans les biens : il compte pour moitié dans le patrimoine, comme les boutiques. */
export const estateSpent = (p: Player) => PROPERTIES.reduce((n, x) => (p.estate[x.id] ? n + x.price + p.estate[x.id].reduce((m, id) => m + propertyUpgradePrice(x, id), 0) : n), 0);
export const estateCount = (p: Player) => Object.keys(p.estate).length;
/** Le bien suivant : le moins cher que l'on n'a pas encore. */
export const nextProperty = (p: Player) => PROPERTIES.find((x) => !p.estate[x.id]) ?? null;

/** Achat d'un bien ou d'une amélioration : une seule fois chacun, et c'est définitif. */
export function propertyAction(s: GameState, p: Player, a: Extract<Action, { type: 'property' }>): Outcome {
  const no = (message: string): Outcome => ({ ok: false, message });
  if (!rules(s).homes.on || !s.open.includes('biens')) return no('L’immobilier n’est pas encore ouvert.');
  const x = specOf(a.id);
  if (!x) return no('Bien inconnu.');
  const owned = Object.hasOwn(p.estate, x.id);
  if (a.upgrade === undefined) {
    if (owned) return no('Ce bien est déjà à toi.');
    if (p.cash + 1e-6 < x.price) return no(`Il te manque ${eur(x.price - p.cash)}.`);
    p.cash = Math.max(0, p.cash - x.price);
    p.estate[x.id] = [];
    p.xp += 15;
    return { ok: true, tone: 'good', message: `${x.name} à toi : +${eur(propertyIncome(s, x))} par jour.` };
  }
  const id = a.upgrade;
  const up = x.upgrades.find(([u]) => u === id);
  if (!up) return no('Amélioration inconnue.');
  if (!owned) return no('Achète d’abord ce bien.');
  if (p.estate[x.id].includes(id)) return no('Déjà installé.');
  const price = propertyUpgradePrice(x, id);
  if (p.cash + 1e-6 < price) return no(`Il te manque ${eur(price - p.cash)}.`);
  p.cash = Math.max(0, p.cash - price);
  p.estate[x.id].push(id);
  p.xp += 8;
  return { ok: true, tone: 'good', message: `${up[1]} : +${eur(propertyUpgradeIncome(s, x, id))} par jour.` };
}
