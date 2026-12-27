import { rules } from '../config/balance';
import { rand } from './rng';
import { PROPERTIES, SHARES, type PropertySpec } from './estateContent';
import type { Action, GameState, Outcome, Player } from './types';

const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const specOf = (id: string) => PROPERTIES.find((x) => x.id === id);
const share = (x: PropertySpec, id: string) => { const i = x.upgrades.findIndex(([u]) => u === id); return i < 0 ? 0 : SHARES[x.upgrades.length][i]; };

export const propertyUpgradePrice = (x: PropertySpec, id: string, off = 0) => Math.round(x.price * share(x, id) * (1 - off));
export const workKey = (id: string, upgrade: string) => `${id}/${upgrade}`;
/** Revenu par jour gagné avec cette amélioration. */
export const propertyUpgradeIncome = (s: GameState, x: PropertySpec, id: string) => x.income * share(x, id) * rules(s).homes.factor;
/** Revenu par jour d'un bien avec les améliorations données. */
export const propertyIncome = (s: GameState, x: PropertySpec, upgrades: string[] = []) => x.income * rules(s).homes.factor * (1 + upgrades.reduce((n, id) => n + share(x, id), 0));
/** Les quatre biens de la même famille. */
export const familyOf = (id: string) => { const i = PROPERTIES.findIndex((x) => x.id === id); return Math.floor(i / 4); };
export const familyOwned = (p: Player, family: number) => PROPERTIES.slice(family * 4, family * 4 + 4).filter((x) => p.estate[x.id]).length;
/** Revenu réel d'un bien possédé, bonus de famille compris. */
export const ownedIncome = (s: GameState, p: Player, x: PropertySpec) => (p.estate[x.id] ? propertyIncome(s, x, p.estate[x.id]) * (familyOwned(p, familyOf(x.id)) === 4 ? 1 + rules(s).homes.family : 1) : 0);
/** Prime à ramasser sur un bien, et son maximum. Elle s'ajoute au revenu normal, qui tombe toujours tout seul. */
export function bonusOf(s: GameState, p: Player, x: PropertySpec): { now: number; max: number } {
  const B = rules(s).homes;
  const perTick = (ownedIncome(s, p, x) / rules(s).time.dayTicks) * B.bonus;
  return { now: perTick * Math.min(B.bonusTicks, Math.max(0, s.t - (p.collected[x.id] ?? s.t))), max: perTick * B.bonusTicks };
}
/** Offre pour une demande : sûre, ou plus grosse mais une fois sur deux. */
export const requestPay = (s: GameState, p: Player, x: PropertySpec, bold: boolean) => (ownedIncome(s, p, x) / rules(s).time.dayTicks) * rules(s).homes[bold ? 'boldTicks' : 'safeTicks'];
export const estateIncome = (s: GameState, p: Player) => PROPERTIES.reduce((n, x) => (p.estate[x.id] ? n + ownedIncome(s, p, x) : n), 0);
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
    p.collected[x.id] = s.t;
    p.xp += 15;
    return { ok: true, tone: 'good', message: `${x.name} à toi : +${eur(propertyIncome(s, x))} par jour.` };
  }
  const id = a.upgrade;
  const up = x.upgrades.find(([u]) => u === id);
  if (!up) return no('Amélioration inconnue.');
  if (!owned) return no('Achète d’abord ce bien.');
  if (p.estate[x.id].includes(id)) return no('Déjà installé.');
  const price = propertyUpgradePrice(x, id, p.handwork[workKey(x.id, id)] ?? 0);
  if (p.cash + 1e-6 < price) return no(`Il te manque ${eur(price - p.cash)}.`);
  p.cash = Math.max(0, p.cash - price);
  p.estate[x.id].push(id);
  p.xp += 8;
  return { ok: true, tone: 'good', message: `${up[1]} : +${eur(propertyUpgradeIncome(s, x, id))} par jour.` };
}

/** Ce que l'on fait soi-même dans l'immobilier. Rien n'est obligatoire : tout est en plus. */
export function estatePlay(s: GameState, p: Player, a: Extract<Action, { type: 'collect' | 'handwork' | 'request' }>): Outcome {
  const B = rules(s).homes;
  const gain = (euros: number) => { p.cash += euros; p.stats.income += euros; };
  if (a.type === 'request') {
    const { request } = s;
    const x = request && specOf(request.id);
    if (!x || !p.estate[x.id]) return { ok: false, message: 'Cette demande n’est plus là.' };
    s.request = null;
    if (a.choice === 'refuse') return { ok: true, tone: 'info', message: 'Demande refusée.' };
    const euros = requestPay(s, p, x, a.choice === 'bold');
    if (a.choice === 'bold' && rand(s.rng, 'actions') >= B.boldOdds) return { ok: true, tone: 'bad', message: 'Trop gourmand, ils sont partis ailleurs.' };
    gain(euros);
    p.xp += 6;
    return { ok: true, tone: 'good', message: `Marché conclu : +${eur(euros)}.` };
  }
  const x = specOf(a.id);
  if (!x || !Object.hasOwn(p.estate, x.id)) return { ok: false, message: 'Ce bien n’est pas à toi.' };
  if (a.type === 'collect') {
    const { now } = bonusOf(s, p, x);
    if (now < 0.01) return { ok: false, message: 'Rien à ramasser pour l’instant.' };
    gain(now);
    p.collected[x.id] = s.t;
    return { ok: true, tone: 'good', gain: now, message: `+${eur(now)}` };
  }
  const key = workKey(x.id, a.upgrade);
  if (!x.upgrades.some(([u]) => u === a.upgrade) || p.estate[x.id].includes(a.upgrade)) return { ok: false, message: 'Rien à faire ici.' };
  if (p.handwork[key] !== undefined) return { ok: false, message: 'Tu as déjà mis la main à la pâte ici.' };
  const score = Number.isFinite(a.score) ? a.score : 0;
  const off = score >= 70 ? B.handwork : score >= 40 ? B.handwork / 2 : 0;
  p.handwork[key] = off;
  return { ok: true, tone: off ? 'good' : 'bad', message: off ? `Travaux avancés : −${Math.round(off * 100)} % sur le prix.` : 'Raté, le prix ne change pas.' };
}

/** De temps en temps, quelqu'un demande un des biens. Sans réponse, la demande s'en va et une autre viendra. */
export function estateTick(s: GameState): void {
  const p = s.players[0];
  const B = rules(s).homes;
  if (s.request && (s.t >= s.request.until || !p.estate[s.request.id])) s.request = null;
  if (s.request || s.t < s.nextRequestAt) return;
  const mine = Object.keys(p.estate);
  if (!mine.length) return;
  s.nextRequestAt = s.t + Math.round(B.requestMin + rand(s.rng, 'actions') * (B.requestMax - B.requestMin));
  s.request = { id: mine[Math.floor(rand(s.rng, 'actions') * mine.length)], until: s.t + B.requestStay };
}
