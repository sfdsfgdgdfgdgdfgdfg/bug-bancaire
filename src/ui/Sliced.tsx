import { useId } from 'react';
import { Plum } from './icons';

/** La signature du jeu : la mirabelle de la banque, coupée en tranches décalées. Réservée aux grands moments. */
export const Sliced = ({ size }: { size: number }) => (
  <span className="sliced" style={{ width: size, height: size }} aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i}><Plum size={size} /></i>)}</span>
);

const FRUIT = 'M50 20a42 42 0 1 0 .1 0z';
/** La banque à racheter : la mirabelle se remplit avec la part possédée. */
export function BankFruit({ percent }: { percent: number }) {
  const id = useId();
  const top = 104 - (84 * percent) / 100;
  return (
    <svg className="fruit" viewBox="0 0 100 110" role="img" aria-label={`${percent} % de la banque`}>
      <clipPath id={id}><path d={FRUIT} /></clipPath>
      <path d={FRUIT} fill="#f1f1ee" />
      <g clipPath={`url(#${id})`}><rect y={top} width="100" height="90" fill="#f7b916" />{percent > 0 && percent < 100 && <rect y={top} width="100" height="2.5" fill="#dd9200" />}</g>
      <path d="M49 22c-14 18-14 58-1 80" fill="none" stroke={percent > 50 ? '#c98400' : '#b9b9b2'} strokeWidth="3" strokeLinecap="round" />
      <path d={FRUIT} fill="none" stroke="#111" strokeWidth="2.5" />
      <path d="M51 20C51 7 64 1 84 1c0 14-13 21-33 19z" fill="#ff6b5e" />
    </svg>
  );
}
