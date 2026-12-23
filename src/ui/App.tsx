import { useCallback, useEffect, useState } from 'react';
import { TOTAL_SECONDS } from '../config/balance';
import { activeBug, clock, coinsValue, cryptoValue, HUMAN, isFrozen } from '../engine';
import { BugAlert } from './BugAlert';
import { Empire } from './Empire';
import { End } from './End';
import { FeedList } from './Feed';
import { euros, timer } from './format';
import { Home } from './Home';
import { Plum, TabIcon } from './icons';
import { Market } from './Market';
import { MyCoin } from './MyCoin';
import { Ranking } from './Ranking';
import { markTutorial, tutorialSeen } from './storage';
import { Tutorial } from './Tutorial';
import { useGame } from './useGame';

const TABS = [['marche', 'Marché'], ['coin', 'Mon coin'], ['empire', 'Empire'], ['classement', 'Classement']] as const;
export type Tab = (typeof TABS)[number][0];

export function App() {
  const { game, saved, paused, setPaused, speed, setSpeed, toast, act, start, resume, home } = useGame();
  const [tab, setTab] = useState<Tab>('marche');
  const [feedOpen, setFeedOpen] = useState(false);
  const [tuto, setTuto] = useState(false);
  const [focus, setFocus] = useState('');
  const endTuto = useCallback(() => { setTuto(false); setFocus(''); markTutorial(); }, []);
  useEffect(() => { document.querySelector('main')?.scrollTo({ top: 0 }); }, [tab]);

  const begin = (seed?: string) => { setTab('marche'); setFeedOpen(false); setTuto(!tutorialSeen()); setFocus(''); start(seed); };
  if (!game) return <div className="app"><Home saved={saved} onStart={begin} onResume={() => { setTuto(false); resume(); }} /></div>;
  if (game.finished) return <div className="app"><End game={game} onReplay={begin} onHome={home} /></div>;

  const me = game.players[HUMAN];
  const bug = activeBug(game);
  const frozen = isFrozen(game, me);
  const now = clock(game.t);
  const left = TOTAL_SECONDS - game.t;
  const invested = cryptoValue(game, me) + coinsValue(game, me);
  const last = game.feed[game.feed.length - 1];
  const level = me.suspicion >= 65 ? 'high' : me.suspicion >= 35 ? 'mid' : 'low';
  const blocked = frozen || paused;

  return (
    <div className={`app play ${bug ? 'glitch' : ''} ${frozen ? 'frozen' : ''}`}>
      <header className="top">
        <div className="bar">
          <span className="brand"><Plum />Mirabelle</span>
          <span className="when"><b>{now.dayName}</b> {now.label}</span>
          <button onClick={() => setSpeed(speed === 1 ? 2 : 1)} aria-label={`Vitesse ${speed}, changer`}>×{speed}</button>
          <button onClick={() => setPaused(true)} aria-label="Pause"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1v12M11 1v12" stroke="currentColor" strokeWidth="3.5" /></svg></button>
        </div>
        <div className={`money ${focus === 'solde' ? 'focus' : ''}`}>
          <p><span>Solde</span><strong data-text={euros(me.cash)}>{euros(me.cash)}</strong></p>
          <dl>
            <div><dt>Investi</dt><dd>{euros(invested)}</dd></div>
            <div><dt>À l’abri</dt><dd>{euros(me.vault)}</dd></div>
            <div className={left <= 85 ? 'late' : ''}><dt>Temps restant</dt><dd>{timer(left)}</dd></div>
          </dl>
        </div>
        <div className={`suspicion ${level} ${focus === 'suspicion' ? 'focus' : ''}`}>
          <span>Suspicion</span>
          <div role="meter" aria-label="Suspicion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(me.suspicion)}><i style={{ width: `${me.suspicion}%` }} /></div>
          <b>{Math.round(me.suspicion)}</b>
        </div>
      </header>
      <button className="ticker" onClick={() => setFeedOpen(true)} aria-label="Ouvrir le fil d’actualité">
        <span className="face" aria-hidden="true">{last?.who == null ? '📰' : game.players[last.who].avatar}</span><span>{last?.text}</span>
      </button>

      {frozen && <p className="ice" role="status">Compte gelé, encore {me.frozenUntil - game.t} s. Tes business continuent de tourner.</p>}
      {!frozen && left <= 85 && me.cash + invested > 1 && <p className="hurry">Dernier jour. {euros(me.cash + invested)} sont encore hors du coffre.</p>}

      <main>
        {tab === 'marche' && <Market game={game} act={act} frozen={blocked} />}
        {tab === 'coin' && <MyCoin game={game} act={act} frozen={blocked} />}
        {tab === 'empire' && <Empire game={game} act={act} frozen={blocked} />}
        {tab === 'classement' && <Ranking game={game} act={act} frozen={blocked} />}
      </main>

      <div className="dock">
        {toast && <p key={toast.id} className={`toast ${toast.tone}`} role="status">{toast.text}</p>}
        {bug && !frozen && !paused ? <BugAlert key={bug.id} game={game} bug={bug} act={act} /> : tuto && <Tutorial paused={paused} setTab={setTab} onFocus={setFocus} onDone={endTuto} />}
      </div>
      <nav aria-label="Rubriques">
        {TABS.map(([id, label]) => <button key={id} aria-current={tab === id ? 'page' : undefined} className={focus === id ? 'focus' : ''} onClick={() => setTab(id)}><TabIcon name={id} />{label}</button>)}
      </nav>

      {feedOpen && <Sheet title="Fil d’actualité" onClose={() => setFeedOpen(false)}><FeedList game={game} limit={80} /></Sheet>}
      {paused && (
        <Sheet title="Pause" onClose={() => setPaused(false)}>
          <p>La banque ne voit rien, prends ton temps. La partie est sauvegardée.</p>
          <p className="quiet">Code de cette partie : <b>{game.seed}</b></p>
          <button className="primary" onClick={() => setPaused(false)}>Reprendre</button>
          <button onClick={() => { setPaused(false); home(); }}>Retour à l’accueil</button>
        </Sheet>
      )}
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button autoFocus onClick={onClose}>Fermer</button></header>
        <div className="body">{children}</div>
      </div>
    </div>
  );
}
