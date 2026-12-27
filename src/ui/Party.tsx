import type { News, Place } from '../engine';
import { euros } from './format';
import { TabIcon } from './icons';

const OPEN: Record<Place, [title: string, text: string, icon: string]> = {
  marche: ['Le Marché est ouvert', 'Achète des actions et des cryptos qui versent des dividendes, ou lance ton propre coin.', 'marche'],
  societes: ['Les Sociétés sont ouvertes', 'Crée ta première société. Chaque secteur se joue autrement.', 'societes'],
  biens: ['L’Immobilier est ouvert', 'Vingt biens à acheter, du garage à la Lune. Ils rapportent tout seuls.', 'rue'],
};

/** Petite fête quand une rubrique ouvre, ou message sur les anciens biens. */
export function Party({ news, close, go }: { news: News; close: () => void; go: (x: Place) => void }) {
  const old = news.kind === 'immo';
  return (
    <div className="party" role="dialog" aria-modal="true" aria-label={old ? 'L’immobilier a changé' : OPEN[news.what][0]}>
      {!old && <div className="confetti" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ left: `${(i * 41) % 97}%`, animationDelay: `${(i * 0.07) % 0.9}s`, background: ['#ffd24a', '#ff6b5e', '#d6402b', '#0f8a5f'][i % 4] }} />)}</div>}
      <div className="party-box">
        {old ? <>
          <h2>L’immobilier a changé</h2>
          <p>Plus de locataires ni de réparations : chaque bien s’achète une fois et rapporte tout seul.</p>
          <p>{news.count > 1 ? `Tes ${news.count} anciens biens sont remboursés` : 'Ton ancien bien est remboursé'} à ce que tu y avais mis, travaux compris.</p>
          <p className="big">{euros(news.euros)}</p>
          <button className="primary wide" autoFocus onClick={close}>Récupérer l’argent</button>
        </> : <>
          <span className="badge-open"><TabIcon name={OPEN[news.what][2]} /></span>
          <h2>{OPEN[news.what][0]}</h2>
          <p>{OPEN[news.what][1]}</p>
          <button className="primary wide" autoFocus onClick={() => { close(); go(news.what); }}>Aller voir</button>
          <button className="link" onClick={close}>Plus tard</button>
        </>}
      </div>
    </div>
  );
}
