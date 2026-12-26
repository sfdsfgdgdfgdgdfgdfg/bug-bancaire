import { useEffect, useRef, useState } from 'react';
import { Face } from './Face';
import { calm, roll, useLoop } from './jeux/outils';
import { insideZone, LIVE_SECONDS, liveScore, newLive, stepLive, tapLive } from './jeux/rythme';

const GOOD = ['trop bien', 'j’en prends', 'on est là', 'encore', 'j’achète', 'énorme', 'continue', 'ma mère regarde'];
const LOW = ['ça s’endort là', 'allô ?', 'y a quelqu’un ?', 'bon je vais manger'];
const HIGH = ['doucement !!', 'ça crie trop', 'on comprend rien', 'calme-toi', 'mes oreilles'];
const NAMES = ['lulu_69', 'momo93', 'Inès', 'sam_bzh', 'Rachid', 'Ophélie', 'Yanis', 'Corinne', 'Théo', 'Fatou', 'marie-jo', 'Bastien'];

interface Props { emoji: string; name: string; hard: number; onEnd: (score: number) => string; onClose: () => void }
let uid = 1;

/** Direct : garder l'ambiance dans la zone, en tapant ni trop ni trop peu. */
export function Direct({ emoji, name, hard, onEnd, onClose }: Props) {
  const [result, setResult] = useState<{ score: number; message: string } | null>(null);
  const ended = useRef(false);
  const finish = (score: number) => {
    if (ended.current) return;
    ended.current = true;
    setResult({ score, message: onEnd(score) });
  };
  return (
    <div className="arcade live" role="dialog" aria-modal="true" aria-label="Direct">
      {!result ? <Show emoji={emoji} name={name} hard={hard} onEnd={finish} onClose={onClose} /> : (
        <>
          <header><h2>Direct terminé</h2><button onClick={onClose}>Fermer</button></header>
          <div className="scene">
            <p className="note">{result.score}<small> / 100</small></p>
            <p>{result.score < 35 ? 'Le public a décroché.' : result.score < 65 ? 'Direct correct, mais irrégulier.' : result.score < 90 ? 'Bon direct.' : 'Direct parfait.'}</p>
            <p className="gain">{result.message}</p>
            <p className="quiet">Le rythme change sans arrêt : suis la zone claire, sans la dépasser.</p>
            <button className="primary" onClick={onClose}>Revenir au coin</button>
          </div>
        </>
      )}
    </div>
  );
}

function Show({ emoji, name, hard, onEnd, onClose }: Omit<Props, 'onEnd'> & { onEnd: (score: number) => void }) {
  const x = useRef(newLive(hard));
  const [, draw] = useState(0);
  const [started, setStarted] = useState(false);
  const [chat, setChat] = useState<{ id: number; who: string; text: string }[]>([]);
  const [beat, setBeat] = useState(0);
  useLoop((dt) => {
    if (!started) return;
    x.current = stepLive(x.current, Math.min(dt, 0.1), Math.random);
    draw((n) => n + 1);
    if (x.current.time >= LIVE_SECONDS) onEnd(liveScore(x.current));
  });
  useEffect(() => {
    if (!started) return;
    const id = setInterval(() => {
      const { level, zone } = x.current;
      const list = insideZone(x.current) ? GOOD : level < zone ? LOW : HIGH;
      setChat((c) => [...c, { id: uid++, who: NAMES[roll(NAMES.length)], text: list[roll(list.length)] }].slice(-3));
    }, 1100);
    return () => clearInterval(id);
  }, [started]);
  const tap = () => { if (!started) setStarted(true); x.current = tapLive(x.current); setBeat((n) => n + 1); draw((n) => n + 1); };

  const { level, zone, width, time } = x.current;
  const good = insideZone(x.current);
  const word = !started ? 'Tape pour commencer' : good ? 'Parfait, tiens ce rythme' : level < zone ? 'Plus vite' : 'Moins vite';
  const bottom = Math.max(0, zone - width / 2);
  return (
    <div className="stage" role="button" tabIndex={0} aria-label="Taper pour faire monter l’ambiance" onPointerDown={tap} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tap(); } }}>
      <div className="stagetop"><span className="onair">DIRECT</span><b>{name}</b>{started ? <span>{Math.max(0, Math.ceil(LIVE_SECONDS - time))} s</span> : <button onPointerDown={(e) => e.stopPropagation()} onClick={onClose}>Fermer</button>}</div>
      <div className="rhythm">
        <div className="meter" role="img" aria-label="Ambiance"><i className="zone" style={{ bottom: `${bottom}%`, height: `${Math.min(100, zone + width / 2) - bottom}%` }} /><i className={`now ${started ? (good ? 'in' : 'out') : ''}`} style={{ bottom: `${level}%` }} /></div>
        <div className="star">
          <div key={calm() ? 0 : beat} className={beat ? 'bump' : ''}><Face id={0} size={132} /></div><span aria-hidden="true">{emoji}</span>
        </div>
      </div>
      <p className={`hint2 ${started && !good ? 'warn' : ''}`} aria-live="polite">{word}</p>
      {!started ? <p className="how">Chaque tap fait monter le trait. Garde-le dans la zone claire, qui bouge. Taper trop vite, c’est raté aussi.</p>
        : <ul className="talk" aria-hidden="true">{chat.map((c) => <li key={c.id}><b>{c.who}</b> {c.text}</li>)}</ul>}
    </div>
  );
}
