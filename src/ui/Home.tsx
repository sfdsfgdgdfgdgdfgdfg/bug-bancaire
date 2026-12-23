import { useState } from 'react';
import { clock, type GameState } from '../engine';
import { Plum } from './icons';

export function Home({ saved, onStart, onResume }: { saved: GameState | null; onStart: (seed: string) => void; onResume: () => void }) {
  const [seed, setSeed] = useState('');
  const c = saved && clock(saved.t);
  return (
    <div className="home">
      <div className="poster" aria-hidden="true"><Plum size={330} /><i><Plum size={330} /></i><i><Plum size={330} /></i></div>
      <div className="notif"><Plum size={34} /><p><b>Banque Mirabelle</b>Virement reçu : +1000,00 €<br />Motif : « test ne pas valider »</p></div>
      <h1>Bug bancaire</h1>
      <p className="pitch">Tout le monde a reçu 1000 € par erreur. Tu as une semaine pour les faire grossir et les mettre à l’abri, face à 7 bots sans scrupules.</p>
      {saved && c && <button className="primary" onClick={onResume}>{saved.finished ? 'Revoir le résultat' : `Reprendre : ${c.dayName} ${c.label}`}</button>}
      <button className={saved ? '' : 'primary'} onClick={() => onStart(seed)}>Nouvelle partie</button>
      <details><summary>Rejouer une partie précise</summary>
        <label htmlFor="seed">Code de la partie</label>
        <input id="seed" value={seed} maxLength={24} autoComplete="off" autoCapitalize="characters" placeholder="Ex. K7X2QP" onChange={(e) => setSeed(e.target.value)} />
      </details>
      <small>Argent 100 % fictif. Aucun paiement, aucune vraie crypto. Environ 10 minutes.</small>
    </div>
  );
}
