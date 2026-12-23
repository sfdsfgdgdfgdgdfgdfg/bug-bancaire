import { useState } from 'react';
import { Bar, roll, useCountdown, type GameProps } from './outils';

const COLORS = ['#e23d32', '#f7b916', '#0a8f7a', '#1467d6', '#ff8fc0', '#3b1238', '#ff7a2e', '#b9b4bd'];
const NAMES = ['rouge', 'jaune', 'vert', 'bleu', 'rose', 'violet', 'orange', 'gris'];
/** Essais, longueur du code, couleurs, secondes. */
const LEVELS = [{ tries: 8, size: 4, colors: 6, time: 240 }, { tries: 7, size: 4, colors: 7, time: 150 }, { tries: 7, size: 4, colors: 8, time: 100 }, { tries: 7, size: 5, colors: 8, time: 120 }];

function check(code: number[], guess: number[]) {
  const exact = guess.filter((g, i) => g === code[i]).length;
  const common = COLORS.reduce((n, _, c) => n + Math.min(code.filter((x) => x === c).length, guess.filter((x) => x === c).length), 0);
  return { exact, near: common - exact };
}

export function Code({ tier, onEnd }: GameProps) {
  const L = LEVELS[tier];
  const [code] = useState(() => Array.from({ length: L.size }, () => roll(L.colors)));
  const [rows, setRows] = useState<number[][]>([]);
  const [guess, setGuess] = useState<number[]>([]);
  const [closed, setClosed] = useState(false);
  const won = rows.length > 0 && check(code, rows[rows.length - 1]).exact === L.size;
  const over = closed || won || rows.length >= L.tries;
  const lose = (all: number[][]) => Math.round((36 / L.size) * Math.max(0, ...all.map((g) => check(code, g).exact)));
  const { left } = useCountdown(L.time, () => { if (over) return; setClosed(true); setTimeout(() => onEnd(lose(rows)), 1200); });
  const submit = () => {
    const next = [...rows, guess];
    setRows(next);
    setGuess([]);
    const found = check(code, guess).exact === L.size;
    // Trouver au dernier essai vaut 50, chaque essai gardé en réserve ajoute 13.
    if (found || next.length >= L.tries) setTimeout(() => onEnd(found ? Math.min(100, 50 + 13 * (L.tries - next.length)) : lose(next)), 1200);
  };
  const dot = (c: number | undefined, i: number) => <i key={i} style={{ background: c === undefined ? undefined : COLORS[c] }} className={c === undefined ? 'empty' : ''} aria-label={c === undefined ? 'vide' : NAMES[c]} />;
  return (
    <div className="code">
      <Bar left={left} total={L.time} score={`${L.tries - rows.length} essais`} />
      <ol>
        {Array.from({ length: L.tries }, (_, k) => {
          const row = rows[k]; const r = row && check(code, row);
          return <li key={k} className={k === rows.length && !over ? 'now' : ''}><span>{Array.from({ length: L.size }, (_, i) => dot(row ? row[i] : k === rows.length ? guess[i] : undefined, i))}</span><small>{r ? `${r.exact} bien placé${r.exact > 1 ? 's' : ''}, ${r.near} mal placé${r.near > 1 ? 's' : ''}` : ''}</small></li>;
        })}
      </ol>
      {over ? <p className="verdict">{won ? 'Ouvert.' : <>C’était {code.map((c) => NAMES[c]).join(', ')}.</>}</p> : <>
        <div className="palette" style={{ gridTemplateColumns: `repeat(${L.colors}, 1fr)` }}>{COLORS.slice(0, L.colors).map((c, i) => <button key={c} style={{ background: c }} aria-label={NAMES[i]} disabled={guess.length >= L.size} onClick={() => setGuess([...guess, i])} />)}</div>
        <div className="duo"><button disabled={!guess.length} onClick={() => setGuess(guess.slice(0, -1))}>Effacer</button><button className="primary" disabled={guess.length < L.size} onClick={submit}>Essayer</button></div>
      </>}
    </div>
  );
}
