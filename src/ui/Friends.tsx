import { useEffect, useState } from 'react';
import { rules, type Mode } from '../config/balance';
import { HUMAN, JOBS, levelOf, type GameState, type JobId } from '../engine';
import { SITE } from '../net/config';
import { available, cleanCode, createRoom, getRoom, newId, players, pushPlayer, startRoom, type Friend } from '../net/rooms';
import type { Session } from './Arcade';
import { euros } from './format';
import { loadName, saveName, type RoomLink } from './storage';
import type { RoomView } from './useRoom';

const NAMES: Record<Mode, string> = { infini: 'Carrière', semaine: 'Semaine', rapide: 'Rapide' };
export const roomUrl = (code: string) => `${SITE}?salon=${code}`;
/** Code reçu dans un lien d'invitation. */
export const invited = () => { try { return cleanCode(new URLSearchParams(window.location.search).get('salon') ?? ''); } catch { return ''; } };

/** Le code du salon, à envoyer aux amis. */
export function Invite({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const text = `Rejoins ma partie de Bug Empire, code ${code}`;
    if (navigator.share) { try { await navigator.share({ title: 'Bug Empire', text, url: roomUrl(code) }); } catch { /* partage annulé */ } return; }
    try { await navigator.clipboard.writeText(`${text} : ${roomUrl(code)}`); setCopied(true); } catch { setCopied(false); }
  };
  return <div className="invite"><p><small>Code de la partie</small><b>{code}</b></p><button className="primary" onClick={() => void share()}>{copied ? 'Lien copié' : 'Inviter'}</button></div>;
}

export type Launch = { mode: Mode; seed: string; room: RoomLink; startedAt?: number };
interface PickProps { mode: Mode | null; solo: boolean; friends: { code: string } | null; code: string; onSolo: () => void; onResume: () => void; onLaunch: (x: Launch) => void; onKnown: (code: string) => boolean; onClose: () => void }

/** Seul ou à plusieurs, puis création ou entrée dans un salon. Sans mode, on vient avec un code. */
export function Pick({ mode, solo, friends, code: first, onSolo, onResume, onLaunch, onKnown, onClose }: PickProps) {
  const [step, setStep] = useState<'choix' | 'creer' | 'rejoindre' | 'attente'>(mode ? 'choix' : 'rejoindre');
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(first);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lobby, setLobby] = useState<{ room: RoomLink; seed: string; host: boolean } | null>(null);
  const [here, setHere] = useState<Friend[]>([]);

  const attempt = async (f: () => Promise<void>) => { setBusy(true); setError(''); saveName(name.trim()); try { await f(); } catch { setError('Connexion impossible. Vérifie ton réseau et réessaie.'); } setBusy(false); };
  const enter = async (room: RoomLink, m: Mode, seed: string, host: boolean) => {
    await pushPlayer(room.code, room.id, { name: room.name, score: 0, worth: 1000, income: 0, status: 'Vient d’arriver', done: false });
    if (m === 'rapide') { setLobby({ room, seed, host }); setStep('attente'); } else onLaunch({ mode: m, seed, room });
  };
  const create = () => attempt(async () => {
    const id = newId(); const seed = newId().slice(0, 6).toUpperCase();
    const made = await createRoom(mode!, seed, id);
    await enter({ code: made, id, name: name.trim() }, mode!, seed, true);
  });
  const join = () => attempt(async () => {
    if (onKnown(code)) return;
    const r = await getRoom(code);
    if (!r) { setError('Aucune partie avec ce code.'); return; }
    if (r.mode === 'rapide' && r.startedAt) { setError('Cette partie Rapide a déjà commencé.'); return; }
    await enter({ code, id: newId(), name: name.trim() }, r.mode, r.seed, false);
  });

  // Salle d'attente du mode Rapide : tout le monde part en même temps.
  useEffect(() => {
    if (!lobby) return;
    let on = true;
    const look = async () => {
      try {
        const [list, r] = await Promise.all([players(lobby.room.code, '1970-01-01T00:00:00Z'), getRoom(lobby.room.code)]);
        if (!on) return;
        setHere(list); setError('');
        if (r?.startedAt) { on = false; onLaunch({ mode: 'rapide', seed: lobby.seed, room: lobby.room }); }
      } catch { if (on) setError('Connexion perdue, nouvel essai…'); }
    };
    void look();
    const id = setInterval(() => void look(), 2000);
    return () => { on = false; clearInterval(id); };
  // `onLaunch` change à chaque rendu, mais fait toujours la même chose.
  }, [lobby]);

  const back = () => (mode && step !== 'choix' ? (setStep('choix'), setError(''), setLobby(null)) : onClose());
  const named = (
    <><label htmlFor="pseudo">Ton pseudo</label><input id="pseudo" value={name} maxLength={16} autoComplete="off" placeholder="Pas ton vrai nom" onChange={(e) => setName(e.target.value)} /></>
  );
  return (
    <div className="pick">
      <button className="back" onClick={back}>‹ Retour</button>
      <h1>{step === 'rejoindre' ? 'Rejoindre des amis' : NAMES[mode!]}</h1>
      {step === 'choix' && <>
        <button className="choice" onClick={onSolo}><b>{solo ? 'Reprendre seul' : 'Jouer seul'}</b><small>Contre les 7 bots</small></button>
        {friends && <button className="choice" onClick={onResume}><b>Reprendre entre amis</b><small>Partie {friends.code}</small></button>}
        <button className="choice" disabled={!available} onClick={() => setStep('creer')}><b>Créer une partie entre amis</b><small>{available ? 'Tu reçois un code à leur envoyer' : 'Pas encore ouvert'}</small></button>
        <button className="choice" disabled={!available} onClick={() => setStep('rejoindre')}><b>J’ai un code</b><small>Rejoindre la partie d’un ami</small></button>
      </>}
      {step === 'creer' && <form onSubmit={(e) => { e.preventDefault(); void create(); }}>
        {named}
        <p className="quiet">{mode === 'rapide' ? 'Vous partez tous en même temps, quand tu donnes le départ.' : 'Tu commences tout de suite, tes amis arrivent quand ils veulent. Vous êtes toujours au même jour, avec les mêmes cours.'}</p>
        {friends && <p>Ta partie {friends.code} sera remplacée sur ce téléphone.</p>}
        <button className="primary" disabled={busy || !name.trim()}>{busy ? 'Création…' : 'Créer la partie'}</button>
      </form>}
      {step === 'rejoindre' && <form onSubmit={(e) => { e.preventDefault(); void join(); }}>
        {named}
        <label htmlFor="salon">Code de la partie</label><input id="salon" className="code-input" value={code} autoComplete="off" autoCapitalize="characters" placeholder="Ex. K7X2QP" onChange={(e) => setCode(cleanCode(e.target.value))} />
        <p className="quiet">Rejoindre remplace ta partie entre amis du même mode, pas celle que tu joues seul.</p>
        <button className="primary" disabled={busy || !available || !name.trim() || code.length !== 6}>{busy ? 'Connexion…' : 'Rejoindre'}</button>
      </form>}
      {step === 'attente' && lobby && <>
        <Invite code={lobby.room.code} />
        <h2>{here.length} dans la partie</h2>
        <ul className="ops">{here.map((p) => <li key={p.id}><b>{p.name}{p.id === lobby.room.id && ' (toi)'}</b></li>)}</ul>
        {lobby.host ? <button className="primary" disabled={busy || here.length < 2} onClick={() => void attempt(async () => { await startRoom(lobby.room.code); })}>{here.length < 2 ? 'En attente d’un ami' : 'Donner le départ'}</button> : <p>La partie commence dès que l’hôte donne le départ.</p>}
      </>}
      {error && <p className="down" role="alert">{error}</p>}
    </div>
  );
}

/** Classement entre amis, partagé par la partie et l'écran de fin. */
export function Podium({ room, me, onDuel }: { room: RoomView; me: Friend; onDuel?: (x: Friend) => void }) {
  const all = [...room.friends.filter((x) => x.id !== me.id), me].sort((a, b) => b.score - a.score);
  return <ol className="podium">{all.map((x, i) => <li key={x.id} className={x.id === me.id ? 'me' : ''}><span className="pos">{i + 1}</span><span><b>{x.id === me.id ? 'Toi' : x.name}</b><small>{x.status}</small></span><b>{euros(x.score)}</b>{onDuel && x.id !== me.id && <button disabled={x.done} onClick={() => onDuel(x)}>Défier</button>}</li>)}</ol>;
}

export function FriendsTab({ game, room, me, frozen, play }: { game: GameState; room: RoomView; me: Friend; frozen: boolean; play: (s: Session) => void }) {
  const [target, setTarget] = useState<Friend | null>(null);
  const [job, setJob] = useState<JobId>('chasse');
  const [part, setPart] = useState(0.05);
  const [text, setText] = useState('');
  // Ouvrir la page marque tout comme lu : on retient ce qui était nouveau en arrivant.
  const [fresh] = useState(room.unread);
  const cash = game.players[HUMAN].cash;
  const long = rules(game).realTime;
  useEffect(() => { room.read(); });
  const who = (id: string) => room.friends.find((x) => x.id === id)?.name ?? 'Un ami';
  const title = (id: JobId) => JOBS.find((j) => j.id === id)?.name ?? 'Mini-jeu';
  const bet = target ? Math.max(10, Math.round(Math.min(cash, Math.max(200, target.worth)) * part)) : 0;
  const recent = room.duels.filter((x) => x.state !== 'open' && (x.from === me.id || x.to === me.id)).slice(-3).reverse();
  const waiting = room.duels.filter((x) => x.state === 'open' && x.from === me.id).length;
  return (
    <>
      <section>
        <Invite code={room.link.code} />
        {!room.online && <p className="down">Hors ligne. Le classement reprendra dès que le réseau revient.</p>}
      </section>
      {room.incoming.map((x) => (
        <section key={x.id} className="incoming">
          <h2><i className="dot" aria-hidden="true" />{who(x.from)} te défie</h2>
          <p>{title(x.job)}, mise {euros(x.bet)}. Son score reste caché jusqu’à la fin.</p>
          <div className="duo"><button onClick={() => room.answer(x, -1)}>Refuser</button>
            <button className="primary" disabled={frozen || cash < x.bet} onClick={() => play({ kind: 'friend', job: x.job, title: `Défi de ${who(x.from)}`, finish: (score) => room.answer(x, Math.round(score)) })}>{cash < x.bet ? 'Solde trop bas' : 'Jouer'}</button></div>
        </section>
      ))}
      <section>
        <h2>Entre amis</h2>
        <p className="quiet">{game.total === null ? 'Classés par patrimoine.' : 'Classés par argent au coffre.'}</p>
        <Podium room={room} me={me} onDuel={long ? setTarget : undefined} />
        {room.friends.length < 2 && <p className="quiet">Personne pour l’instant. Envoie le code à tes amis.</p>}
        {target && <div className="challenge">
          <h3>Défier {target.name}</h3>
          <div className="grid2">{JOBS.filter((j) => j.level <= levelOf(game, game.players[HUMAN])).map((j) => <button key={j.id} aria-pressed={job === j.id} onClick={() => setJob(j.id)}>{j.name}</button>)}</div>
          <div className="trio">{([[0.01, 'Petite'], [0.05, 'Moyenne'], [0.2, 'Grosse']] as const).map(([p, n]) => <button key={n} aria-pressed={part === p} onClick={() => setPart(p)}>{n}</button>)}</div>
          <div className="duo"><button onClick={() => setTarget(null)}>Annuler</button><button className="primary" disabled={frozen || cash < bet} onClick={() => { play({ kind: 'friend', job, title: `Défi contre ${target.name}`, finish: (score) => { void room.challenge(target, job, bet, Math.round(score)); return `Au tour de ${target.name}. Ta mise est bloquée jusqu’à sa réponse.`; } }); setTarget(null); }}>Jouer pour {euros(bet)}</button></div>
        </div>}
        {waiting > 0 && <p className="quiet">{waiting > 1 ? `${waiting} défis attendent` : 'Un défi attend'} une réponse.</p>}
        {recent.length > 0 && <ul className="ops">{recent.map((x) => { const mine = x.from === me.id; const [a, b] = mine ? [x.a, x.b] : [x.b, x.a]; return <li key={x.id}><span><b>{who(mine ? x.to : x.from)}</b><small>{title(x.job)}</small></span><b className={x.state === 'refused' || a === b ? '' : a > b ? 'up' : 'down'}>{x.state === 'refused' ? 'Refusé' : `${a} à ${b}`}</b></li>; })}</ul>}
      </section>
      <section>
        <h2>{fresh > 0 && <i className="dot" aria-hidden="true" />}Messages{fresh > 0 && `, ${fresh} nouveau${fresh > 1 ? 'x' : ''}`}</h2>
        <ul className="room-chat">{room.chat.slice(-12).map((m) => <li key={m.id}><b>{m.from === me.id ? 'Toi' : who(m.from)}</b> {m.text}</li>)}</ul>
        <form className="room-say" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (!t) return; setText(''); void room.say(t).then((ok) => { if (!ok) setText(t); }); }}><input aria-label="Ton message" value={text} maxLength={140} onChange={(e) => setText(e.target.value)} /><button className="primary" disabled={!text.trim()}>Envoyer</button></form>
      </section>
    </>
  );
}
