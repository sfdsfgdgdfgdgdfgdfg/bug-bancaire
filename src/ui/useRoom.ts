import { useCallback, useEffect, useRef, useState } from 'react';
import { rules } from '../config/balance';
import { clock, dailyIncome, HUMAN, worth, type Action, type GameState, type Outcome } from '../engine';
import { answerChallenge, challenges, messages, players, pushPlayer, sendChallenge, sendMessage, START, type Challenge, type Friend, type Message, type Summary } from '../net/rooms';
import { euros } from './format';
import { readRoomMemory, saveRoomMemory, type RoomLink } from './storage';

export const summary = (g: GameState, name: string): Summary => {
  const me = g.players[HUMAN];
  const c = clock(g, g.t);
  return { name, score: Math.round(g.total === null ? worth(g, me) : me.vault), worth: Math.round(worth(g, me)), income: Math.round(dailyIncome(g, me)), done: g.finished, status: g.finished ? 'Partie finie' : g.total === null ? `Jour ${c.day + 1}, ${g.bank.percent} % de la banque` : `${c.dayName} ${c.label}` };
};
const merge = <T extends { id: string }>(old: T[], fresh: T[]) => (fresh.length ? [...old.filter((x) => !fresh.some((y) => y.id === x.id)), ...fresh] : old);

export interface RoomView {
  link: RoomLink; online: boolean; friends: Friend[]; chat: Message[]; duels: Challenge[]; unread: number; incoming: Challenge[];
  read: () => void; say: (text: string) => Promise<boolean>;
  challenge: (to: Friend, job: Challenge['job'], bet: number, score: number) => Promise<void>;
  answer: (x: Challenge, score: number) => string;
}

/** Relie une partie à son salon : envoie où l'on en est, reçoit les autres, règle les défis. */
export function useRoom(link: RoomLink | null, game: GameState | null, quiet: (a: Action) => Outcome | null, notify: (text: string) => void): RoomView | null {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [chat, setChat] = useState<Message[]>([]);
  const [duels, setDuels] = useState<Challenge[]>([]);
  const [online, setOnline] = useState(true);
  const [seen, setSeen] = useState(START);
  const since = useRef({ players: START, messages: START, duels: START });
  const known = useRef<Challenge[]>([]);
  const latest = useRef(game);
  latest.current = game;
  const code = link?.code; const id = link?.id;
  const fast = !!game && !rules(game).realTime;
  const done = !!game?.finished;

  const settle = useCallback((list: Challenge[]) => {
    if (!code || !id) return;
    const memory = readRoomMemory(code);
    for (const x of list) {
      // La mise a été bloquée à l'envoi du défi : on la rend, doublée en cas de victoire.
      if (x.from !== id || x.state === 'open' || memory.settled.includes(x.id)) continue;
      if (latest.current?.finished) continue;
      const won = x.state === 'refused' || x.a === x.b ? null : x.a > x.b;
      const back = won ? 2 * x.bet : won === null ? x.bet : 0;
      const label = x.state === 'refused' ? 'Défi refusé, mise rendue.' : won === null ? `Égalité ${x.a} partout, mise rendue.` : won ? `Défi gagné ${x.a} à ${x.b} : +${euros(x.bet)}.` : `Défi perdu ${x.a} à ${x.b}.`;
      if (!quiet({ type: 'friend', euros: back, won, label })?.ok) continue;
      memory.settled.push(x.id);
      saveRoomMemory(code, memory);
      notify(label);
    }
  }, [code, id, quiet, notify]);

  const pull = useCallback(async () => {
    if (!code) return;
    const last = (list: { at: string }[], old: string) => (list.length ? list[list.length - 1].at : old);
    try {
      const [p, m, d] = await Promise.all([players(code, since.current.players), messages(code, since.current.messages), challenges(code, since.current.duels)]);
      since.current = { players: last(p, since.current.players), messages: last(m, since.current.messages), duels: last(d, since.current.duels) };
      setFriends((old) => merge(old, p)); setChat((old) => merge(old, m).slice(-60)); setDuels((old) => merge(old, d));
      setOnline(true);
      known.current = merge(known.current, d);
      // Tous les défis sont revus à chaque fois : un compte gelé ou une coupure ne fait perdre aucune mise.
      settle(known.current);
    } catch { setOnline(false); }
  }, [code, settle]);
  const push = useCallback(async () => {
    if (!link || !latest.current) return;
    try { await pushPlayer(link.code, link.id, summary(latest.current, link.name)); setOnline(true); } catch { setOnline(false); }
  }, [link]);

  useEffect(() => {
    since.current = { players: START, messages: START, duels: START };
    known.current = [];
    setFriends([]); setChat([]); setDuels([]);
    if (code) setSeen(readRoomMemory(code).seen);
  }, [code]);
  useEffect(() => {
    if (!code) return;
    const visible = (f: () => void) => () => { if (!document.hidden) f(); };
    const start = async () => { await push(); await pull(); };
    void start();
    // Le serveur gratuit limite les lectures : rythme tranquille, et rien quand l'écran est éteint.
    const a = setInterval(visible(() => void pull()), fast ? 4000 : 12000);
    const b = setInterval(visible(() => void push()), fast ? 5000 : 40000);
    const back = visible(() => void start());
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(a); clearInterval(b); document.removeEventListener('visibilitychange', back); };
  }, [code, fast, done, pull, push]);

  if (!link || !code || !id) return null;
  return {
    link, online, friends, chat, duels, unread: chat.filter((m) => m.from !== id && m.at > seen).length, incoming: duels.filter((x) => x.to === id && x.state === 'open'),
    read: () => { const at = chat[chat.length - 1]?.at; if (at && at > seen) { setSeen(at); saveRoomMemory(code, { ...readRoomMemory(code), seen: at }); } },
    say: async (text) => { try { await sendMessage(code, id, text.trim().slice(0, 140)); await pull(); return true; } catch { setOnline(false); return false; } },
    challenge: async (to, job, bet, score) => {
      try {
        await sendChallenge(code, { from: id, to: to.id, job, bet, a: score });
        quiet({ type: 'friend', euros: -bet, won: null, label: '' });
        notify(`Défi envoyé à ${to.name}.`);
        await pull();
      } catch { setOnline(false); notify('Pas de connexion, le défi n’est pas parti. Rien n’est débité.'); }
    },
    answer: (x, score) => {
      const won = score < 0 || score === x.a ? null : score > x.a;
      setDuels((all) => all.map((y) => (y.id === x.id ? { ...y, b: score, state: score < 0 ? 'refused' : 'done' } : y)));
      answerChallenge(code, x.id, score).then(() => {
        if (score >= 0) quiet({ type: 'friend', euros: won ? x.bet : won === null ? 0 : -x.bet, won, label: '' });
      }).catch(() => { since.current.duels = START; notify('Pas de connexion, ta réponse n’est pas partie.'); void pull(); });
      return score < 0 ? 'Défi refusé.' : won === null ? `Égalité, ${score} partout.` : won ? `Gagné ${score} à ${x.a} : +${euros(x.bet)}.` : `Perdu ${score} à ${x.a} : −${euros(x.bet)}.`;
    },
  };
}
