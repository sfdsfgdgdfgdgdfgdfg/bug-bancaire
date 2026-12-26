import { rules } from '../config/balance';
import { dailyIncome } from './selectors';
import type { Action, AdPlace, GameState, Outcome, Player } from './types';

type AdAction = Extract<Action, { type: 'ad' }>;
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;

/** Pubs encore possibles aujourd'hui (jour réel glissant). */
export const adsLeft = (s: GameState) => rules(s).ads.perDay - s.ads.seen.filter((t) => t > s.t - rules(s).ads.window).length;

/** Un bonus n'est proposé que s'il sert vraiment à quelque chose maintenant. */
export function adReady(s: GameState, place: AdPlace, company?: number): boolean {
  const A = rules(s).ads;
  const p = s.players[0];
  if (!A.on || s.finished || adsLeft(s) <= 0 || s.t < (s.ads.last[place] ?? -1e9) + A.wait[place]) return false;
  switch (place) {
    case 'revenus': return p.sites.length > 0;
    case 'chantiers': return p.works.some((w) => w.endsAt - s.t > 12);
    case 'societe': return p.companies.some((c) => c.id === company && c.growth && c.growth.endsAt - s.t > 30);
    case 'direct': { const c = s.coins.find((x) => x.id === 0); return !!c && s.t < c.lastLive + rules(s).coin.talk.liveCooldown; }
    case 'boulots': return s.today.jobs >= rules(s).life.fullJobs;
    case 'impots': return !!s.tax.bill;
    case 'absence': return true;
  }
}

/** Récompense d'une pub regardée jusqu'au bout. */
export function adAction(s: GameState, p: Player, a: AdAction): Outcome {
  const A = rules(s).ads;
  if (!adReady(s, a.place, a.company)) return { ok: false, message: 'Ce bonus n’est plus disponible.' };
  const yes = (message: string): Outcome => { s.ads.seen = [...s.ads.seen.filter((t) => t > s.t - A.window), s.t]; s.ads.last[a.place] = s.t; return { ok: true, tone: 'good', message }; };
  switch (a.place) {
    case 'revenus':
      p.boosts.push({ factor: A.boost, until: s.t + A.boostTicks });
      return yes('Boutiques boostées.');
    case 'chantiers':
      for (const w of p.works) w.endsAt = Math.max(s.t + 1, w.endsAt - A.buildTicks);
      return yes('Tes chantiers avancent de 30 min.');
    case 'societe': {
      const growth = p.companies.find((c) => c.id === a.company)!.growth!;
      growth.endsAt = Math.max(s.t + 1, growth.endsAt - A.growTicks);
      return yes('Le développement avance d’une heure.');
    }
    case 'direct': {
      const c = s.coins.find((x) => x.id === p.id)!;
      c.lastLive = -1e6;
      c.fatigue = Math.max(0, c.fatigue - 25);
      return yes('Tu peux refaire un direct.');
    }
    case 'boulots':
      s.today.jobs = Math.max(0, s.today.jobs - A.jobs);
      return yes(`${A.jobs} boulots de plus payés plein tarif.`);
    case 'impots': {
      const bill = s.tax.bill!;
      const off = Math.round(bill.amount * A.taxOff);
      bill.amount -= off;
      return yes(`Impôts réduits de ${eur(off)}.`);
    }
    case 'absence': {
      // `gained` vient de l'écran de retour : on le borne à ce que deux vrais jours peuvent rapporter.
      const top = (Math.max(0, dailyIncome(s, p)) * 2 * A.window) / rules(s).time.dayTicks;
      const euros = Math.min(Math.max(0, Number(a.gained) || 0), top) * A.absence;
      p.cash += euros;
      return yes(`+${eur(euros)} sur ton compte.`);
    }
  }
}
