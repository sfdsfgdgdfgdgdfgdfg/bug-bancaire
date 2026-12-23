import type { BusinessId } from '../engine';

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function TabIcon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" {...line}>
      {name === 'marche' && <path d="M3 17l5-6 4 3 8-9M15 5h5v5" />}
      {name === 'coin' && <><circle cx="12" cy="12" r="9" /><path d="M9 14.5c1.6 1.8 4.4 1.8 6 0M9.5 9.5v.2M14.5 9.5v.2" /></>}
      {name === 'empire' && <path d="M4 10l1.5-5h13L20 10M4 10c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M6 13v7h12v-7M10 20v-4h4v4" />}
      {name === 'classement' && <path d="M4 20v-7h5v7M9.5 20V5h5v15M15 20v-10h5v10M3 20h18" />}
    </svg>
  );
}

/** Le fruit de la Banque Mirabelle. */
export const Plum = ({ size = 22 }: { size?: number }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
    <circle cx="31" cy="38" r="22" fill="#f7b916" />
    <path d="M31 60a22 22 0 0 0 20-31c-1 16-13 26-29 29 3 1.3 6 2 9 2z" fill="#dd9200" />
    <path d="M31 17c-8 10-8 31-1 42" fill="none" stroke="#c98400" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M32 17c0-9 8-14 19-14 0 10-8 14-19 14z" fill="#ff6b5e" />
  </svg>
);

export function BusinessArt({ id }: { id: BusinessId }) {
  return (
    <svg viewBox="0 0 88 88" aria-hidden="true" className="art">
      {id === 'atm' && <>
        <rect width="88" height="88" rx="20" fill="#ffe08a" />
        <path d="M22 14h44a5 5 0 0 1 5 5v69H17V19a5 5 0 0 1 5-5z" fill="#5a2355" />
        <path d="M60 14h6a5 5 0 0 1 5 5v69H60z" fill="#3b1238" />
        <rect x="25" y="23" width="29" height="20" rx="3" fill="#bdf3e6" />
        <path d="M30 37l6-6 5 4 8-8" stroke="#0a6b55" strokeWidth="2.5" fill="none" />
        <g fill="#f7b916"><rect x="25" y="49" width="7" height="6" rx="1.5" /><rect x="36" y="49" width="7" height="6" rx="1.5" /><rect x="47" y="49" width="7" height="6" rx="1.5" /></g>
        <rect x="24" y="62" width="31" height="4" rx="2" fill="#240a22" />
        <path d="M28 64h23v14l-4-3-4 3-4-3-4 3-4-3-3 3z" fill="#7ed9a8" />
      </>}
      {id === 'kebab' && <>
        <rect width="88" height="88" rx="20" fill="#ffc9bd" />
        <rect x="42" y="8" width="4" height="76" rx="2" fill="#6d5a6b" />
        <path d="M22 22c4-8 40-8 44 0 2 18-6 42-14 50H36C28 64 20 40 22 22z" fill="#a8482a" />
        <path d="M52 17c8 1 13 3 14 5 2 18-6 42-14 50h-6c8-14 10-38 6-55z" fill="#7c2f1c" />
        <g stroke="#e58a57" strokeWidth="4" strokeLinecap="round" fill="none"><path d="M27 28c8 4 18 4 24 1M28 41c7 4 15 4 21 1M32 54c5 3 10 3 14 1" /></g>
        <path d="M18 80h52" stroke="#5a2355" strokeWidth="6" strokeLinecap="round" />
        <circle cx="44" cy="12" r="6" fill="#ff6b5e" />
      </>}
      {id === 'farm' && <>
        <rect width="88" height="88" rx="20" fill="#bfe9ee" />
        <path d="M10 42L44 16l34 26v46H10z" fill="#d8483b" />
        <path d="M44 16l34 26v46H60V29z" fill="#a92f2a" />
        <path d="M6 44L44 14l38 30" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="24" y="46" width="40" height="42" rx="2" fill="#2b0c29" />
        <g fill="#5a2355"><rect x="28" y="50" width="32" height="9" rx="2" /><rect x="28" y="62" width="32" height="9" rx="2" /><rect x="28" y="74" width="32" height="9" rx="2" /></g>
        <g fill="#7ef0c4"><circle cx="33" cy="54.5" r="2" /><circle cx="33" cy="66.5" r="2" /><circle cx="39" cy="54.5" r="2" /><circle cx="33" cy="78.5" r="2" /></g>
        <g fill="#f7b916"><circle cx="39" cy="66.5" r="2" /><circle cx="39" cy="78.5" r="2" /></g>
      </>}
    </svg>
  );
}
