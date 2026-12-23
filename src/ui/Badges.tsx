import { ACHIEVEMENTS } from '../engine';

export function Badges({ got }: { got: string[] }) {
  const sorted = [...ACHIEVEMENTS].sort((a, b) => Number(got.includes(b.id)) - Number(got.includes(a.id)));
  return (
    <ul className="badges">
      {sorted.map((a) => {
        const on = got.includes(a.id);
        return <li key={a.id} className={on ? 'on' : ''}>
          <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" /><path d={on ? 'M12 21l6 6 11-13' : 'M14 19v-3a6 6 0 0 1 12 0v3M12 19h16v10H12z'} /></svg>
          <p><b>{a.name}</b><small>{a.text}</small></p><span className="sr">{on ? 'Débloqué' : 'Verrouillé'}</span>
        </li>;
      })}
    </ul>
  );
}
