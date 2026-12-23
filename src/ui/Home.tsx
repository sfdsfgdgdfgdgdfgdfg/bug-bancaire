import { useState } from 'react';
import { rules, type Mode } from '../config/balance';
import { ACHIEVEMENTS, clock, type GameState } from '../engine';
import { Plum } from './icons';
import { MODES, tutorialSeen } from './storage';
import type { Slots } from './useGame';

const TEXT: Record<Mode, [string, string]> = {
  semaine: ['Semaine', '7 vrais jours. Tu passes quelques minutes, tes chantiers continuent sans toi.'],
  infini: ['Infini', 'Aucune fin. Un contrôle de la banque tous les 3 jours, et des paliers toujours plus hauts.'],
  rapide: ['Rapide', 'Toute la semaine en 10 minutes, d’une seule traite.'],
};

function status(g: GameState): string {
  if (g.finished) return 'Terminée';
  const c = clock(g, g.t);
  if (!rules(g).realTime) return `${c.dayName} ${c.label}`;
  return g.total === null ? `Jour ${c.day + 1}, palier ${g.control?.stage ?? 1}` : `Jour ${c.day + 1} sur 7`;
}

export function Home({ slots, badges, onStart, onResume, onBadges }: { slots: Slots; badges: string[]; onStart: (m: Mode, seed: string) => void; onResume: (m: Mode) => void; onBadges: () => void }) {
  const [seed, setSeed] = useState('');
  const fresh = !tutorialSeen(true) && !tutorialSeen(false);
  return (
    <div className="home">
      <div className="poster" aria-hidden="true"><Plum size={330} /><i><Plum size={330} /></i><i><Plum size={330} /></i></div>
      <div className="notif"><Plum size={34} /><p><b>Banque Mirabelle</b>Virement reçu : +1000,00 €<br />Motif : « test ne pas valider »</p></div>
      <h1>Bug bancaire</h1>
      <p className="pitch">Tout le monde a reçu 1000 € par erreur. Fais-les grossir et mets-les à l’abri, face à 7 bots sans scrupules.</p>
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
      {fresh && <p className="hint">Première fois ? Une partie rapide suffit pour comprendre les règles.</p>}
      <button className="wide" onClick={onBadges}>Succès <b>{badges.length} sur {ACHIEVEMENTS.length}</b></button>
      <details><summary>Rejouer une partie précise</summary>
        <label htmlFor="seed">Code de la partie</label>
        <input id="seed" value={seed} maxLength={24} autoComplete="off" autoCapitalize="characters" placeholder="Ex. K7X2QP" onChange={(e) => setSeed(e.target.value)} />
        <p>Le code sert à la prochaine partie que tu lances. {seed && 'Choisis un mode au-dessus.'}</p>
      </details>
      <small>Argent 100 % fictif. Aucun paiement, aucune vraie crypto. Les parties sont gardées sur cet appareil.</small>
    </div>
  );
}
