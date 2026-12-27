import { rules } from '../config/balance';
import { addSuspicion, changeReputation } from './actions';
import { hasBankPerk } from './dividends';
import { rand } from './rng';
import { pushFeed } from './state';
import type { Action, GameState, Outcome, Player } from './types';

/** Impôt sur ce qui a été gagné depuis le dernier avis, par tranches : seule la part au-dessus d'un seuil paie son taux. */
export function taxOn(s: GameState, income: number): number {
  const { brackets } = rules(s).tax;
  return Math.round(brackets.reduce((sum, [from, rate], i) => sum + Math.max(0, Math.min(income, brackets[i + 1]?.[0] ?? Infinity) - from) * rate, 0));
}
export const taxable = (p: Player) => Math.max(0, p.stats.income - p.taxed);
/** Impôt en cours, réduit quand la banque appartient à moitié au joueur. */
export const taxDue = (s: GameState, p: Player) => Math.round(taxOn(s, taxable(p)) * (hasBankPerk(s, p, 50) ? 0.5 : 1));
/** Risque d'être pris en fraudant : il monte avec la suspicion. */
export const fraudRisk = (s: GameState, p: Player) => Math.min(0.9, rules(s).tax.risk + p.suspicion / 200);
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;

/** Prélève ce qui est possible sur le compte. Le reste s'ajoute au prochain avis : le coffre n'est jamais touché. */
function levy(s: GameState, p: Player, amount: number): number {
  const paid = Math.min(p.cash, amount);
  p.cash -= paid;
  s.tax.debt = amount - paid > 1 ? Math.round(amount - paid) : 0;
  return paid;
}

/** Un avis par vrai jour. Impayé à l'échéance, il est prélevé avec une majoration. */
export function taxTick(s: GameState): void {
  const T = rules(s).tax;
  const { bill } = s.tax;
  if (bill && s.t >= bill.due) {
    const me = s.players[0];
    const amount = Math.round(bill.amount * (1 + T.late));
    s.tax.bill = null;
    const paid = levy(s, me, amount);
    addSuspicion(s, me, T.lateSuspicion);
    s.tax.last = { paid, text: `Payé en retard, majoration de ${Math.round(T.late * 100)} %` };
    pushFeed(s, null, `Impôts en retard : ${eur(paid)} prélevés${s.tax.debt ? `, ${eur(s.tax.debt)} reportés` : ''}.`, 'bad');
  }
  if (s.t < s.tax.nextAt) return;
  s.tax.nextAt += T.every;
  for (const p of s.players) {
    const amount = taxDue(s, p);
    p.taxed = p.stats.income;
    // Les bots paient tout de suite, le joueur choisit.
    if (p.bot) { p.cash -= Math.min(p.cash, amount); continue; }
    const total = amount + s.tax.debt;
    s.tax.debt = 0;
    if (total < 1) continue;
    s.tax.bill = { amount: total, due: s.t + T.delay };
    pushFeed(s, null, `Avis d’impôts : ${eur(total)} à payer.`, 'info');
  }
}

export function taxAction(s: GameState, p: Player, a: Extract<Action, { type: 'tax' }>): Outcome {
  const T = rules(s).tax;
  const { bill } = s.tax;
  if (!bill) return { ok: false, message: 'Aucun impôt à payer.' };
  if (!a.fraud) {
    if (p.cash + 1e-6 < bill.amount) return { ok: false, message: `Il te faut ${eur(bill.amount)} sur le compte.` };
    p.cash = Math.max(0, p.cash - bill.amount);
    s.tax.bill = null;
    s.tax.last = { paid: bill.amount, text: 'Payé à temps' };
    changeReputation(p, 1);
    return { ok: true, tone: 'good', message: `Impôts payés : ${eur(bill.amount)}.` };
  }
  const declared = Math.round(bill.amount * T.fraudPart);
  if (p.cash + 1e-6 < declared) return { ok: false, message: `Il te faut ${eur(declared)} sur le compte.` };
  p.shadyToday = true;
  const caught = rand(s.rng, 'actions') < fraudRisk(s, p);
  s.tax.bill = null;
  if (!caught) {
    p.cash -= declared;
    addSuspicion(s, p, T.fraudSuspicion);
    s.tax.last = { paid: declared, text: 'Fausse déclaration, passée inaperçue' };
    return { ok: true, tone: 'good', message: `Ça passe : ${eur(declared)} au lieu de ${eur(bill.amount)}.` };
  }
  const paid = levy(s, p, Math.round(bill.amount * T.fine));
  addSuspicion(s, p, T.caughtSuspicion);
  s.tax.last = { paid, text: 'Fraude découverte, amende' };
  return { ok: true, tone: 'bad', message: `Fraude découverte : ${eur(paid)} prélevés.` };
}
