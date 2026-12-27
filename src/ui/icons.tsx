import type { BusinessId, JobId } from '../engine';

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function TabIcon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" {...line}>
      {name === 'rue' && <path d="M3 21V9l6-4v16M9 21V11h12v10M12.5 14.500h1.500M17 14.500h1.500M12.5 18h1.500M17 18h1.500M5.5 11v.1M5.5 15v.1M2 21h20" />}
      {name === 'marche' && <path d="M3 17l5-6 4 3 8-9M15 5h5v5" />}
      {name === 'coin' && <><circle cx="12" cy="12" r="9" /><path d="M9 14.5c1.6 1.8 4.4 1.8 6 0M9.5 9.5v.2M14.5 9.5v.2" /></>}
      {(name === 'empire' || name === 'affaires') && <path d="M4 10l1.5-5h13L20 10M4 10c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M6 13v7h12v-7M10 20v-4h4v4" />}
      {name === 'societes' && <path d="M3 21V8h7v13M10 21V3h11v18M13.5 7h1M17 7h1M13.5 11h1M17 11h1M13.5 15h1M17 15h1M6 12h1M6 16h1M2 21h20" />}
      {name === 'moi' && <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7" />}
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
        <rect width="88" height="88" rx="4" fill="#ffe08a" />
        <path d="M22 14h44a5 5 0 0 1 5 5v69H17V19a5 5 0 0 1 5-5z" fill="#5a2355" />
        <path d="M60 14h6a5 5 0 0 1 5 5v69H60z" fill="#3b1238" />
        <rect x="25" y="23" width="29" height="20" rx="3" fill="#bdf3e6" />
        <path d="M30 37l6-6 5 4 8-8" stroke="#0a6b55" strokeWidth="2.5" fill="none" />
        <g fill="#f7b916"><rect x="25" y="49" width="7" height="6" rx="1.5" /><rect x="36" y="49" width="7" height="6" rx="1.5" /><rect x="47" y="49" width="7" height="6" rx="1.5" /></g>
        <rect x="24" y="62" width="31" height="4" rx="2" fill="#240a22" />
        <path d="M28 64h23v14l-4-3-4 3-4-3-4 3-4-3-3 3z" fill="#7ed9a8" />
      </>}
      {id === 'kebab' && <>
        <rect width="88" height="88" rx="4" fill="#ffc9bd" />
        <rect x="42" y="8" width="4" height="76" rx="2" fill="#6d5a6b" />
        <path d="M22 22c4-8 40-8 44 0 2 18-6 42-14 50H36C28 64 20 40 22 22z" fill="#a8482a" />
        <path d="M52 17c8 1 13 3 14 5 2 18-6 42-14 50h-6c8-14 10-38 6-55z" fill="#7c2f1c" />
        <g stroke="#e58a57" strokeWidth="4" strokeLinecap="round" fill="none"><path d="M27 28c8 4 18 4 24 1M28 41c7 4 15 4 21 1M32 54c5 3 10 3 14 1" /></g>
        <path d="M18 80h52" stroke="#5a2355" strokeWidth="6" strokeLinecap="round" />
        <circle cx="44" cy="12" r="6" fill="#ff6b5e" />
      </>}
      {id === 'farm' && <>
        <rect width="88" height="88" rx="4" fill="#bfe9ee" />
        <path d="M10 42L44 16l34 26v46H10z" fill="#d8483b" />
        <path d="M44 16l34 26v46H60V29z" fill="#a92f2a" />
        <path d="M6 44L44 14l38 30" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="24" y="46" width="40" height="42" rx="2" fill="#2b0c29" />
        <g fill="#5a2355"><rect x="28" y="50" width="32" height="9" rx="2" /><rect x="28" y="62" width="32" height="9" rx="2" /><rect x="28" y="74" width="32" height="9" rx="2" /></g>
        <g fill="#7ef0c4"><circle cx="33" cy="54.5" r="2" /><circle cx="33" cy="66.5" r="2" /><circle cx="39" cy="54.5" r="2" /><circle cx="33" cy="78.5" r="2" /></g>
        <g fill="#f7b916"><circle cx="39" cy="66.5" r="2" /><circle cx="39" cy="78.5" r="2" /></g>
      </>}
      {id === 'laundry' && <>
        <rect width="88" height="88" rx="4" fill="#c5dcff" />
        <rect x="16" y="14" width="56" height="74" rx="6" fill="#fff" /><path d="M60 14h6a6 6 0 0 1 6 6v68H60z" fill="#d9dfee" />
        <rect x="22" y="20" width="16" height="7" rx="2" fill="#5a2355" /><circle cx="56" cy="23.5" r="3.5" fill="#ff6b5e" />
        <circle cx="44" cy="56" r="21" fill="#5a2355" /><circle cx="44" cy="56" r="16" fill="#8fd3f0" />
        <path d="M28 58c6-6 10 5 16 0s10-5 16 0a16 16 0 0 1-32 0z" fill="#3a8fbf" /><path d="M38 47l5 3 5-3 2 8-7 5-7-5z" fill="#f7b916" />
      </>}
      {id === 'truck' && <>
        <rect width="88" height="88" rx="4" fill="#ffd9a8" />
        <path d="M6 30h52v38H6z" fill="#0a8f7a" /><path d="M58 40h14l10 14v14H58z" fill="#076b5b" /><path d="M63 45h7l7 10H63z" fill="#d5f5ee" />
        <rect x="13" y="38" width="36" height="16" rx="2" fill="#2b0c29" /><path d="M10 38h42l-3-10H13z" fill="#fff" /><path d="M17 28h8l-2 10h-9zM33 28h8l1 10h-9z" fill="#e23d32" />
        <circle cx="22" cy="70" r="9" fill="#2b0c29" /><circle cx="68" cy="70" r="9" fill="#2b0c29" /><circle cx="22" cy="70" r="3.5" fill="#ffd9a8" /><circle cx="68" cy="70" r="3.5" fill="#ffd9a8" />
      </>}
      {id === 'gym' && <>
        <rect width="88" height="88" rx="4" fill="#ffb3c4" />
        <rect x="8" y="41" width="72" height="7" rx="3" fill="#6d5a6b" />
        <g fill="#3b1238"><rect x="16" y="22" width="12" height="45" rx="4" /><rect x="60" y="22" width="12" height="45" rx="4" /></g>
        <g fill="#e23d32"><rect x="10" y="30" width="8" height="29" rx="3" /><rect x="70" y="30" width="8" height="29" rx="3" /></g>
        <path d="M37 38h5v13h-5zM46 38h5v13h-5z" fill="#ffe08a" />
      </>}
      {id === 'club' && <>
        <rect width="88" height="88" rx="4" fill="#2b0c4a" />
        <path d="M44 40L8 88h30zM44 40l36 48H54z" fill="#ff2f92" opacity=".55" /><path d="M44 40l-9 48h20z" fill="#00d5c0" opacity=".6" />
        <path d="M44 0v16" stroke="#cdb6ea" strokeWidth="2.5" /><circle cx="44" cy="34" r="19" fill="#d8cdf0" /><path d="M44 53a19 19 0 0 0 14-32c0 16-9 27-25 29 3 2 7 3 11 3z" fill="#9d86cf" />
        <path d="M26 28h36M25 38h38M32 18c-5 9-5 23 0 32M44 15v38M56 18c5 9 5 23 0 32" stroke="#6b4fa8" strokeWidth="1.6" fill="none" />
      </>}
      {id === 'casino' && <>
        <rect width="88" height="88" rx="4" fill="#0a6b55" />
        <rect x="14" y="18" width="54" height="58" rx="8" fill="#f7b916" /><path d="M58 18h2a8 8 0 0 1 8 8v42a8 8 0 0 1-8 8h-2z" fill="#dd9200" />
        <rect x="19" y="30" width="38" height="22" rx="3" fill="#fff" /><path d="M31.7 30v22M44.3 30v22" stroke="#cdb6ca" strokeWidth="1.5" />
        <g fill="#e23d32" fontSize="15" fontWeight="800" fontFamily="sans-serif" textAnchor="middle"><text x="25.3" y="46.5">7</text><text x="38" y="46.5">7</text><text x="50.6" y="46.5">7</text></g>
        <rect x="24" y="60" width="28" height="7" rx="3" fill="#3b1238" /><path d="M68 50h7V30" stroke="#d8cdf0" strokeWidth="4" fill="none" strokeLinecap="round" /><circle cx="75" cy="27" r="6" fill="#e23d32" />
      </>}
    </svg>
  );
}

/** Vignettes des petits boulots. */
export function JobIcon({ id }: { id: JobId }) {
  return (
    <svg viewBox="0 0 88 66" aria-hidden="true">
      {id === 'chasse' && <><rect width="88" height="66" rx="3" fill="#14051f" /><g stroke="#00d5c0" strokeWidth="4" strokeLinecap="round"><path d="M28 22l-9-7M25 35H13M29 46l-9 8M60 22l9-7M63 35h12M59 46l9 8" /></g><ellipse cx="44" cy="37" rx="18" ry="21" fill="#00d5c0" /><path d="M44 16v42" stroke="#14051f" strokeWidth="3" /><circle cx="38" cy="24" r="4" fill="#fff" /><circle cx="50" cy="24" r="4" fill="#fff" /></>}
      {id === 'kebab' && <><rect width="88" height="66" rx="3" fill="#ffc9bd" /><path d="M10 38c0 16 12 22 34 22s34-6 34-22z" fill="#e9b872" /><path d="M12 38q8-9 16 0t16 0 16 0 16 0v6H12z" fill="#5aa845" /><path d="M16 31q7-8 14 0t14 0 14 0 14 0v7H16z" fill="#a8482a" /><path d="M20 25q6-7 12 0t12 0 12 0 12 0v7H20z" fill="#e23d32" /></>}
      {id === 'billets' && <><rect width="88" height="66" rx="3" fill="#b9e8c4" /><g transform="rotate(-9 44 33)"><rect x="12" y="15" width="64" height="36" rx="4" fill="#0a6b3f" /><rect x="16" y="19" width="56" height="28" rx="2" fill="#d9f5df" /><circle cx="44" cy="33" r="10" fill="#f7b916" /><path d="M44 24c0-5 4-7 9-7 0 5-4 7-9 7z" fill="#ff6b5e" /></g></>}
      {id === 'livraison' && <><rect width="88" height="66" rx="3" fill="#4b4358" /><path d="M29 0v66M59 0v66" stroke="#ffe08a" strokeWidth="3" strokeDasharray="11 9" /><rect x="35" y="12" width="18" height="40" rx="8" fill="#00a896" /><rect x="31" y="36" width="26" height="20" rx="4" fill="#f7b916" /><circle cx="44" cy="26" r="8" fill="#e23d32" /><rect x="64" y="6" width="17" height="28" rx="5" fill="#e23d32" /></>}
      {id === 'eclair' && <><rect width="88" height="66" rx="3" fill="#ecdcea" /><path d="M8 50l14-14 10 8 14-24 12 10 20-20" stroke="#7b2f74" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M52 34L38 54h11l-4 12 17-20H50z" fill="#f7b916" /></>}
      {id === 'caisse' && <><rect width="88" height="66" rx="3" fill="#dff1e8" /><rect x="16" y="26" width="56" height="30" fill="#2b303b" /><rect x="22" y="10" width="44" height="20" fill="#5d6675" /><rect x="27" y="14" width="34" height="11" fill="#52e0a0" /><circle cx="30" cy="42" r="8" fill="#f7b916" /><circle cx="47" cy="44" r="6" fill="#dd9200" /><circle cx="61" cy="42" r="8" fill="#f7b916" /></>}
      {id === 'vitres' && <><rect width="88" height="66" rx="3" fill="#8fd4f5" /><rect x="14" y="8" width="60" height="50" fill="#fff" /><rect x="19" y="13" width="50" height="40" fill="#cdeefa" /><path d="M19 13h50v14L19 45z" fill="#b97a3c" opacity=".55" /><g transform="rotate(-35 50 34)"><rect x="34" y="29" width="32" height="8" fill="#111" /><rect x="47" y="37" width="6" height="24" fill="#f7b916" /></g></>}
      {id === 'tri' && <><rect width="88" height="66" rx="3" fill="#ffe9a6" /><path d="M6 54h76" stroke="#2b303b" strokeWidth="6" /><rect x="10" y="22" width="28" height="28" fill="#d6402b" /><circle cx="64" cy="36" r="15" fill="#2f6fd0" /><path d="M30 10L18 10M24 5l-7 5 7 5M58 10h12M64 5l7 5-7 5" stroke="#111" strokeWidth="3" fill="none" /></>}
      {id === 'chantier' && <><rect width="88" height="66" rx="3" fill="#cdeefa" /><rect y="58" width="88" height="8" fill="#8b8b86" /><rect x="22" y="44" width="40" height="14" fill="#ff6b5e" /><rect x="25" y="30" width="34" height="14" fill="#f7b916" /><path d="M46 0v12M34 19l12-8 12 8" stroke="#111" strokeWidth="2.5" fill="none" /><rect x="32" y="18" width="30" height="9" fill="#6fae9d" /><path d="M28 48h6v6h-6zM39 48h6v6h-6zM50 48h6v6h-6zM31 34h6v6h-6zM44 34h6v6h-6z" fill="#fff" /></>}
      {id === 'vestiaire' && <><rect width="88" height="66" rx="3" fill="#ecdcea" /><path d="M8 12h72" stroke="#8a5a00" strokeWidth="5" /><path d="M20 18h12l10 9-5 7-3-3v25H18V31l-3 3-5-7z" fill="#d6402b" /><path d="M52 38V26c0-5 20-5 20 0v12z" fill="#22262e" /><ellipse cx="62" cy="39" rx="18" ry="5" fill="#22262e" /><path d="M52 32h20v4H52z" fill="#f7b916" /></>}
      {id === 'plomberie' && <><rect width="88" height="66" rx="3" fill="#e3e3df" /><path d="M0 20h38q10 0 10 10v6q0 10 10 10h30" fill="none" stroke="#2b303b" strokeWidth="18" /><path d="M0 20h38q10 0 10 10v6q0 10 10 10h30" fill="none" stroke="#2f6fd0" strokeWidth="9" /><path d="M18 8v24M70 34v24" stroke="#f7b916" strokeWidth="6" /></>}
      {id === 'plateau' && <><rect width="88" height="66" rx="3" fill="#ffe3df" /><g transform="rotate(-8 44 44)"><rect x="12" y="42" width="64" height="6" fill="#5d6675" /><path d="M21 20h15l-3 22h-9z" fill="#f7b916" /><path d="M50 16h17l-3 26H53z" fill="#08764f" /></g><path d="M38 66l3-18h7l3 18z" fill="#14051f" /></>}
      {id === 'dj' && <><rect width="88" height="66" rx="3" fill="#14051f" /><circle cx="32" cy="34" r="23" fill="#37214a" /><circle cx="32" cy="34" r="15" fill="none" stroke="#5b3a8c" strokeWidth="2" /><circle cx="32" cy="34" r="8" fill="#f7b916" /><path d="M58 8v28L42 46" fill="none" stroke="#fff" strokeWidth="3.5" /><path d="M66 58V40M73 58V28M80 58V46" stroke="#ff6b5e" strokeWidth="5" /></>}
      {id === 'code' && <><rect width="88" height="66" rx="3" fill="#ffe08a" /><rect x="14" y="8" width="60" height="50" rx="7" fill="#54204f" /><circle cx="44" cy="33" r="16" fill="#d8cdf0" /><path d="M44 20v26M31 33h26" stroke="#54204f" strokeWidth="4" /><circle cx="44" cy="33" r="6" fill="#e23d32" /></>}
    </svg>
  );
}
