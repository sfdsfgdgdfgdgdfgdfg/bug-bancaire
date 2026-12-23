import { useRef, useState } from 'react';
import { Bar, cap, roll, useCountdown, type GameProps } from './outils';

type Flaw = 'nom' | 'numero' | 'feuille' | 'sourire' | 'valeur' | null;
interface Note { value: number; serial: string; flaw: Flaw; id: number }
const COLORS: Record<number, [string, string]> = { 10: ['#ffb3a8', '#c22b22'], 20: ['#a9d8f5', '#0b5c8a'], 50: ['#ffd98a', '#a85f00'], 100: ['#b9e8c4', '#0a6b3f'] };
const WHY: Record<Exclude<Flaw, null>, string> = { nom: 'le nom est mal écrit', numero: 'les deux numéros diffèrent', feuille: 'la feuille est verte', sourire: 'le portrait boude', valeur: 'les deux valeurs diffèrent' };

let nextId = 1;
function draw(n: number): Note {
  const flaws: Flaw[] = n < 4 ? ['feuille', 'sourire', 'nom'] : ['feuille', 'sourire', 'nom', 'numero', 'valeur'];
  return { value: [10, 20, 50, 100][roll(4)], serial: `M${1000 + roll(9000)}`, flaw: Math.random() < 0.5 ? null : flaws[roll(flaws.length)], id: nextId++ };
}
const shift = (serial: string) => { const i = 1 + roll(4); return serial.slice(0, i) + ((Number(serial[i]) + 3) % 10) + serial.slice(i + 1); };

function Bill({ note }: { note: Note }) {
  const [light, dark] = COLORS[note.value];
  const [second] = useState(() => (note.flaw === 'numero' ? shift(note.serial) : note.serial));
  const other = note.flaw === 'valeur' ? (note.value === 10 ? 100 : 10) : note.value;
  return (
    <svg className="billet" viewBox="0 0 320 170" role="img" aria-label={`Billet de ${note.value}`}>
      <rect width="320" height="170" rx="8" fill={light} /><path d="M0 120c60-40 110 30 180-10s90-20 140-50v102a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z" fill={dark} opacity=".16" />
      <rect x="9" y="9" width="302" height="152" rx="4" fill="none" stroke={dark} strokeWidth="2" />
      <text x="22" y="48" fontSize="36" fontWeight="800" fill={dark}>{note.value}</text><text x="298" y="150" fontSize="36" fontWeight="800" textAnchor="end" fill={dark}>{other}</text>
      <text x="162" y="30" fontSize="13.5" fontWeight="700" textAnchor="middle" fill={dark}>{note.flaw === 'nom' ? 'BANQUE MIRABELE' : 'BANQUE MIRABELLE'}</text>
      <text x="22" y="150" fontSize="17" fontWeight="600" fill={dark}>{note.serial}</text><text x="298" y="40" fontSize="17" fontWeight="600" textAnchor="end" fill={dark}>{second}</text>
      <circle cx="160" cy="98" r="42" fill="#fff" opacity=".75" /><circle cx="160" cy="102" r="28" fill="#f7b916" /><path d="M160 130a28 28 0 0 0 25-41c0 20-15 34-37 38z" fill="#dd9200" />
      <path d="M161 76c0-11 9-17 22-17 0 12-9 17-22 17z" fill={note.flaw === 'feuille' ? '#5aa845' : '#ff6b5e'} />
      <circle cx="151" cy="98" r="3.5" fill="#2b0c29" /><circle cx="169" cy="98" r="3.5" fill="#2b0c29" /><path d={note.flaw === 'sourire' ? 'M149 115q11-10 22 0' : 'M149 109q11 11 22 0'} fill="none" stroke="#2b0c29" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Billets({ onEnd }: GameProps) {
  const [count, setCount] = useState(0);
  const [note, setNote] = useState(() => draw(0));
  const [last, setLast] = useState<{ ok: boolean; text: string } | null>(null);
  const points = useRef(0);
  const { left } = useCountdown(35, () => onEnd(cap(points.current)));
  const answer = (real: boolean) => {
    if (left <= 0) return;
    const ok = real === !note.flaw;
    points.current = Math.max(0, points.current + (ok ? 5.5 : -9));
    setLast({ ok, text: ok ? 'Bien vu.' : note.flaw ? `C’était un faux : ${WHY[note.flaw]}.` : 'Il était vrai.' });
    setCount(count + 1);
    setNote(draw(count + 1));
  };
  return (
    <>
      <Bar left={left} total={35} score={cap(points.current)} />
      <Bill key={note.id} note={note} />
      <p className={`verdict ${last ? (last.ok ? 'up' : 'down') : ''}`} aria-live="polite">{last?.text ?? 'Un vrai billet sourit, a une feuille corail et deux numéros identiques.'}</p>
      <div className="duo"><button className="danger" onClick={() => answer(false)}>Faux</button><button className="vrai" onClick={() => answer(true)}>Vrai</button></div>
    </>
  );
}
