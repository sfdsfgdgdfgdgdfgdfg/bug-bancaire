import { useEffect, useRef, useState } from 'react';
import { AdOffer } from './Ads';
import { Face } from './Face';
import { calm, roll, useLoop } from './jeux/outils';
import { aimScore, isOver, newAim, ROUNDS, stepAim, tapAim, type Hit } from './jeux/viseur';

const REACT: Record<Hit, string[]> = {
  parfait: ['ÉNORME', 'j’en prends direct', 'le meilleur', 'je partage'],
  bon: ['trop bien', 'pas mal', 'on est là', 'continue'],
  rate: ['euh…', 'j’ai pas compris', 'gênant', 'bon je vais manger'],
};
const WORD: Record<Hit, string> = { parfait: 'Parfait', bon: 'Bien', rate: 'Raté' };
const NAMES = ['lulu_69', 'momo93', 'Inès', 'sam_bzh', 'Rachid', 'Ophélie', 'Yanis', 'Corinne', 'Théo', 'Fatou', 'marie-jo', 'Bastien'];

interface Props { emoji: string; name: string; hard: number; /** Un nouveau direct est possible tout de suite. */ ready: boolean; onEnd: (score: number) => string; onAgain: () => void; onClose: () => void }

/** Direct : arrêter le curseur dans la zone, douze fois. */
export function Direct({ emoji, name, hard, ready, onEnd, onAgain, onClose }: Props) {
  const [result, setResult] = useState<{ score: number; hits: Hit[]; message: string } | null>(null);
  const ended = useRef(false);
  const finish = (score: number, hits: Hit[]) => {
    if (ended.current) return;
    ended.current = true;
    setResult({ score, hits, message: onEnd(score) });
  };
  const count = (h: Hit) => result?.hits.filter((x) => x === h).length ?? 0;
  return (
    <div className="arcade live" role="dialog" aria-modal="true" aria-label="Direct">
      {!result ? <Show emoji={emoji} name={name} hard={hard} onEnd={finish} onClose={onClose} /> : (
        <>
          <header><h2>Direct terminé</h2><button onClick={onClose}>Fermer</button></header>
          <div className="scene">
            <p className="note">{result.score}<small> / 100</small></p>
            <p>{count('parfait')} parfaits, {count('bon')} bien, {count('rate')} ratés.</p>
            <p className="gain">{result.message}</p>
            <AdOffer place="direct" />
            {ready && <button onClick={onAgain}>Refaire un direct</button>}
            <button className="primary" onClick={onClose}>Revenir au coin</button>
          </div>
        </>
      )}
    </div>
  );
}

function Show({ emoji, name, hard, onEnd, onClose }: { emoji: string; name: string; hard: number; onEnd: (score: number, hits: Hit[]) => void; onClose: () => void }) {
  const x = useRef(newAim(hard, Math.random));
  const [, draw] = useState(0);
  const [started, setStarted] = useState(false);
  const [chat, setChat] = useState<{ id: number; who: string; text: string }[]>([]);
  const seen = useRef(0);
  useLoop((dt) => {
    if (!started || isOver(x.current)) return;
    x.current = stepAim(x.current, Math.min(dt, 0.05), hard, Math.random);
    draw((n) => n + 1);
    if (isOver(x.current)) onEnd(aimScore(x.current), x.current.hits);
  });
  const { pos, zone, width, hits, pause } = x.current;
  // Chaque essai, réussi ou non, fait réagir le public une fois.
  useEffect(() => {
    if (hits.length <= seen.current) return;
    seen.current = hits.length;
    const list = REACT[hits[hits.length - 1]];
    setChat((c) => [...c, { id: hits.length, who: NAMES[roll(NAMES.length)], text: list[roll(list.length)] }].slice(-3));
  }, [hits]);
  const tap = () => { if (!started) { setStarted(true); return; } x.current = tapAim(x.current); draw((n) => n + 1); };
  const last = pause > 0 ? hits[hits.length - 1] : null;
  return (
    <div className="stage" role="button" tabIndex={0} aria-label="Arrêter le curseur" onPointerDown={tap} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tap(); } }}>
      <div className="stagetop"><span className="onair">DIRECT</span><b>{name}</b>{started ? <span>{Math.min(ROUNDS, hits.length + (last ? 0 : 1))} sur {ROUNDS}</span> : <button onPointerDown={(e) => e.stopPropagation()} onClick={onClose}>Fermer</button>}</div>
      <ol className="tries" aria-hidden="true">{Array.from({ length: ROUNDS }, (_, i) => <li key={i} className={hits[i] ?? ''} />)}</ol>
      <div className="star"><div key={calm() ? 0 : hits.length} className={last && last !== 'rate' ? 'bump' : ''}><Face id={0} size={132} /></div><span aria-hidden="true">{emoji}</span></div>
      <p className={`hint2 ${last ?? ''}`} aria-live="polite">{!started ? 'Tape pour commencer' : last ? WORD[last] : 'Tape dans la zone'}</p>
      <div className="aim"><i className="zone" style={{ left: `${zone - width / 2}%`, width: `${width}%` }}><i /></i><i className={`cursor ${last ?? ''}`} style={{ left: `${pos}%` }} /></div>
      {!started ? <p className="how">Le curseur va et vient. Tape quand il passe dans la zone claire. Au centre, c’est parfait. Un seul essai à chaque fois.</p>
        : <ul className="talk" aria-hidden="true">{chat.map((c) => <li key={c.id}><b>{c.who}</b> {c.text}</li>)}</ul>}
    </div>
  );
}
