import { useRef, useState } from 'react';
import { Face } from './Face';
import { cap, roll, useCountdown, useLoop } from './jeux/outils';
import { Bar } from './jeux/outils';

const GOOD = ['trop bien le coin', 'j’en ai pris 20', 'tu réponds aux questions ?', 'salut depuis Lyon', 'mon frère est dedans aussi', 'c’est quoi le plan ?', 'j’adore le nom', 'allez on monte', 'je découvre, sympa', 'tu lis le chat ?', 'ma mère te regarde', 'franchement propre'];
const BAD = ['GAGNE 500€ ICI > bit.gain', 'donne ton mot de passe', 'c’est un voleur, partez tous', 'envoie 1 jeton, je t’en rends 10', 'FOLLOW MOI JE SUIS LE VRAI', 'cliquez vite avant fermeture', 'je vends des comptes piratés', 'il est nul ferme ton live', 'vire l’argent sur ce compte', 'code promo 100% gratuit'];
const NAMES = ['lulu', 'momo93', 'Inès', 'sam_bzh', 'Rachid', 'Ophélie', 'dylan', 'Yanis', 'Corinne', 'Théo', 'xX_Z_Xx', 'gégé'];
interface Line { id: number; who: string; text: string; bad: boolean; until: number }
let uid = 1;

/** Un direct de 30 secondes : modérer le salon sans virer les fans. */
export function Direct({ emoji, onEnd, onClose }: { emoji: string; onEnd: (score: number) => string; onClose: () => void }) {
  const [phase, setPhase] = useState<'intro' | 'live' | 'end'>('intro');
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState('');
  return (
    <div className="arcade live" role="dialog" aria-modal="true" aria-label="Direct">
      <header><h2>En direct</h2>{phase !== 'live' && <button onClick={onClose}>Fermer</button>}</header>
      <div className="scene">
        {phase === 'intro' && <><p>30 secondes face à ton public. Tape les arnaques et les insultes pour les virer avant qu’elles sortent de l’écran. Laisse les fans parler.</p><button className="primary" onClick={() => setPhase('live')}>Passer en direct</button></>}
        {phase === 'live' && <Stream emoji={emoji} onEnd={(n) => { setScore(n); setMessage(onEnd(n)); setPhase('end'); }} />}
        {phase === 'end' && <><p className="note">{score}<small> / 100</small></p><p className="gain">{message}</p><button className="primary" onClick={onClose}>Revenir au coin</button></>}
      </div>
    </div>
  );
}

function Stream({ emoji, onEnd }: { emoji: string; onEnd: (score: number) => void }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [viewers, setViewers] = useState(40);
  const tally = useRef({ bad: 0, caught: 0, wrong: 0 });
  const next = useRef(0.3);
  const { left } = useCountdown(30, () => { const t = tally.current; onEnd(cap((100 * t.caught) / Math.max(1, t.bad) - t.wrong * 9)); });
  useLoop((_, t) => {
    if (left <= 0) return;
    const add = t >= next.current && t < 28.5;
    if (add) next.current = t + Math.max(0.45, 0.95 - t * 0.018);
    if (!add && !lines.some((l) => t > l.until)) return;
    const kept = lines.filter((l) => {
      if (t <= l.until) return true;
      if (l.bad) { tally.current.bad++; setViewers((v) => Math.max(5, v - 9)); }
      return false;
    });
    if (add) { const bad = Math.random() < 0.42; kept.push({ id: uid++, who: NAMES[roll(NAMES.length)], text: bad ? BAD[roll(BAD.length)] : GOOD[roll(GOOD.length)], bad, until: t + Math.max(2, 3.4 - t * 0.04) }); if (!bad) setViewers((v) => v + 2 + roll(4)); }
    setLines(kept.slice(-7));
    for (const l of kept.slice(0, -7)) if (l.bad) tally.current.bad++;
  });
  const tap = (l: Line) => {
    if (left <= 0) return;
    if (l.bad) { tally.current.bad++; tally.current.caught++; } else { tally.current.wrong++; setViewers((v) => Math.max(5, v - 14)); }
    setLines(lines.filter((x) => x !== l));
  };
  return (
    <>
      <Bar left={left} total={30} score={`${viewers} spectateurs`} />
      <div className="cam"><Face id={0} size={96} /><span>{emoji}</span></div>
      <ul className="chat">{lines.map((l) => <li key={l.id}><button onPointerDown={() => tap(l)} onKeyDown={(e) => e.key === 'Enter' && tap(l)}><b>{l.who}</b> {l.text}</button></li>)}</ul>
    </>
  );
}
