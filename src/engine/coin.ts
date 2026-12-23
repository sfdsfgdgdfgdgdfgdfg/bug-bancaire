import { rules } from '../config/balance';
import { recordMove } from './actions';
import { quoteBuy, quoteSell } from './amm';
import { QUESTIONS } from './coinTalk';
import { gainAudience } from './crowd';
import { between, pick, rand } from './rng';
import { coinOf } from './selectors';
import { pushFeed } from './state';
import type { Action, Coin, GameState, Outcome, Player } from './types';

type CoinAction = Extract<Action, { type: 'live' | 'answer' | 'burn' | 'closeCoin' }>;
const no = (message: string): Outcome => ({ ok: false, message });
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const clamp = (n: number) => Math.min(100, Math.max(0, n));

/** Prix du prochain lancement, plus élevé après chaque coin supprimé. */
export function launchPrice(s: GameState, p: Player): number {
  const C = rules(s).coin;
  return Math.min(C.launchMax, Math.round((C.launchCost * C.relaunchGrowth ** (p.stats.coinsClosed ?? 0)) / 10) * 10);
}

/** Force d'un post selon le thème : doublée s'il répond à l'envie du moment, réduite si on se répète. */
export function postPower(c: Coin, theme: number | undefined): number {
  if (theme === undefined) return 1;
  return (theme === c.wish ? 2.2 : 0.8) * (theme === c.lastTheme ? 0.4 : 1);
}

export function coinAction(s: GameState, p: Player, a: CoinAction): Outcome {
  const c = coinOf(s, p.id);
  if (!c) return no('Lance d’abord ton coin.');
  const T = rules(s).coin.talk;
  switch (a.type) {
    case 'live': {
      if (s.t < c.lastLive + T.liveCooldown) return no('Ta voix a besoin d’une pause.');
      const score = Number.isFinite(a.score) ? clamp(a.score) : 0;
      c.lastLive = s.t;
      if (score < 30) { c.hype = clamp(c.hype - 6); return { ok: true, tone: 'bad', message: 'Direct raté, la hype baisse.' }; }
      c.hype = clamp(c.hype + score / 4);
      const bought = gainAudience(s, c, T.livePeople * (score / 60));
      return { ok: true, tone: 'good', message: `Hype +${Math.round(score / 4)}, ${eur(bought)} d’achats pendant le direct.` };
    }
    case 'answer': {
      const q = QUESTIONS.find((x) => x.id === c.question);
      const answer = q?.answers[a.choice];
      if (!answer) return no('Plus de question en attente.');
      const e = answer[1];
      c.question = null;
      c.nextQuestionAt = s.t + Math.round(between(s.rng, 'chat', T.questionMin, T.questionMax));
      c.hype = clamp(c.hype + (e.hype ?? 0));
      p.reputation = clamp(p.reputation + (e.reputation ?? 0));
      const bought = e.people ? gainAudience(s, c, e.people) : 0;
      const parts = [e.hype && `hype ${e.hype > 0 ? '+' : '−'}${Math.abs(e.hype)}`, e.reputation && `réputation ${e.reputation > 0 ? '+' : '−'}${Math.abs(e.reputation)}`, bought >= 1 && `${eur(bought)} d’achats`].filter(Boolean);
      return { ok: true, tone: (e.hype ?? 0) + (e.reputation ?? 0) < 0 ? 'bad' : 'good', message: `${e.text}${parts.length ? ` ${parts.join(', ')[0].toUpperCase()}${parts.join(', ').slice(1)}.` : ''}` };
    }
    case 'closeCoin': {
      // Les jetons ne valent plus rien, pour le créateur comme pour ceux qui y ont cru.
      const hurt = c.crowd.euros > 20 || s.players.some((x) => x.id !== p.id && x.tokens[c.id]);
      const value = p.tokens[c.id] ? quoteSell(c, p.tokens[c.id].qty) : 0;
      for (const x of s.players) delete x.tokens[c.id];
      s.coins = s.coins.filter((x) => x !== c);
      p.stats.coinsClosed = (p.stats.coinsClosed ?? 0) + 1;
      if (hurt) p.reputation = clamp(p.reputation + rules(s).coin.closeReputation);
      recordMove(s, p, `Suppression de ${c.name}`, -value);
      pushFeed(s, null, `${p.name} supprime ${c.emoji} ${c.name}.`, 'bad');
      return { ok: true, tone: 'info', message: `${c.name} n’existe plus.${hurt ? ` Réputation −${-rules(s).coin.closeReputation}.` : ''}` };
    }
    case 'burn': {
      if (!Number.isFinite(a.euros) || a.euros < 1) return no('Montant invalide.');
      if (a.euros > p.cash + 1e-6) return no('Pas assez d’argent sur le compte.');
      const euros = Math.min(a.euros, p.cash);
      const before = c.euros / c.tokens;
      const qty = quoteBuy(c, euros);
      p.cash -= euros;
      c.euros += euros;
      c.tokens -= qty;
      c.burned += qty;
      c.hype = clamp(c.hype + (22 * euros) / (euros + 250));
      return { ok: true, tone: 'good', message: `Jetons détruits, le prix monte de ${Math.round(((c.euros / c.tokens) / before - 1) * 100)} %.` };
    }
  }
}

/** Fait vivre le salon du coin du joueur : envies qui changent et questions qui arrivent. */
export function coinTick(s: GameState): void {
  const c = coinOf(s, 0);
  if (!c || s.players[0].bot) return;
  const T = rules(s).coin.talk;
  if (s.t >= c.wishUntil) {
    c.wish = (c.wish + 1 + Math.floor(rand(s.rng, 'chat') * 2)) % 3;
    c.wishUntil = s.t + Math.round(between(s.rng, 'chat', T.wishMin, T.wishMax));
  }
  if (!c.question && s.t >= c.nextQuestionAt) {
    c.question = pick(s.rng, 'chat', QUESTIONS.filter((q) => !c.asked.includes(q.id))).id;
    c.asked = [...c.asked, c.question].slice(-8);
  }
}
