import type { ReactNode } from 'react';

interface Look { kind: string; cond: number; up: Record<string, number>; lit?: boolean; busy?: boolean }
interface Shape { x: number; w: number; top: number; floors: number; cols: number; wall: string; shade: string; roof: 'pente' | 'plat' | 'mansarde' | 'creneaux'; color: string }
const SHAPES: Record<string, Shape> = {
  chambre: { x: 118, w: 84, top: 66, floors: 3, cols: 2, wall: '#e9dcc4', shade: '#d3c3a6', roof: 'mansarde', color: '#5b6b7f' },
  studio: { x: 104, w: 112, top: 78, floors: 3, cols: 3, wall: '#f2c9a5', shade: '#dcae86', roof: 'plat', color: '#8a5a3c' },
  deux: { x: 96, w: 128, top: 60, floors: 4, cols: 3, wall: '#e8a08a', shade: '#cf8570', roof: 'plat', color: '#6d3a31' },
  maison: { x: 100, w: 120, top: 104, floors: 2, cols: 3, wall: '#f4ead6', shade: '#dfd1b5', roof: 'pente', color: '#b5482f' },
  loft: { x: 78, w: 164, top: 92, floors: 2, cols: 4, wall: '#b9654a', shade: '#9d5139', roof: 'plat', color: '#3c3f45' },
  villa: { x: 82, w: 156, top: 114, floors: 2, cols: 4, wall: '#fbf7ee', shade: '#e2dccd', roof: 'plat', color: '#d98b4a' },
  immeuble: { x: 86, w: 148, top: 36, floors: 5, cols: 4, wall: '#dcd7cb', shade: '#c3bcab', roof: 'mansarde', color: '#4d5b6d' },
  hotel: { x: 70, w: 180, top: 74, floors: 3, cols: 5, wall: '#efe3c8', shade: '#d7c8a5', roof: 'mansarde', color: '#46566b' },
  chateau: { x: 82, w: 156, top: 90, floors: 2, cols: 4, wall: '#d9d2c3', shade: '#bfb6a3', roof: 'creneaux', color: '#3f5a87' },
  tour: { x: 112, w: 96, top: 14, floors: 9, cols: 4, wall: '#6f9fc4', shade: '#5784a8', roof: 'plat', color: '#2f4a63' },
};
const GROUND = 176;

/** Le bien vu de la rue. Chaque amélioration se voit : fenêtres, balcons, jardin, piscine, panneaux. */
export function HomeArt({ kind, cond, up, lit, busy }: Look) {
  const b = SHAPES[kind];
  const has = (id: string) => up[id] ?? 0;
  const floor = (GROUND - b.top) / b.floors;
  const step = b.w / b.cols;
  const ww = Math.min(20, step * 0.52); const wh = Math.min(24, floor * 0.56);
  const mid = b.x + b.w / 2;
  const windows: ReactNode[] = [];
  for (let f = 0; f < b.floors; f++) for (let c = 0; c < b.cols; c++) {
    if (f === b.floors - 1 && c === Math.floor(b.cols / 2)) continue;
    const x = b.x + step * c + (step - ww) / 2; const y = b.top + floor * f + (floor - wh) / 2;
    const on = lit && (f * 3 + c * 5) % 4 !== 0;
    windows.push(<g key={`${f}-${c}`}>
      <rect x={x - 2} y={y - 2} width={ww + 4} height={wh + 4} fill={has('isolation') ? '#fff' : b.shade} />
      <rect x={x} y={y} width={ww} height={wh} fill={on ? '#ffe08a' : '#7fb3cc'} />
      {has('isolation') > 1 && <path d={`M${x + ww / 2} ${y}v${wh}`} stroke="#fff" strokeWidth="2" />}
      {has('deco') > 0 && <path d={`M${x} ${y}h${ww}l-3 6h${6 - ww}z`} fill={['#d6402b', '#1746d1', '#0f8a5f'][has('deco') - 1]} />}
      {has('balcon') > 0 && f < b.floors - 1 && <path d={`M${x - 5} ${y + wh + 1}h${ww + 10}M${x - 4} ${y + wh - 7}h${ww + 8}M${x - 4} ${y + wh - 7}v8M${x + ww / 2} ${y + wh - 7}v8M${x + ww + 4} ${y + wh - 7}v8`} stroke="#22262e" strokeWidth="1.8" fill="none" />}
    </g>);
  }
  return (
    <svg className="homeart" viewBox="0 0 320 200" aria-hidden="true">
      <path d="M0 0h320v200H0z" fill="#cfe8f3" /><circle cx="276" cy="36" r="16" fill="#ffe08a" />
      <path d="M0 150q60-34 120-8t110-10 90 12v60H0z" fill="#a9cdb4" />
      <path d={`M0 ${GROUND}h320v24H0z`} fill={has('jardin') ? '#6fae63' : '#b9b4aa'} />
      {has('jardin') > 0 && [22, 50, 288].concat(has('jardin') > 1 ? [262, 306] : []).map((x, i) => <g key={x}><path d={`M${x} ${GROUND + 4}v-22`} stroke="#7a4f2c" strokeWidth="5" /><circle cx={x} cy={GROUND - 30} r={i % 2 ? 14 : 18} fill={i % 2 ? '#3f8f52' : '#54a45c'} /></g>)}
      {kind === 'chateau' && [b.x - 22, b.x + b.w - 8].map((x) => <g key={x}><path d={`M${x} 64h30v${GROUND - 64}h-30z`} fill={b.shade} /><path d={`M${x - 4} 66l19-${has('tours') ? 44 : 18} 19 ${has('tours') ? 44 : 18}z`} fill={b.color} />{has('tours') > 0 && <path d={`M${x + 15} 22v-14l12 5-12 5`} fill="#d6402b" stroke="#22262e" strokeWidth="1.5" />}</g>)}
      <path d={`M${b.x} ${b.top}h${b.w}v${GROUND - b.top}h${-b.w}z`} fill={b.wall} /><path d={`M${b.x + b.w - 12} ${b.top}h12v${GROUND - b.top}h-12z`} fill={b.shade} />
      {b.roof === 'pente' && <path d={`M${b.x - 10} ${b.top + 2}L${mid} ${b.top - 48}L${b.x + b.w + 10} ${b.top + 2}z`} fill={b.color} />}
      {b.roof === 'mansarde' && <path d={`M${b.x - 4} ${b.top + 1}l10-26h${b.w - 12}l10 26z`} fill={b.color} />}
      {b.roof === 'plat' && <path d={`M${b.x - 5} ${b.top - 8}h${b.w + 10}v10h${-b.w - 10}z`} fill={b.color} />}
      {b.roof === 'creneaux' && <path d={`M${b.x} ${b.top + 1}v-14h16v7h16v-7h16v7h16v-7h16v7h16v-7h16v7h16v-7h28v14z`} fill={b.shade} />}
      {has('solaire') > 0 && Array.from({ length: has('solaire') * 2 }, (_, i) => { const y = b.roof === 'pente' ? b.top - 14 : b.roof === 'plat' ? b.top - 11 : b.top - 26; return <path key={i} d={`M${mid - has('solaire') * 22 + i * 22} ${y}l5-13h16l-5 13z`} fill="#1d3f7a" stroke="#8fb4e8" strokeWidth="1.5" />; })}
      {has('toit') > 0 && <g><path d={`M${b.x + 8} ${b.top - 9}v-9M${b.x + b.w - 8} ${b.top - 9}v-9M${b.x + 8} ${b.top - 16}h${b.w - 16}`} stroke="#ffd24a" strokeWidth="3" fill="none" /></g>}
      {windows}
      <path d={`M${b.x + step * Math.floor(b.cols / 2) + step / 2 - 9} ${GROUND}v-28h18v28z`} fill={has('bain') + has('cuisine') > 2 ? '#1746d1' : '#6d4a33'} />
      {has('ascenseur') > 0 && <g><path d={`M${b.x + b.w} ${b.top + 4}h16v${GROUND - b.top - 4}h-16z`} fill="#dcecf5" stroke="#5784a8" strokeWidth="2" /><path d={`M${b.x + b.w + 3} ${b.top + 40}h10v16h-10z`} fill="#22262e" /></g>}
      {has('piscine') > 0 && <g><ellipse cx="52" cy="187" rx="42" ry="9" fill="#f4ead6" /><ellipse cx="52" cy="187" rx="36" ry="6.5" fill="#35b6dd" /></g>}
      {cond < 55 && <path d={`M${b.x + 10} ${b.top + 12}l8 12-6 9 9 13M${b.x + b.w - 26} ${GROUND - 12}l-7-13 6-9`} fill="none" stroke="#5a4a3e" strokeWidth="2" />}
      {cond < 35 && <path d={`M${b.x + b.w * 0.6} ${GROUND}l6-14 14 5 10-7 6 16z`} fill={b.shade} opacity=".8" />}
      {busy && <path d={`M${b.x - 8} ${GROUND}V${b.top}M${b.x + b.w + 8} ${GROUND}V${b.top}M${b.x - 8} ${b.top + 10}h${b.w + 16}M${b.x - 8} ${(b.top + GROUND) / 2}h${b.w + 16}M${b.x - 8} ${GROUND}L${b.x + b.w + 8} ${(b.top + GROUND) / 2}`} stroke="#d98500" strokeWidth="4" fill="none" />}
    </svg>
  );
}
