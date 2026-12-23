/** Portraits dessinés des participants, par numéro. 0 est le joueur. */
const LOOK: [skin: string, bg: string, hair: string][] = [
  ['#e8b088', '#f7b916', '#2b0c29'], ['#ffd9b8', '#c9b6d6', '#e4e0e6'], ['#e8b088', '#e23d32', '#2b1a12'], ['#ffd9b8', '#7fb7d9', '#c4622d'],
  ['#d79a6e', '#6e7a58', '#1c1420'], ['#ffe3cc', '#8c97a8', '#5b4a42'], ['#b97a50', '#f0a35c', '#1c1420'], ['#e8b088', '#efe9e2', '#3a3f52'],
];

export function Face({ id, size = 28 }: { id: number; size?: number }) {
  const [skin, bg, hair] = LOOK[id % 8];
  return (
    <svg className="face" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <rect width="40" height="40" rx="4" fill={bg} />
      {id === 1 && <circle cx="20" cy="7" r="6" fill={hair} />}{id === 3 && <path d="M7 34V18C7 6 33 6 33 18v16z" fill={hair} />}{id === 7 && <path d="M6 40V19C6 4 34 4 34 19v21z" fill={hair} />}
      <path d="M7 40c0-8 6-10 13-10s13 2 13 10z" fill={id === 5 ? '#23273a' : id === 7 ? hair : '#3b1238'} /><path d="M16 25h8v7c-2 2-6 2-8 0z" fill={skin} /><ellipse cx="20" cy="19" rx="9" ry="10" fill={skin} />
      {id === 0 && <path d="M11 17c0-12 18-12 18 0-5-4-12-5-18 0z" fill={hair} />}
      {id === 1 && <><path d="M10 19c-1-13 21-13 20 0-3-6-15-8-20 0z" fill={hair} /><circle cx="16" cy="19" r="3.6" fill="none" stroke="#54204f" strokeWidth="1.4" /><circle cx="24" cy="19" r="3.6" fill="none" stroke="#54204f" strokeWidth="1.4" /></>}
      {id === 2 && <><path d="M10 14C11 3 29 3 30 14z" fill="#14051f" /><path d="M28 12h9v3h-9z" fill="#14051f" /><path d="M15 27q5 3 10 0" stroke={hair} strokeWidth="2.5" fill="none" /></>}
      {id === 3 && <><path d="M11 17c1-10 17-10 18 0-6-5-12-4-18 0z" fill={hair} /><rect x="12" y="16" width="7" height="6" rx="1" fill="none" stroke="#14051f" strokeWidth="1.5" /><rect x="21" y="16" width="7" height="6" rx="1" fill="none" stroke="#14051f" strokeWidth="1.5" /></>}
      {id === 4 && <><path d="M8 13h24l-3-9H12z" fill="#3b3022" /><path d="M5 13h30v2H5z" fill="#3b3022" /><path d="M11 17h8v5h-8zM21 17h8v5h-8zM19 18h2" fill="#14051f" stroke="#14051f" /><path d="M14 26q6-4 12 0" stroke={hair} strokeWidth="3" fill="none" /></>}
      {id === 5 && <><path d="M11 16c0-9 18-10 18 0l-3-4-12 1z" fill={hair} /><path d="M20 31l-3 9h6z" fill="#c22b22" /><circle cx="24" cy="19" r="3.8" fill="none" stroke="#a87b1f" strokeWidth="1.3" /></>}
      {id === 6 && <><path d="M10 18C6 5 17 4 20 7c4-4 14-2 10 11-3-7-15-8-20 0z" fill={hair} /><path d="M12 32l8 5 8-5" stroke="#fff" strokeWidth="2.5" fill="none" /></>}
      {id === 7 && <path d="M10 17c2-9 18-9 20 0l-1-1c-5-3-13-3-18 0z" fill="#fff" />}
      {id !== 4 && <><circle cx="16" cy="19" r="1.3" fill="#14051f" /><circle cx="24" cy="19" r="1.3" fill="#14051f" /></>}
      {id !== 2 && id !== 4 && <path d={id === 5 ? 'M17 25.500h6' : id === 6 ? 'M17 25.500q3-2 6 0' : 'M17 24.500q3 2.5 6 0'} stroke="#14051f" strokeWidth="1.4" fill="none" strokeLinecap="round" />}
    </svg>
  );
}
