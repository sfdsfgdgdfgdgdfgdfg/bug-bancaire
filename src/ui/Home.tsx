import { useState } from 'react';
import { rules, type Mode } from '../config/balance';
import { ACHIEVEMENTS, clock, type GameState } from '../engine';
import { Plum } from './icons';
import { MODES } from './storage';
import type { Slots } from './useGame';

const TEXT: Record<Mode, [string, string]> = {
  semaine: ['Semaine', 'Sept vrais jours, la partie continue appli fermée'],
  infini: ['Carrière', 'Rachète la banque. Un jour dans le jeu dure une heure, compte plusieurs mois'],
  rapide: ['Rapide', 'La semaine en 10 minutes, sans mini-jeux'],
};

function status(g: GameState): string {
  if (g.finished) return 'Terminée';
  const c = clock(g, g.t);
  if (!rules(g).realTime) return `${c.dayName} ${c.label}`;
  return g.total === null ? `Jour ${c.day + 1}, ${g.bank.percent} % de la banque` : `Jour ${c.day + 1} sur 7`;
}

export function Home({ slots, badges, onStart, onResume, onBadges }: { slots: Slots; badges: string[]; onStart: (m: Mode, seed: string) => void; onResume: (m: Mode) => void; onBadges: () => void }) {
  const [seed, setSeed] = useState('');
  return (
    <div className="home">
      <div className="poster" aria-hidden="true"><Plum size={330} /><i><Plum size={330} /></i><i><Plum size={330} /></i></div>
      <div className="notif"><Plum size={34} /><p><b>Banque Mirabelle</b>Virement reçu : +1000,00 €<br />Motif : « test ne pas valider »</p></div>
      <h1>Bug Empire</h1>
      <p className="pitch">La banque t’a versé 1000 € par erreur. Mets-en le plus possible au coffre avant les 7 autres.</p>
      <ul className="modes">
        {MODES.map((m) => {
          const g = slots[m];
          return (
            <li key={m}><button className={g ? 'on' : ''} onClick={() => (g ? onResume(m) : onStart(m, seed))}>
              <span><b>{TEXT[m][0]}</b><small>{TEXT[m][1]}</small></span>
              <em>{g ? (g.finished ? 'Voir' : 'Reprendre') : 'Jouer'}</em>
              {g && <i>{status(g)}</i>}
            </button></li>
          );
        })}
      </ul>
      <button className="wide" onClick={onBadges}>Succès <b>{badges.length} sur {ACHIEVEMENTS.length}</b></button>
      <details><summary>J’ai un code de partie</summary>
        <label htmlFor="seed">Code de la partie</label>
        <input id="seed" value={seed} maxLength={24} autoComplete="off" autoCapitalize="characters" placeholder="Ex. K7X2QP" onChange={(e) => setSeed(e.target.value)} />
        <p>Puis choisis un mode au-dessus.</p>
      </details>
      <small>Argent fictif, casino compris. Parties gardées sur cet appareil.</small>
    </div>
  );
}
