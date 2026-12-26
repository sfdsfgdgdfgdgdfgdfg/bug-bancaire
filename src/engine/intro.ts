import { rules } from '../config/balance';
import { completeWork } from './actions';
import { PROPERTIES } from './estateContent';
import { bankNeeds, bankOpen, bankPrice } from './companies';
import { worth } from './selectors';
import { HUMAN } from './state';
import type { Action, GameState, Outcome, Place, Player } from './types';

/**
 * Le début guidé de la Carrière. Chaque étape avance quand l'action est faite, jamais avec un bouton « Suivant ».
 * Elle vit dans l'état de la partie : on la retrouve en rouvrant le jeu.
 */
export const PLACES: Place[] = ['marche', 'societes', 'biens'];
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const ok = (message = ''): Outcome => ({ ok: true, tone: 'good', message });
const no: Outcome = { ok: false, message: 'Ce n’est pas le moment.' };

/** Premier bug : garanti, jamais un piège, la laverie à moitié prix, et pour le joueur seul. */
function firstBug(s: GameState): void {
  const { length } = rules(s).intro;
  s.bugs = [{
    id: 9000 + s.t, kind: 'prix', trap: false, hint: 'vous', ticket: 1000, startsAt: s.t, endsAt: s.t + length, business: 'laundry', rate: rules(s).intro.rate,
    swapWith: s.players.map(() => 1), exploitedBy: s.players.filter((p) => p.bot).map((p) => p.id),
  }, ...s.bugs.filter((b) => b.startsAt > s.t + length)];
}

/** Fin du début, terminé ou passé : le marché ouvre, et les événements reprennent en douceur. */
function finish(s: GameState): void {
  s.intro = null;
  const soon = s.t + rules(s).intro.calm;
  s.nextEventAt = Math.max(s.nextEventAt, soon);
  s.nextDuelAt = Math.max(s.nextDuelAt, soon);
  s.nextFlashAt = Math.max(s.nextFlashAt, soon);
  openPlace(s, 'marche');
}
function openPlace(s: GameState, what: Place): void {
  if (s.open.includes(what)) return;
  s.open.push(what);
  s.news.push({ kind: 'open', what });
}

export function introAction(s: GameState, p: Player, a: Extract<Action, { type: 'intro' }>): Outcome {
  const { intro } = s;
  if (!intro) return no;
  const R = rules(s).intro;
  if (a.did === 'passer') { finish(s); return ok('Début passé.'); }
  switch (`${intro.step}/${a.did}`) {
    case 'virement/virement':
      intro.step = 'passants';
      return ok();
    case 'passants/passant':
      p.cash += R.tip;
      p.stats.tips++;
      intro.count++;
      if (intro.count >= R.passers) intro.step = 'distributeur';
      return ok();
    case 'distributeur/distributeur': {
      const { price } = rules(s).businesses.find((b) => b.id === 'atm')!;
      if (p.cash < price) return { ok: false, message: `Il te faut ${eur(price)}.` };
      p.cash -= price;
      // L'écran décompte dix secondes. Si on ferme le jeu entre-temps, l'horloge de la partie termine le chantier.
      p.works.push({ id: 'atm', site: null, startsAt: s.t, endsAt: s.t + 2 });
      intro.step = 'chantier';
      return ok();
    }
    case 'chantier/chantier': {
      const work = p.works.find((w) => w.id === 'atm');
      if (work) { completeWork(p, work); p.works = p.works.filter((w) => w !== work); }
      intro.step = 'bug';
      firstBug(s);
      return ok();
    }
    case 'suspicion/jauge':
      intro.step = 'avocat';
      return ok();
    case 'rival/reponse':
      finish(s);
      return ok();
  }
  return no;
}
/** Actions ordinaires du jeu qui valident une étape : profiter du bug, payer l'avocat. */
export function introDone(s: GameState, did: 'bug' | 'avocat'): void {
  if (s.intro?.step !== did) return;
  if (did === 'bug') { s.intro.step = 'suspicion'; for (const b of s.bugs) if (b.exploitedBy.includes(HUMAN)) b.endsAt = s.t; } else s.intro.step = 'rival';
}

/** Pendant le début, le monde attend : ni contrôle ni impôts. Ensuite, sociétés et immobilier ouvrent un par un. */
export function introTick(s: GameState): void {
  const p = s.players[HUMAN];
  if (s.intro) {
    if (s.control) s.control.nextAt++;
    s.tax.nextAt++;
    const { step } = s.intro;
    if (step === 'chantier' && p.sites.some((x) => x.id === 'atm')) { s.intro.step = 'bug'; firstBug(s); } else if (step === 'bug' && !s.bugs.some((b) => s.t < b.endsAt && s.t >= b.startsAt && !b.exploitedBy.includes(HUMAN))) firstBug(s);
    return;
  }
  // Une seule fête à la fois : la suivante attend que la première soit vue.
  if (s.open.length >= PLACES.length || s.news.length) return;
  if (!s.open.includes('societes') && p.sites.length >= rules(s).intro.shops) openPlace(s, 'societes');
  else if (!s.open.includes('biens') && p.sites.length && p.cash >= PROPERTIES[0].price) openPlace(s, 'biens');
}

/** Referme la première nouvelle. L'argent des anciens biens n'est versé qu'ici : aucun contrôle ne peut le prendre avant. */
export function newsAction(s: GameState, p: Player): Outcome {
  const n = s.news.shift();
  if (!n) return no;
  if (n.kind !== 'immo') return ok();
  p.cash += n.euros;
  return ok(`${eur(n.euros)} rendus sur ton compte.`);
}

export interface Goal { title: string; have: number; need: number; money: boolean }
/** Prochain objectif de la Carrière, du plus proche au plus lointain. */
export function nextGoal(s: GameState): Goal | null {
  if (s.total !== null || s.intro) return null;
  const p = s.players[HUMAN];
  if (!s.open.includes('societes')) return { title: `Ouvre ${rules(s).intro.shops} boutiques pour créer ta société`, have: p.sites.length, need: rules(s).intro.shops, money: false };
  if (!s.open.includes('biens')) return { title: 'Garde assez pour ouvrir l’immobilier', have: p.cash, need: PROPERTIES[0].price, money: true };
  const mine = worth(s, p);
  const above = s.players.filter((x) => x.bot).map((x) => ({ name: x.name, w: worth(s, x) })).filter((x) => x.w > mine).sort((a, b) => a.w - b.w)[0];
  if (above) return { title: `Dépasse ${above.name}`, have: mine, need: above.w, money: true };
  if (bankOpen(s, p)) return { title: `Achète ${s.bank.percent + 1} % de la banque`, have: p.cash, need: bankPrice(s), money: true };
  const need = bankNeeds(s);
  return { title: `${need.count > 1 ? `Aie ${need.count} sociétés` : 'Aie une société'} de niveau ${need.level} : la banque acceptera de vendre`, have: p.companies.filter((c) => c.level >= need.level).length, need: need.count, money: false };
}
