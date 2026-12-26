import { useCallback, useEffect, useRef, useState } from 'react';
import { rules } from '../config/balance';
import { applyTrade, clock, dailyIncome, friendQty, friendRoom, isFrozen, HUMAN, quoteCoinSell, shareKey, worth, type Action, type GameState, type Outcome } from '../engine';
import { answerChallenge, challenges, coins, getRoom, messages, players, pushCoin, pushPlayer, sendChallenge, sendMessage, sendTrade, START, trades, type Challenge, type Friend, type Message, type SharedCoin, type Summary, type Trade } from '../net/rooms';
import { euros } from './format';
import { readRoomMemory, saveRoomMemory, type RoomLink } from './storage';

export const summary = (g: GameState, name: string): Summary => {
  const me = g.players[HUMAN];
  const c = clock(g, g.t);
  return { name, score: Math.round(g.total === null ? worth(g, me) : me.vault), worth: Math.round(worth(g, me)), income: Math.round(dailyIncome(g, me)), done: g.finished, status: g.finished ? 'Partie finie' : g.total === null ? `Jour ${c.day + 1}, ${g.bank.percent} % de la banque` : `${c.dayName} ${c.label}` };
};
/** Ajoute ou remplace, sans jamais revenir à une version plus ancienne, et garde l'ordre du serveur. */
const merge = <T extends { id: string; at: string }>(old: T[], fresh: T[]) => {
  const next = fresh.filter((y) => !old.some((x) => x.id === y.id && x.at >= y.at));
  return next.length ? [...old.filter((x) => !next.some((y) => y.id === x.id)), ...next].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)) : old;
};

/** Coin d'ami tel qu'on peut le négocier maintenant : dernier état publié, plus les ordres passés depuis. */
export interface FriendCoin extends SharedCoin { key: string; owner: string; history: number[] }

export interface RoomView {
  /** Relit les coins tout de suite, tant que l'on regarde le marché. */
  refresh: () => Promise<void>;
  coins: FriendCoin[]; buyCoin: (c: FriendCoin, euros: number) => Promise<void>; sellCoin: (c: FriendCoin, fraction: number) => Promise<void>;
  link: RoomLink; online: boolean; friends: Friend[]; chat: Message[]; duels: Challenge[]; unread: number; incoming: Challenge[];
  read: () => void; say: (text: string) => Promise<boolean>;
  challenge: (to: Friend, job: Challenge['job'], bet: number, score: number) => Promise<void>;
  answer: (x: Challenge, score: number) => string;
}

/** Relie une partie à son salon : envoie où l'on en est, reçoit les autres, règle les défis. */
export function useRoom(link: RoomLink | null, game: GameState | null, quiet: (a: Action) => Outcome | null, notify: (text: string) => void, align: (room: { seed: string; at: string }) => void): RoomView | null {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [chat, setChat] = useState<Message[]>([]);
  const [duels, setDuels] = useState<Challenge[]>([]);
  const [market, setMarket] = useState<{ coins: SharedCoin[]; trades: Trade[] }>({ coins: [], trades: [] });
  const past = useRef(new Map<string, number[]>());
  const marketSince = useRef({ coins: START, trades: '' });
  const turn = useRef(0);
  const published = useRef<number | null>(null);
  const names = useRef<Friend[]>([]);
  names.current = friends;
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

  /** Publie son propre coin, ou dit qu'il est fermé. */
  const publish = useCallback(async () => {
    const g = latest.current;
    if (!code || !id || !g) return;
    const c = g.coins.find((x) => x.id === HUMAN);
    if (c) {
      await pushCoin(code, id, { name: c.name, emoji: c.emoji, slogan: c.slogan, euros: c.euros, tokens: c.tokens, hype: Math.round(c.hype), born: c.launchedAt, state: g.finished ? 'ferme' : c.dumped ? 'vide' : 'ouvert', until: c.until });
      published.current = c.launchedAt;
    } else if (published.current !== null) {
      await pushCoin(code, id, { name: 'Supprimé', emoji: '-', slogan: '', euros: 1, tokens: 1, hype: 0, born: published.current, state: 'ferme', until: '' });
      published.current = null;
    }
  }, [code, id]);

  /** Reçoit les coins et les ordres des amis. À part du reste : si le serveur ne les accepte pas encore, le salon marche quand même. */
  const reading = useRef<Promise<void> | null>(null);
  const readMarket = useCallback(async () => {
    if (!code || !id) return;
    const g = latest.current;
    if (!g) return;
    try {
      const fresh = await coins(code, marketSince.current.coins);
      if (!marketSince.current.trades) {
        // Première lecture : seuls comptent les ordres qu'un créateur n'a pas encore passés.
        const mine = g.coins.find((x) => x.id === HUMAN)?.until;
        const from = [...fresh.filter((x) => x.id !== id && x.state !== 'ferme').map((x) => x.until), ...(mine === undefined ? [] : [mine])].map((x) => x || START).sort()[0];
        marketSince.current.trades = from ?? START;
        if (published.current === null && fresh.some((x) => x.id === id && x.state !== 'ferme')) published.current = fresh.find((x) => x.id === id)!.born;
      }
      const orders = await trades(code, marketSince.current.trades);
      if (fresh.length && fresh[fresh.length - 1].at > marketSince.current.coins) marketSince.current.coins = fresh[fresh.length - 1].at;
      if (orders.length && orders[orders.length - 1].at > marketSince.current.trades) marketSince.current.trades = orders[orders.length - 1].at;
      if (fresh.length || orders.length) setMarket((m) => ({ coins: merge(m.coins, fresh), trades: merge(m.trades, orders).slice(-300) }));
      let received = false;
      // Un ordre peut arriver avant la liste des joueurs : on la demande pour afficher le bon pseudo.
      if (orders.some((t) => t.to === id && !names.current.some((f) => f.id === t.from))) { const all = await players(code, START); names.current = merge(names.current, all); setFriends((old) => merge(old, all)); }
      for (const t of orders) {
        if (t.to !== id) continue;
        const o = quiet({ type: 'friendTrade', who: names.current.find((f) => f.id === t.from)?.name ?? 'Un ami', born: t.born, at: t.at, euros: t.euros, qty: t.qty });
        if (o?.ok) { received = true; if (o.message) notify(o.message); }
      }
      if (received) { await new Promise((ok) => setTimeout(ok, 60)); await publish(); }
    } catch { /* nouvel essai au tour suivant */ }
  }, [code, id, quiet, notify, publish]);
  // Une seule lecture à la fois : deux lectures croisées pourraient se marcher dessus sur un réseau lent.
  const pullMarket = useCallback(() => {
    reading.current ??= readMarket().finally(() => { reading.current = null; });
    return reading.current;
  }, [readMarket]);

  const pull = useCallback(async () => {
    if (!code) return;
    const last = (list: { at: string }[], old: string) => (list.length && list[list.length - 1].at > old ? list[list.length - 1].at : old);
    try {
      const [p, m, d] = await Promise.all([players(code, since.current.players), messages(code, since.current.messages), challenges(code, since.current.duels)]);
      since.current = { players: last(p, since.current.players), messages: last(m, since.current.messages), duels: last(d, since.current.duels) };
      setFriends((old) => merge(old, p)); setChat((old) => merge(old, m).slice(-60)); setDuels((old) => merge(old, d));
      setOnline(true);
      known.current = merge(known.current, d);
      // Tous les défis sont revus à chaque fois : un compte gelé ou une coupure ne fait perdre aucune mise.
      settle(known.current);
      // Les coins un tour sur deux dans les longues parties : le serveur gratuit compte chaque lecture.
      if (fast || turn.current++ % 2 === 0) await pullMarket();
    } catch { setOnline(false); }
  }, [code, settle, pullMarket, fast]);
  const push = useCallback(async () => {
    if (!link || !latest.current) return;
    try { await pushPlayer(link.code, link.id, summary(latest.current, link.name)); setOnline(true); } catch { setOnline(false); return; }
    try { await publish(); } catch { /* le reste du salon n'en dépend pas */ }
  }, [link, publish]);

  // Une fois par partie : on lit l'heure de création du salon et on s'y cale. Sans réseau, nouvel essai au retour.
  const aligned = !!link?.at || !game || !rules(game).realTime || done;
  useEffect(() => {
    if (!code || aligned) return;
    let on = true;
    const tryIt = () => { getRoom(code).then((x) => { if (on && x?.at) align(x); }).catch(() => {}); };
    tryIt();
    const id = setInterval(tryIt, 15000);
    return () => { on = false; clearInterval(id); };
  }, [code, aligned, align]);
  useEffect(() => {
    since.current = { players: START, messages: START, duels: START };
    known.current = [];
    marketSince.current = { coins: START, trades: '' }; published.current = null; past.current = new Map(); setMarket({ coins: [], trades: [] });
    setFriends([]); setChat([]); setDuels([]);
    if (code) setSeen(readRoomMemory(code).seen);
  }, [code]);
  useEffect(() => {
    if (!code) return;
    const visible = (f: () => void) => () => { if (!document.hidden) f(); };
    const start = async () => { await push(); await pull(); };
    void start();
    // Le serveur gratuit limite les lectures : rythme tranquille, et rien quand l'écran est éteint.
    const a = setInterval(visible(() => void pull()), fast ? 4000 : 15000);
    const b = setInterval(visible(() => void push()), fast ? 5000 : 40000);
    const back = visible(() => void start());
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(a); clearInterval(b); document.removeEventListener('visibilitychange', back); };
  }, [code, fast, done, pull, push]);

  // Un lancement ou une suppression part tout de suite, sans attendre le prochain envoi.
  const born = game?.coins.find((x) => x.id === HUMAN)?.launchedAt ?? null;
  useEffect(() => { if (code) publish().catch(() => {}); }, [code, born, publish]);

  const shared: FriendCoin[] = market.coins.filter((c) => c.id !== id && c.state !== 'ferme').map((c) => {
    const pool = market.trades.filter((t) => t.to === c.id && t.born === c.born && t.at > c.until).sort((a, b) => (a.at < b.at ? -1 : 1)).reduce((p, t) => applyTrade(p, t), { euros: c.euros, tokens: c.tokens });
    const key = shareKey(c.id, c.born);
    const now = pool.euros / pool.tokens;
    const list = past.current.get(key) ?? [];
    if (list[list.length - 1] !== now) past.current.set(key, [...list, now].slice(-60));
    return { ...c, ...pool, key, owner: friends.find((f) => f.id === c.id)?.name ?? 'Un ami', history: past.current.get(key)! };
  });
  // Tient à jour la valeur de ce que l'on possède, et solde les coins supprimés par leur créateur.
  const held = game ? Object.entries(game.players[HUMAN].shares) : [];
  const values = Object.fromEntries(held.flatMap(([key, x]): [string, number | null][] => {
    const [owner, launch] = key.split('/');
    const doc = market.coins.find((c) => c.id === owner);
    if (!doc) return [];
    if (doc.state === 'ferme' || doc.born !== Number(launch)) return [[key, null]];
    const c = shared.find((y) => y.key === key);
    const v = c ? Math.round(quoteCoinSell(c, x.qty) * 100) / 100 : x.value;
    return Math.abs(v - x.value) > 0.01 ? [[key, v]] : [];
  }));
  const news = JSON.stringify(values);
  useEffect(() => {
    if (news === '{}') return;
    const gone = Object.entries(JSON.parse(news) as Record<string, number | null>).filter(([, v]) => v === null).map(([k]) => latest.current?.players[HUMAN].shares[k]?.name);
    quiet({ type: 'shareValues', values: JSON.parse(news) });
    if (gone.length) notify(`${gone[0]} a été supprimé par son créateur. Tes jetons ne valent plus rien.`);
  }, [news, quiet, notify]);

  if (!link || !code || !id) return null;
  const order = async (c: FriendCoin, body: { euros: number; qty: number }, local: Action) => {
    const g = latest.current;
    if (!g || isFrozen(g, g.players[HUMAN])) return;
    let sent: Trade;
    try {
      sent = await sendTrade(code, { from: id, to: c.id, born: c.born, ...body });
    } catch { notify('L’ordre n’est pas parti. Rien n’est débité.'); return; }
    // L'ordre compte tout de suite dans le prix affiché, et l'argent bouge en même temps.
    setMarket((m) => ({ ...m, trades: merge(m.trades, [sent]) }));
    const o = quiet(local);
    if (o) notify(o.message);
  };
  return {
    refresh: pullMarket,
    coins: shared,
    buyCoin: async (c, euros) => {
      const me = latest.current?.players[HUMAN];
      const amount = Math.floor(Math.min(euros, me?.cash ?? 0, me ? friendRoom(me, c.key, c) : 0) * 100) / 100;
      if (amount < 1) { notify('Montant trop petit, ou limite atteinte dans ce coin.'); return; }
      await order(c, { euros: amount, qty: friendQty(c, amount) }, { type: 'buyShare', key: c.key, name: `${c.emoji} ${c.name}`, euros: amount, pool: { euros: c.euros, tokens: c.tokens } });
    },
    sellCoin: async (c, fraction) => {
      const own = latest.current?.players[HUMAN].shares[c.key];
      if (own) await order(c, { euros: 0, qty: own.qty * fraction }, { type: 'sellShare', key: c.key, fraction, pool: { euros: c.euros, tokens: c.tokens } });
    },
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
      }).catch(() => { setDuels((all) => all.map((y) => (y.id === x.id ? x : y))); notify('Pas de connexion, ta réponse n’est pas partie.'); void pull(); });
      return score < 0 ? 'Défi refusé.' : won === null ? `Égalité, ${score} partout.` : won ? `Gagné ${score} à ${x.a} : +${euros(x.bet)}.` : `Perdu ${score} à ${x.a} : −${euros(x.bet)}.`;
    },
  };
}
