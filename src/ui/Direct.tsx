import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Face } from './Face';
import { calm, roll } from './jeux/outils';

const SECONDS = 20;
/** Énergie pour un direct parfait. Un tap vaut 1, un cadeau 6 : tranquille à trois taps par seconde. */
const FULL = 55;
const CHAT = ['trop bien', 'salut !!', 'j’en prends', 'allez !', 'coucou de Lyon', 'je découvre', 'on est là', 'encore', 'le logo mdr', 'j’achète', 'ma mère regarde', 'énorme', 'continue', 'c’est parti'];
const NAMES = ['lulu_69', 'momo93', 'Inès', 'sam_bzh', 'Rachid', 'Ophélie', 'Yanis', 'Corinne', 'Théo', 'Fatou', 'marie-jo', 'Bastien'];
const COLORS = ['#e23d32', '#ff8fc0', '#f7b916', '#ff7a2e'];
/** Le plus petit score possible paie déjà : un direct ne se rate pas. */
const scoreOf = (energy: number) => Math.round(35 + 65 * Math.min(1, energy / FULL));

interface Heart { id: number; x: number; y: number; color: string; drift: number }
interface Props { emoji: string; name: string; onEnd: (score: number) => string; onClose: () => void }
let uid = 1;

/** Direct : vingt secondes à taper l'écran pour faire monter l'ambiance. Aucune erreur possible. */
export function Direct({ emoji, name, onEnd, onClose }: Props) {
  const [phase, setPhase] = useState<'live' | 'end'>('live');
  const [result, setResult] = useState({ viewers: 0, message: '' });
  // Le direct ne se termine qu'une fois, même si le jeu se redessine pendant qu'il tourne.
  const ended = useRef(false);
  const finish = (energy: number, viewers: number) => {
    if (ended.current) return;
    ended.current = true;
    setResult({ viewers, message: onEnd(scoreOf(energy)) });
    setPhase('end');
  };
  return (
    <div className="arcade live" role="dialog" aria-modal="true" aria-label="Direct">
      {phase === 'live' ? <Show emoji={emoji} name={name} onEnd={finish} onClose={onClose} /> : (
        <>
          <header><h2>Direct terminé</h2><button onClick={onClose}>Fermer</button></header>
          <div className="scene">
            <p className="note">{result.viewers}<small> spectateurs</small></p>
            <p className="gain">{result.message}</p>
            <button className="primary" onClick={onClose}>Revenir au coin</button>
          </div>
        </>
      )}
    </div>
  );
}

function Show({ emoji, name, onEnd, onClose }: { emoji: string; name: string; onEnd: (energy: number, viewers: number) => void; onClose: () => void }) {
  const [left, setLeft] = useState(SECONDS);
  const [energy, setEnergy] = useState(0);
  const [hearts, setHearts] = useState<Heart[]>([]);
  const [chat, setChat] = useState<{ id: number; who: string; text: string }[]>([]);
  const [gift, setGift] = useState<{ id: number; x: number; y: number } | null>(null);
  const started = energy > 0;
  const now = useRef(energy);
  now.current = energy;
  const end = useRef(onEnd);
  end.current = onEnd;
  const viewers = 12 + Math.round(energy * 6.5);

  // Le compte à rebours part au premier tap : on a le temps de comprendre.
  useEffect(() => {
    if (!started) return;
    const from = Date.now();
    const id = setInterval(() => {
      const rest = SECONDS - Math.floor((Date.now() - from) / 1000);
      setLeft(Math.max(0, rest));
      if (rest <= 0) { clearInterval(id); end.current(now.current, 12 + Math.round(now.current * 6.5)); }
    }, 200);
    return () => clearInterval(id);
  }, [started]);
  useEffect(() => {
    if (!started) return;
    const talk = setInterval(() => setChat((c) => [...c, { id: uid++, who: NAMES[roll(NAMES.length)], text: CHAT[roll(CHAT.length)] }].slice(-4)), 750);
    // Un cadeau apparaît de temps en temps et reste là jusqu'au suivant : inutile d'être rapide.
    const present = setInterval(() => setGift({ id: uid++, x: 12 + roll(62), y: 14 + roll(40) }), 4200);
    return () => { clearInterval(talk); clearInterval(present); };
  }, [started]);

  const burst = (x: number, y: number, count: number) => {
    const fresh = Array.from({ length: count }, () => ({ id: uid++, x, y, color: COLORS[roll(4)], drift: roll(90) - 45 }));
    setHearts((h) => [...h, ...fresh].slice(-24));
  };
  const tap = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    burst(e.clientX - box.left, e.clientY - box.top, 1);
    setEnergy((n) => n + 1);
  };
  const take = (e: PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    burst(e.clientX - box.left, e.clientY - box.top, 6);
    setGift(null);
    setEnergy((n) => n + 6);
  };
  const fill = Math.min(100, (energy / FULL) * 100);

  return (
    <div className="stage" role="button" tabIndex={0} aria-label="Taper pour faire monter l’ambiance" onPointerDown={tap} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setEnergy((n) => n + 1); } }}>
      <div className="stagetop"><span className="onair">DIRECT</span><b>{name}</b>{started ? <span>{viewers} spectateurs</span> : <button onPointerDown={(e) => e.stopPropagation()} onClick={onClose}>Fermer</button>}</div>
      <div className="mood-bar"><i style={{ width: `${fill}%` }} /></div>
      <div className="star"><Face id={0} size={132} /><span aria-hidden="true">{emoji}</span></div>
      <p className="hint2">{!started ? 'Tape l’écran pour lancer le direct' : fill >= 100 ? 'Ambiance au maximum !' : `Encore ${left} s, tape !`}</p>
      <ul className="talk" aria-hidden="true">{chat.map((c) => <li key={c.id}><b>{c.who}</b> {c.text}</li>)}</ul>
      {!calm() && hearts.map((h) => <i key={h.id} className="float" aria-hidden="true" style={{ left: h.x, top: h.y, color: h.color, ['--drift' as string]: `${h.drift}px` }} onAnimationEnd={() => setHearts((all) => all.filter((x) => x.id !== h.id))}><svg viewBox="0 0 24 22" width="34" height="31"><path d="M12 21C5 15 1 11 1 6.5 1 3 3.5 1 6.5 1 9 1 11 2.5 12 4.5 13 2.5 15 1 17.5 1 20.5 1 23 3 23 6.5 23 11 19 15 12 21z" fill="currentColor" /></svg></i>)}
      {gift && <button className="gift" style={{ left: `${gift.x}%`, top: `${gift.y}%` }} aria-label="Ouvrir le cadeau" onPointerDown={take}><svg viewBox="0 0 60 60" width="60" height="60" aria-hidden="true"><path d="M8 26h44v28H8z" fill="#e23d32" /><path d="M4 16h52v12H4z" fill="#ff6b5e" /><path d="M25 16h10v38H25z" fill="#f7b916" /><path d="M30 16C18 16 14 4 22 4c6 0 8 6 8 12 0-6 2-12 8-12 8 0 4 12-8 12z" fill="none" stroke="#f7b916" strokeWidth="5" /></svg></button>}
    </div>
  );
}
