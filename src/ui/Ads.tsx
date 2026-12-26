import { createContext, useContext, useEffect, useState } from 'react';
import { rules } from '../config/balance';
import { adReady, adsLeft, type AdPlace, type BusinessId, type GameState } from '../engine';
import { span } from './format';
import { BusinessArt } from './icons';
import { roll } from './jeux/outils';

export interface AdRequest { place: AdPlace; company?: number; gained?: number }
/** La partie en cours et le lecteur de pub, pour proposer un bonus depuis n'importe quel écran. */
export const AdContext = createContext<{ game: GameState; watch: (x: AdRequest) => void } | null>(null);
const SECONDS = 10;

function reward(game: GameState, place: AdPlace): string {
  const { ads: A, tickSeconds } = rules(game);
  return {
    revenus: `Boutiques ×${A.boost.toLocaleString('fr-FR')} pendant ${span(A.boostTicks * tickSeconds)}`, chantiers: 'Tous tes chantiers avancent de 30 min', societe: 'Le développement avance d’une heure',
    direct: 'Refaire un direct tout de suite', boulots: `${A.jobs} boulots de plus à plein tarif`, impots: `Impôts réduits de ${Math.round(A.taxOff * 100)} %`, absence: `${Math.round(A.absence * 100)} % de gains en plus`,
  }[place];
}

/** Bonus contre une pub. Toujours au choix du joueur, et invisible quand il ne sert à rien. */
export function AdOffer(x: AdRequest) {
  const ctx = useContext(AdContext);
  if (!ctx || !adReady(ctx.game, x.place, x.company)) return null;
  return (
    <button className="adoffer" onClick={() => ctx.watch(x)}>
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M2 4h20v16H2z" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M10 8.5l6 3.5-6 3.5z" fill="currentColor" /></svg>
      <span><b>{reward(ctx.game, x.place)}</b><small>Pub de {SECONDS} s, encore {adsLeft(ctx.game)} aujourd’hui</small></span>
    </button>
  );
}

/** Pubs maison, pour des enseignes du jeu, en attendant une vraie régie. */
const HOUSE: { art: BusinessId; brand: string; line: string; color: string }[] = [
  { art: 'kebab', brand: 'Kebab du Port', line: 'Sauce blanche à volonté jusqu’à minuit.', color: '#ffd9cf' },
  { art: 'gym', brand: 'Muscu Mirabelle', line: 'Premier mois offert, les courbatures aussi.', color: '#ffd1dc' },
  { art: 'laundry', brand: 'Laverie Express', line: 'Ton linge propre en 28 minutes.', color: '#d3e4ff' },
  { art: 'truck', brand: 'Le Camion de Momo', line: 'Il passe dans ta rue ce soir.', color: '#ffe3bd' },
  { art: 'club', brand: 'Le Sous-sol', line: 'Entrée gratuite avant 23 h.', color: '#ddd3ff' },
];

/** Lecteur de pub : la récompense ne tombe qu'à la fin. Une vraie régie remplacera seulement ce composant. */
export function AdPlayer({ onDone }: { onDone: (watched: boolean) => void }) {
  const [ad] = useState(() => HOUSE[roll(HOUSE.length)]);
  const [left, setLeft] = useState(SECONDS);
  useEffect(() => {
    // Le compte s'arrête si on quitte l'écran.
    const id = setInterval(() => { if (!document.hidden) setLeft((n) => Math.max(0, n - 1)); }, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="adplayer" role="dialog" aria-modal="true" aria-label="Publicité" style={{ background: ad.color }}>
      <header><span>Pub fictive</span>{left > 0 ? <><b aria-live="off">{left} s</b><button onClick={() => onDone(false)}>Passer sans bonus</button></> : <button className="primary" autoFocus onClick={() => onDone(true)}>Prendre le bonus</button>}</header>
      <div className="gauge"><i style={{ width: `${((SECONDS - left) / SECONDS) * 100}%` }} /></div>
      <div className="adbody"><BusinessArt id={ad.art} /><h2>{ad.brand}</h2><p>{ad.line}</p></div>
    </div>
  );
}
