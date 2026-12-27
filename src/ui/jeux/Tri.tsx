import { useRef, useState } from 'react';
import { Bar, cap, useCountdown, useLoop, type GameProps } from './outils';
import { isRight, newParcel, RULES, TRI } from './regles';

/** Envoyer chaque colis du bon côté, alors que la consigne change. */
export function Tri({ tier, onEnd }: GameProps) {
  const L = TRI[tier];
  const [parcel, setParcel] = useState(() => newParcel(tier));
  const [rule, setRule] = useState(0);
  const [count, setCount] = useState(0);
  const [last, setLast] = useState<{ ok: boolean; text: string } | null>(null);
  const points = useRef(0);
  const age = useRef(0);
  const [wait, setWait] = useState(1);
  const { left } = useCountdown(35, () => onEnd(cap(points.current)));
  const next = (ok: boolean, text: string) => {
    points.current = Math.max(0, points.current + (100 / L.goal) * (ok ? 1 : -1.3));
    const n = count + 1;
    const turned = n % L.every === 0;
    if (turned) setRule((rule + 1 + Math.floor(Math.random() * (RULES.length - 1))) % RULES.length);
    setLast(turned ? { ok, text: 'Nouvelle consigne' } : { ok, text });
    setCount(n);
    age.current = 0;
    setParcel(newParcel(tier));
  };
  const send = (right: boolean) => { if (left <= 0) return; const ok = right === isRight(parcel, rule); next(ok, ok ? 'Bien trié' : 'Mauvais côté'); };
  useLoop((dt) => {
    if (left <= 0) return;
    age.current += dt;
    if (age.current > L.each) next(false, 'Trop lent');
    const rest = Math.max(0, Math.round((1 - age.current / L.each) * 20) / 20);
    if (rest !== wait) setWait(rest);
  });
  const color = parcel.blue ? '#2f6fd0' : '#d6402b';
  return (
    <>
      <Bar left={left} total={35} score={cap(points.current)} />
      <svg className="colis" viewBox="0 0 300 190" role="img" data-right={isRight(parcel, rule)} aria-label={`Colis ${parcel.blue ? 'bleu' : 'rouge'}, ${parcel.round ? 'rond' : 'carré'}, numéro ${parcel.number}${parcel.urgent ? ', urgent' : ''}`}>
        <rect y="160" width="300" height="16" fill="#2b303b" />{[30, 90, 150, 210, 270].map((x) => <circle key={x} cx={x} cy="168" r="5" fill="#8b8b86" />)}
        <g key={count} className="pose">{parcel.round ? <circle cx="150" cy="92" r="68" fill={color} /> : <rect x="86" y="28" width="128" height="132" fill={color} />}
          <circle cx="150" cy="92" r="33" fill="#fff" /><text x="150" y="108" fontSize="44" fontWeight="700" textAnchor="middle" fill="#111">{parcel.number}</text>
          {parcel.urgent && <g transform="rotate(-12 208 40)"><rect x="158" y="24" width="100" height="32" fill="#ffd24a" stroke="#111" strokeWidth="2.5" /><text x="208" y="47" fontSize="19" fontWeight="700" textAnchor="middle" fill="#111">URGENT</text></g>}</g>
      </svg>
      <div className="gauge fuse"><i style={{ width: `${wait * 100}%` }} /></div>
      <p className={`verdict ${last ? (last.ok ? 'up' : 'down') : ''}`} aria-live="polite">{last?.text ?? 'De quel côté ?'}</p>
      <div className="duo tri"><button onPointerDown={() => send(false)} onKeyDown={(e) => e.key === 'Enter' && send(false)}>‹ {RULES[rule].left}</button><button onPointerDown={() => send(true)} onKeyDown={(e) => e.key === 'Enter' && send(true)}>{RULES[rule].right} ›</button></div>
      {L.urgent > 0 && <p className="quiet">Un colis urgent part du côté opposé.</p>}
    </>
  );
}
