import { rules } from '../config/balance';
import { recordMove } from './actions';
import { quoteBuy, quoteSell } from './amm';
import { FANS, HINTS, QUESTIONS, THEMES } from './coinTalk';
import { gainAudience } from './crowd';
import { between, hash, pick, rand } from './rng';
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

/** Part des gains gardée malgré la lassitude, et lassitude ajoutée par ce qui vient d'être fait. Les bots n'en ont pas. */
export const freshness = (s: GameState, c: Coin) => 1 - (rules(s).coin.talk.tired.cut * c.fatigue) / 100;
export function tire(s: GameState, c: Coin, what: 'post' | 'live' | 'partner' | 'rumor' | 'burn' | 'answer'): number {
  if (s.players[c.id].bot) return 1;
  const f = freshness(s, c);
  c.fatigue = clamp(c.fatigue + rules(s).coin.talk.tired[what]);
  return f;
}
const loseAudience = (c: Coin, part: number) => { c.audience *= 1 - part; };

/** Post du joueur : il faut avoir deviné l'envie du public. L'envie change après chaque post, bon ou mauvais. */
export function postTo(s: GameState, p: Player, c: Coin, theme: number): Outcome {
  const H = rules(s).hype.post;
  const { flop } = rules(s).coin.talk;
  const right = theme === c.wish;
  c.lastTheme = theme;
  c.wishUntil = s.t;
  if (!right) {
    const wanted = THEMES[c.wish].toLowerCase();
    c.hype = clamp(c.hype - flop.hype);
    loseAudience(c, flop.people);
    tire(s, c, 'post');
    return { ok: true, tone: 'bad', message: `À côté, ils voulaient : ${wanted}. Hype −${flop.hype}, des gens s’en vont.` };
  }
  const f = tire(s, c, 'post');
  const hype = Math.round(H.hype * 1.8 * f);
  c.hype = clamp(c.hype + hype);
  p.reputation = clamp(p.reputation + H.reputation);
  const bought = gainAudience(s, c, rules(s).coin.crowd.post * 2 * f);
  return { ok: true, tone: 'good', message: `Pile ce qu’ils voulaient, hype +${hype}.${bought >= 1 ? ` ${eur(bought)} d’achats.` : ''}` };
}
/** Trois commentaires sous le dernier post : deux trahissent l'envie du public, le troisième égare. */
export function hints(s: GameState, c: Coin): { who: string; text: string }[] {
  const h = hash(`${s.seed}/${c.asked.length}/${c.wishUntil}`);
  const other = (c.wish + 1 + (h % 2)) % 3;
  const list = [HINTS[c.wish][h % 6], HINTS[c.wish][((h >>> 3) % 5 + 1 + (h % 6)) % 6], HINTS[other][(h >>> 6) % 6]];
  const turn = (h >>> 9) % 3;
  return list.map((_, i) => ({ who: FANS[((h >>> 4) + i * 5) % FANS.length], text: list[(i + turn) % 3] }));
}

/** Après une vente massive, rien ne peut relancer un coin. */
export const DEAD = 'Ton coin est mort : plus personne n’y croit. Supprime-le pour en lancer un autre.';

export function coinAction(s: GameState, p: Player, a: CoinAction): Outcome {
  const c = coinOf(s, p.id);
  if (!c) return no('Lance d’abord ton coin.');
  if (c.dumped && a.type !== 'closeCoin') return no(DEAD);
  const T = rules(s).coin.talk;
  switch (a.type) {
    case 'live': {
      if (s.t < c.lastLive + T.liveCooldown) return no('Ta voix a besoin d’une pause.');
      const score = Number.isFinite(a.score) ? clamp(a.score) : 0;
      c.lastLive = s.t;
      const f = tire(s, c, 'live');
      if (score < 35) {
        c.hype = clamp(c.hype - T.badLive.hype);
        loseAudience(c, T.badLive.people);
        return { ok: true, tone: 'bad', message: `Direct raté : hype −${T.badLive.hype}, et une partie du public s’en va.` };
      }
      // Un direct moyen rapporte peu : c'est au-dessus de 60 qu'il devient intéressant.
      const power = ((score - 25) / 75) ** 1.5 * f;
      const hype = Math.round(26 * power);
      c.hype = clamp(c.hype + hype);
      const bought = gainAudience(s, c, T.livePeople * 1.6 * power);
      return { ok: true, tone: 'good', message: `Hype +${hype}, ${eur(bought)} d’achats pendant le direct.` };
    }
    case 'answer': {
      const q = QUESTIONS.find((x) => x.id === c.question);
      const answer = q?.answers[a.choice];
      if (!answer) return no('Plus de question en attente.');
      const e = answer[1];
      c.question = null;
      c.nextQuestionAt = s.t + Math.round(between(s.rng, 'chat', T.questionMin, T.questionMax));
      const gain = (e.hype ?? 0) > 0 ? Math.max(1, Math.round((e.hype ?? 0) * tire(s, c, 'answer'))) : 2 * (e.hype ?? 0);
      c.hype = clamp(c.hype + gain);
      p.reputation = clamp(p.reputation + (e.reputation ?? 0));
      const bought = e.people ? gainAudience(s, c, e.people) : 0;
      const parts = [gain && `hype ${gain > 0 ? '+' : '−'}${Math.abs(gain)}`, e.reputation && `réputation ${e.reputation > 0 ? '+' : '−'}${Math.abs(e.reputation)}`, bought >= 1 && `${eur(bought)} d’achats`].filter(Boolean);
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
      c.hype = clamp(c.hype + ((22 * euros) / (euros + 250)) * tire(s, c, 'burn'));
      return { ok: true, tone: 'good', message: `Jetons détruits, le prix monte de ${Math.round(((c.euros / c.tokens) / before - 1) * 100)} %.` };
    }
  }
}

/** Fait vivre le salon du coin du joueur : envies qui changent et questions qui arrivent. */
export function coinTick(s: GameState): void {
  const c = coinOf(s, 0);
  if (!c || s.players[0].bot) return;
  if (c.dumped) { c.hype = 0; c.audience = 0; c.question = null; return; }
  const T = rules(s).coin.talk;
  c.fatigue = Math.max(0, c.fatigue - T.tired.rest);
  if (s.t >= c.wishUntil) {
    c.wish = (c.wish + 1 + Math.floor(rand(s.rng, 'chat') * 2)) % 3;
    c.wishUntil = s.t + Math.round(between(s.rng, 'chat', T.wishMin, T.wishMax));
  }
  if (!c.question && s.t >= c.nextQuestionAt) {
    c.question = pick(s.rng, 'chat', QUESTIONS.filter((q) => !c.asked.includes(q.id))).id;
    c.asked = [...c.asked, c.question].slice(-8);
  }
}
