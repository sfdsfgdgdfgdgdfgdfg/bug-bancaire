import type { ReactNode } from 'react';
import { Face } from './Face';

export type Table = 'fusee' | 'mines' | 'plinko' | 'course' | 'slots' | 'roulette' | 'blackjack';
const Pic = ({ bg, wide, children }: { bg: string; wide?: boolean; children: ReactNode }) => <svg viewBox={wide ? '0 0 340 120' : '0 0 164 100'} aria-hidden="true"><rect width="340" height="120" fill={bg} />{children}</svg>;
const Fruit = ({ x, y, r }: { x: number; y: number; r: number }) => <g transform={`translate(${x} ${y}) scale(${r / 22})`}><circle r="22" fill="#f7b916" /><path d="M0-21c-8 10-8 31-1 42" fill="none" stroke="#c98400" strokeWidth="2.5" /><path d="M1-21c0-9 8-14 19-14 0 10-8 14-19 14z" fill="#ff6b5e" /></g>;
const RED = '#c22b22'; const NIGHT = '#14051f';

/** Un dessin par jeu, pour les reconnaître sans lire. */
export function GameArt({ id }: { id: Table }) {
  switch (id) {
    case 'fusee': return <Pic bg={NIGHT} wide>
      {[[30, 24], [92, 60], [150, 18], [204, 44], [300, 92], [322, 26], [60, 98]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.8" fill="#fff" />)}
      <path d="M0 118C120 116 206 96 262 46" fill="none" stroke="#f7b916" strokeWidth="5" strokeLinecap="round" />
      <g transform="translate(272 38) rotate(48)"><path d="M-9 24l9 22 9-22z" fill="#ff7a2e" /><path d="M0-32c13 11 15 34 10 54h-20c-5-20-3-43 10-54z" fill="#fff" /><path d="M0-32c5 4 8 10 10 16h-20c2-6 5-12 10-16z" fill="#ff6b5e" /><circle cy="-2" r="5.5" fill="#14051f" /><path d="M-11 6l-10 18 11-3zM11 6l10 18-11-3z" fill="#ff6b5e" /></g></Pic>;
    case 'mines': return <Pic bg="#2b303b">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={12 + (i % 4) * 36} y={14 + Math.floor(i / 4) * 37} width="32" height="33" fill={i === 1 || i === 4 ? '#08764f' : i === 6 ? RED : '#4a5674'} />)}
      <path d="M57 30l5 6 9-11M21 67l5 6 9-11" fill="none" stroke="#fff" strokeWidth="4" /><circle cx="100" cy="69" r="9" fill={NIGHT} /><path d="M106 62l6-7" stroke={NIGHT} strokeWidth="4" /><circle cx="113" cy="54" r="3" fill="#ffd24a" /></Pic>;
    case 'plinko': return <Pic bg="#14161c">{[3, 4, 5, 6].flatMap((n, r) => Array.from({ length: n }, (_, i) => <circle key={`${r}${i}`} cx={82 + (i - (n - 1) / 2) * 24} cy={18 + r * 17} r="2.6" fill="#8b8b86" />))}{[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={3 + i * 23} y="83" width="20" height="17" fill={i === 0 || i === 6 ? '#f7b916' : '#4a5674'} />)}<circle cx="106" cy="43" r="7.5" fill="#ff6b5e" /></Pic>;
    case 'course': return <Pic bg="#8fd4f5"><rect y="70" width="164" height="30" fill="#c9683f" /><path d="M0 85h164" stroke="#fff" strokeWidth="2" strokeDasharray="10 7" />{[[104, 60, '#6d7fa3'], [42, 70, '#5b3a8c']].map(([x, y, c]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M-6 16l-4 12M6 16l6 10" stroke="#ff7a2e" strokeWidth="3" /><path d="M-32 2l14-8C-8-16 10-14 14-22c2-10 16-10 17 0l8 4-8 3C30 6 18 18 0 18c-10 0-16-6-18-10z" fill={String(c)} /><path d="M-14 0c8-6 18-4 24 2-6 10-18 10-24-2z" fill="#0003" /><circle cx="24" cy="-23" r="2.4" fill="#fff" /></g>)}</Pic>;
    case 'slots': return <Pic bg="#7d1a22"><rect x="12" y="20" width="140" height="60" fill="#dd9200" />{[0, 1, 2].map((i) => <rect key={i} x={18 + i * 44} y="26" width="40" height="48" fill="#fff" />)}{[26, 114].map((x) => <path key={x} d={`M${x} 34h24v7c-6 8-9 15-9 25h-10c0-9 4-16 10-23h-15z`} fill={RED} />)}<Fruit x={82} y={53} r={12} /></Pic>;
    case 'roulette': return <Pic bg="#0a5c3e"><circle cx="82" cy="62" r="54" fill="#b97a3c" />{Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; const b = a + Math.PI / 8; return <path key={i} d={`M82 62L${82 + 47 * Math.cos(a)} ${62 + 47 * Math.sin(a)}A47 47 0 0 1 ${82 + 47 * Math.cos(b)} ${62 + 47 * Math.sin(b)}z`} fill={i % 2 ? RED : NIGHT} />; })}<circle cx="82" cy="62" r="25" fill="#b97a3c" /><circle cx="82" cy="62" r="8" fill="#f7b916" /><circle cx="112" cy="37" r="5" fill="#fff" /></Pic>;
    case 'blackjack': return <Pic bg="#0a5c3e"><g transform="translate(64 56) rotate(-10)"><rect x="-23" y="-33" width="46" height="66" fill="#fff" /><path d="M0 20L-14 3c-4-9 8-15 14-6 6-9 18-3 14 6z" fill={RED} /><path d="M-18-17l4-11 4 11M-17-21h6" stroke={RED} strokeWidth="2.5" fill="none" /></g><g transform="translate(102 58) rotate(9)"><rect x="-23" y="-33" width="46" height="66" fill="#fff" stroke="#cfcfca" /><path d="M0-14l13 17c4 9-7 11-11 5l2 9h-8l2-9c-4 6-15 4-11-5z" fill={NIGHT} /><path d="M-17-16v-13h5a3.5 3.5 0 0 1 0 7h-5M-12-22l5 6" stroke={NIGHT} strokeWidth="2.5" fill="none" /></g></Pic>;
  }
}

/** Les quatre façons de jouer, en image. */
export function ModeArt({ id }: { id: 'semaine' | 'rapide' | 'infini' | 'code' }) {
  if (id === 'infini') return <span className="modeart faces"><Face id={3} size={44} /><Face id={7} size={44} /></span>;
  return (
    <svg className="modeart" viewBox="0 0 72 72" aria-hidden="true">
      {id === 'semaine' && <><rect width="72" height="72" fill="#cdeefa" /><rect x="11" y="13" width="50" height="48" fill="#fff" /><rect x="11" y="13" width="50" height="13" fill="#d6402b" />{[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={16 + (i % 4) * 11} y={32 + Math.floor(i / 4) * 13} width="8" height="9" fill={i === 6 ? '#f7b916' : '#cfcfca'} />)}</>}
      {id === 'rapide' && <><rect width="72" height="72" fill="#ffd9d3" /><path d="M36 9v9M28 8h16" stroke="#111" strokeWidth="5" /><circle cx="36" cy="40" r="23" fill="#fff" stroke="#111" strokeWidth="4" /><path d="M36 40V21a19 19 0 0 1 16 29z" fill="#f7b916" /><path d="M36 40V24" stroke="#111" strokeWidth="4" strokeLinecap="round" /></>}
      {id === 'code' && <><rect width="72" height="72" fill="#dff1e8" /><circle cx="25" cy="36" r="12" fill="none" stroke="#08764f" strokeWidth="7" /><path d="M37 36h26M52 36v11M61 36v9" stroke="#08764f" strokeWidth="7" /></>}
    </svg>
  );
}
