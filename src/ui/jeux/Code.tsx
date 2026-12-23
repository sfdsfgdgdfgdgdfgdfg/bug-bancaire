import { useState } from 'react';
import { roll, type GameProps } from './outils';

const COLORS = ['#e23d32', '#f7b916', '#0a8f7a', '#1467d6', '#ff8fc0', '#3b1238'];
const NAMES = ['rouge', 'jaune', 'vert', 'bleu', 'rose', 'violet'];
const TRIES = 7;

function check(code: number[], guess: number[]) {
  const exact = guess.filter((g, i) => g === code[i]).length;
  const common = COLORS.reduce((n, _, c) => n + Math.min(code.filter((x) => x === c).length, guess.filter((x) => x === c).length), 0);
  return { exact, near: common - exact };
}

export function Code({ onEnd }: GameProps) {
  const [code] = useState(() => Array.from({ length: 4 }, () => roll(6)));
  const [rows, setRows] = useState<number[][]>([]);
  const [guess, setGuess] = useState<number[]>([]);
  const won = rows.length > 0 && check(code, rows[rows.length - 1]).exact === 4;
  const over = won || rows.length >= TRIES;
  const submit = () => {
    const next = [...rows, guess];
    setRows(next);
    setGuess([]);
    const r = check(code, guess);
    if (r.exact === 4 || next.length >= TRIES) setTimeout(() => onEnd(r.exact === 4 ? [100, 100, 100, 92, 80, 68, 56][next.length - 1] : 8 * Math.max(...next.map((g) => check(code, g).exact))), 1100);
  };
  const dot = (c: number | undefined, i: number) => <i key={i} style={{ background: c === undefined ? undefined : COLORS[c] }} className={c === undefined ? 'empty' : ''} aria-label={c === undefined ? 'vide' : NAMES[c]} />;
  return (
    <div className="code">
      <ol>
        {Array.from({ length: TRIES }, (_, k) => {
          const row = rows[k]; const r = row && check(code, row);
          return <li key={k} className={k === rows.length && !over ? 'now' : ''}><span>{Array.from({ length: 4 }, (_, i) => dot(row ? row[i] : k === rows.length ? guess[i] : undefined, i))}</span><small>{r ? `${r.exact} bien placé${r.exact > 1 ? 's' : ''}, ${r.near} mal placé${r.near > 1 ? 's' : ''}` : ''}</small></li>;
        })}
      </ol>
      {over ? <p className="verdict">{won ? 'Le coffre s’ouvre !' : <>C’était {code.map((c) => NAMES[c]).join(', ')}.</>}</p> : <>
        <div className="palette">{COLORS.map((c, i) => <button key={c} style={{ background: c }} aria-label={NAMES[i]} disabled={guess.length >= 4} onClick={() => setGuess([...guess, i])} />)}</div>
        <div className="duo"><button disabled={!guess.length} onClick={() => setGuess(guess.slice(0, -1))}>Effacer</button><button className="primary" disabled={guess.length < 4} onClick={submit}>Essayer</button></div>
      </>}
    </div>
  );
}
