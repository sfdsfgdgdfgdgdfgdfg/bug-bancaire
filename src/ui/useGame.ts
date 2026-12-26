import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { rules, type Mode } from '../config/balance';
import { ACHIEVEMENTS, advance, applyAction, atSecond, HUMAN, joinClock, newGame, tick, unlocked, type Action, type GameState, type Outcome, type Tone } from '../engine';
import { clear, load, loadAchievements, migrate, MODES, save, saveAchievements, slotOf, type RoomLink } from './storage';

export interface Toast { id: number; text: string; tone: Tone }
export interface Absence { before: GameState; after: GameState }
export type Slots = Record<Mode, { solo: GameState | null; friends: { game: GameState; room: RoomLink } | null }>;

const randomSeed = () => Math.random().toString(36).slice(2, 8).toUpperCase();
/** Au-delà de dix minutes, le retour affiche un résumé. */
const ABSENCE_SECONDS = 600;

function readSlots(): Slots {
  migrate();
  return Object.fromEntries(MODES.map((m) => { const x = load(`${m}-amis`); return [m, { solo: load(m)?.game ?? null, friends: x?.room ? { game: x.game, room: x.room } : null }]; })) as Slots;
}

export function useGame() {
  const [game, setGame] = useState<GameState | null>(null);
  const [slots, setSlots] = useState<Slots>(readSlots);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [toast, setToast] = useState<Toast | null>(null);
  const [absence, setAbsence] = useState<Absence | null>(null);
  const [badges, setBadges] = useState<string[]>(loadAchievements);
  // Les références évitent qu'une action et un battement d'horloge partent du même état.
  const ref = useRef<GameState | null>(null);
  const startedAt = useRef(0);
  const savedAt = useRef(0);
  const known = useRef(badges);
  const link = useRef<RoomLink | null>(null);
  const [room, setRoom] = useState<RoomLink | null>(null);
  /** L'horloge réelle mène la partie : modes longs, et toute partie entre amis, qui ne se met pas en pause. */
  const live = useCallback((g: GameState) => rules(g).realTime || !!link.current, []);
  // Seconde en cours dans le battement : le marché bouge entre deux pas du moteur.
  const [second, setSecond] = useState(0);

  const say = useCallback((text: string, tone: Tone) => setToast({ id: Date.now() + Math.random(), text, tone }), []);
  const store = useCallback(() => {
    if (!ref.current) return;
    savedAt.current = Date.now();
    save({ game: ref.current, startedAt: startedAt.current, savedAt: savedAt.current, ...(link.current ? { room: link.current } : {}) });
  }, []);
  const commit = useCallback((g: GameState | null) => {
    ref.current = g;
    setGame(g);
    if (!g) return;
    const fresh = unlocked(g).filter((id) => !known.current.includes(id));
    if (!fresh.length) return;
    known.current = [...known.current, ...fresh];
    saveAchievements(known.current);
    setBadges(known.current);
    const first = ACHIEVEMENTS.find((a) => a.id === fresh[0])!;
    say(`Succès débloqué : ${first.name}${fresh.length > 1 ? ` et ${fresh.length - 1} de plus` : ''}`, 'good');
  }, [say]);

  const secondNow = useCallback(() => {
    const g = ref.current;
    if (!g || !live(g)) return 0;
    const { tickSeconds } = rules(g);
    return Math.max(0, Math.min(tickSeconds - 1, Math.floor((Date.now() - startedAt.current) / 1000) - g.t * tickSeconds));
  }, [live]);

  /** Temps réel : amène la partie à l'heure qu'il est. Une horloge reculée ne fait rien revenir en arrière. */
  const sync = useCallback(() => {
    let g = ref.current;
    if (!g || g.finished || !live(g)) return;
    // Une autre fenêtre a pu continuer la même partie.
    const other = load(slotOf(g.mode, link.current));
    if (other && other.startedAt === startedAt.current && other.savedAt > savedAt.current && other.game.t >= g.t) {
      g = other.game;
      savedAt.current = other.savedAt;
    }
    const { tickSeconds } = rules(g);
    const target = Math.floor((Date.now() - startedAt.current) / 1000 / tickSeconds);
    if (target <= g.t) { if (g !== ref.current) commit(g); return; }
    const next = advance(g, target);
    if ((next.t - g.t) * tickSeconds >= ABSENCE_SECONDS && !next.finished) setAbsence((a) => ({ before: a?.before ?? g, after: next }));
    commit(next);
    store();
  }, [commit, store, live]);

  const realTime = !!game && live(game);
  const running = !!game && !game.finished && (!paused || !!room);
  useEffect(() => {
    if (!running) return;
    if (realTime) {
      // Au début de chaque seconde de la partie : deux téléphones d'un même salon affichent le même cours au même moment.
      let id = 0;
      const beat = () => {
        if (ref.current) { sync(); setSecond(secondNow()); }
        id = window.setTimeout(beat, 1010 - ((((Date.now() - startedAt.current) % 1000) + 1000) % 1000));
      };
      beat();
      return () => clearTimeout(id);
    }
    const id = setInterval(() => {
      if (!ref.current) return;
      const next = tick(ref.current);
      commit(next);
      if (next.t % 3 === 0 || next.finished) store();
    }, 1000 / speed);
    return () => clearInterval(id);
  }, [running, realTime, speed, commit, store, sync, secondNow]);

  useEffect(() => {
    const change = () => {
      if (!ref.current) return;
      if (!document.hidden) { sync(); return; }
      if (live(ref.current)) return;
      store();
      if (!ref.current.finished) setPaused(true);
    };
    document.addEventListener('visibilitychange', change);
    window.addEventListener('pagehide', change);
    return () => { document.removeEventListener('visibilitychange', change); window.removeEventListener('pagehide', change); };
  }, [store, sync, live]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const act = useCallback((action: Action): boolean => {
    if (!ref.current) return false;
    sync();
    const { state, outcome } = applyAction(atSecond(ref.current, secondNow()), HUMAN, action);
    say(outcome.message, outcome.ok ? outcome.tone : 'bad');
    if (outcome.ok) { commit(state); store(); }
    return outcome.ok;
  }, [commit, say, store, sync, secondNow]);

  /** Comme `act`, mais sans message : pour les gains en rafale de la rue et les mini-jeux. */
  const quiet = useCallback((action: Action): Outcome | null => {
    if (!ref.current) return null;
    const { state, outcome } = applyAction(atSecond(ref.current, secondNow()), HUMAN, action);
    if (outcome.ok) { commit(state); store(); }
    return outcome;
  }, [commit, store, secondNow]);
  const notify = useCallback((text: string) => say(text, 'info'), [say]);

  const start = useCallback((mode: Mode, seed?: string, joined: RoomLink | null = null) => {
    const now = new Date();
    startedAt.current = rules({ mode }).realTime ? Math.floor(now.getTime() / 60_000) * 60_000 : now.getTime();
    link.current = joined;
    setRoom(joined);
    const g = newGame({
      intro: mode === 'infini',
      seed: seed?.trim().toUpperCase() || randomSeed(), mode, ...(joined ? { playerName: joined.name } : {}),
      start: { weekday: (now.getDay() + 6) % 7, hour: now.getHours(), minute: now.getMinutes() },
    });
    setToast(null);
    setAbsence(null);
    setPaused(false);
    commit(g);
    store();
  }, [commit, store]);
  /** Cale la partie sur l'heure de création du salon : même jour et mêmes cours pour tous les amis. */
  const align = useCallback((room: { seed: string; at: string }) => {
    sync();
    const g = ref.current;
    if (!g || !link.current || link.current.at || g.finished || !rules(g).realTime) return;
    const from = Date.parse(room.at);
    const ms = rules(g).tickSeconds * 1000;
    // Chaque téléphone doit lire la même heure de départ, quel que soit son fuseau.
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(from).map((x) => [x.type, x.value]));
    const start = { weekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday), hour: Number(parts.hour), minute: Number(parts.minute) };
    const tick = Math.max(0, Math.floor((Date.now() - from) / ms));
    const next = joinClock(g, { seed: room.seed, mode: g.mode, start }, tick);
    startedAt.current = from + (tick - g.t) * ms;
    link.current = { ...link.current, at: room.at };
    setRoom(link.current);
    commit(next);
    store();
  }, [commit, store, sync]);
  const resume = useCallback((mode: Mode, friends = false) => {
    const x = load(friends ? `${mode}-amis` : mode);
    if (!x) return;
    link.current = x.room ?? null;
    setRoom(link.current);
    startedAt.current = x.startedAt;
    savedAt.current = x.savedAt;
    setAbsence(null);
    setPaused(false);
    commit(x.game);
    sync();
  }, [commit, sync]);
  /** Retour à l'accueil. La partie en cours reste enregistrée, une partie finie ou abandonnée est effacée. */
  const home = useCallback((drop = false) => {
    const g = ref.current;
    if (g && (g.finished || drop)) clear(slotOf(g.mode, link.current)); else store();
    link.current = null;
    setRoom(null);
    setSlots(readSlots());
    setPaused(false);
    setAbsence(null);
    commit(null);
  }, [commit, store]);

  const closeAbsence = useCallback(() => setAbsence(null), []);
  const view = useMemo(() => (game ? atSecond(game, second) : null), [game, second]);
  return { game: view, room, second, slots, paused, setPaused, speed, setSpeed, toast, act, quiet, notify, start, resume, align, home, absence, closeAbsence, badges };
}
