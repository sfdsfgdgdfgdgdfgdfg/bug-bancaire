import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { rules, type Mode } from '../config/balance';
import { activeBug, clock, coinsValue, cryptoValue, HUMAN, isFrozen } from '../engine';
import { AbsenceSummary } from './Absence';
import { Badges } from './Badges';
import { BugAlert, bugText } from './BugAlert';
import { Empire } from './Empire';
import { End } from './End';
import { FeedList } from './Feed';
import { euros, span, timer } from './format';
import { Home } from './Home';
import { Plum, TabIcon } from './icons';
import { Market } from './Market';
import { MyCoin } from './MyCoin';
import { Ranking } from './Ranking';
import { markTutorial, tutorialSeen } from './storage';
import { Todo } from './Todo';
import { Tutorial } from './Tutorial';
import { useGame } from './useGame';

const TABS = [['afaire', 'À faire'], ['marche', 'Marché'], ['coin', 'Mon coin'], ['empire', 'Empire'], ['classement', 'Classement']] as const;
export type Tab = (typeof TABS)[number][0];

export function App() {
  const { game, slots, paused, setPaused, speed, setSpeed, toast, act, start, resume, home, absence, closeAbsence, badges } = useGame();
  const [tab, setTab] = useState<Tab>('marche');
  const [sheet, setSheet] = useState<'fil' | 'succes' | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [tuto, setTuto] = useState(false);
  const [focus, setFocus] = useState('');
  const [ignored, setIgnored] = useState('');
  const long = !!game && rules(game).realTime;
  const endTuto = useCallback(() => { setTuto(false); setFocus(''); markTutorial(long); }, [long]);
  const closeMenu = useCallback(() => { setPaused(false); setLeaving(false); }, [setPaused]);
  useEffect(() => { document.querySelector('main')?.scrollTo({ top: 0 }); }, [tab]);

  const begin = (mode: Mode, seed?: string) => {
    const real = rules({ mode }).realTime;
    setTab(real ? 'afaire' : 'marche'); setSheet(null); setTuto(!tutorialSeen(real)); setFocus(''); setIgnored('');
    start(mode, seed);
  };
  const badgeSheet = sheet === 'succes' && <Sheet title="Succès" onClose={() => setSheet(null)}><Badges got={badges} /></Sheet>;
  if (!game) return (
    <div className="app">
      <Home slots={slots} badges={badges} onStart={begin} onBadges={() => setSheet('succes')}
        onResume={(m) => { setTuto(false); setTab(rules({ mode: m }).realTime ? 'afaire' : 'marche'); resume(m); }} />
      {badgeSheet}
    </div>
  );
  if (game.finished) return <div className="app"><End game={game} onReplay={(seed) => begin(game.mode, seed)} onHome={() => home()} />{toast && <div className="dock"><p className={`toast ${toast.tone}`}>{toast.text}</p></div>}</div>;

  const R = rules(game);
  const me = game.players[HUMAN];
  const bug = activeBug(game);
  const bugKey = bug ? `${game.seed}-${bug.id}` : '';
  const bugOpen = !!bug && !bug.exploitedBy.includes(HUMAN) && ignored !== bugKey;
  // Un bug de deux heures ne doit pas faire trembler l'écran deux heures : l'ignorer calme l'appli.
  const glitch = long ? bugOpen : !!bug;
  const frozen = isFrozen(game, me);
  const now = clock(game, game.t);
  const left = game.total === null ? game.control!.nextAt - game.t : game.total - game.t;
  const late = left <= R.time.dayTicks;
  const invested = cryptoValue(game, me) + coinsValue(game, me);
  const last = game.feed[game.feed.length - 1];
  const level = me.suspicion >= 65 ? 'high' : me.suspicion >= 35 ? 'mid' : 'low';
  const blocked = frozen || (paused && !long);
  const count = game.events.length + game.missions.filter((m) => m.done && !m.claimed).length;
  const outside = me.cash + invested;

  return (
    <div className={`app play ${glitch ? 'glitch' : ''} ${frozen ? 'frozen' : ''}`}>
      <header className="top">
        <div className="bar">
          <span className="brand"><Plum />Mirabelle</span>
          <span className="when"><b>{now.dayName}</b> {now.label}</span>
          {!long && <button onClick={() => setSpeed(speed === 1 ? 2 : 1)} aria-label={`Vitesse ${speed}, changer`}>×{speed}</button>}
          <button onClick={() => setPaused(true)} aria-label={long ? 'Menu' : 'Pause'}><svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true"><path d={long ? 'M1 2h14M1 7h14M1 12h14' : 'M4 1v12M12 1v12'} stroke="currentColor" strokeWidth={long ? 2.4 : 3.6} /></svg></button>
        </div>
        <div className={`money ${focus === 'solde' ? 'focus' : ''}`}>
          <p><span>Solde</span><strong>{euros(me.cash)}</strong></p>
          <dl>
            <div><dt>Investi</dt><dd>{euros(invested)}</dd></div>
            <div><dt>À l’abri</dt><dd>{euros(me.vault)}</dd></div>
            <div className={late ? 'late' : ''}><dt>{!long ? 'Temps restant' : game.total === null ? 'Contrôle' : 'Fin dans'}</dt><dd>{long ? span(left * R.tickSeconds) : timer(left)}</dd></div>
          </dl>
        </div>
        <div className={`suspicion ${level} ${focus === 'suspicion' ? 'focus' : ''}`}>
          <span>Suspicion</span>
          <div role="meter" aria-label="Suspicion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(me.suspicion)}><i style={{ width: `${me.suspicion}%` }} /></div>
          <b>{Math.round(me.suspicion)}</b>
        </div>
      </header>
      <button className="ticker" onClick={() => setSheet('fil')} aria-label="Ouvrir le fil d’actualité">
        <span className="face" aria-hidden="true">{last?.who == null ? '📰' : game.players[last.who].avatar}</span><span>{last?.text}</span>
      </button>

      {frozen && <p className="ice" role="status">Compte gelé, encore {span((me.frozenUntil - game.t) * R.tickSeconds)}. Tes business continuent de tourner.</p>}
      {!frozen && late && outside > 1 && <p className="hurry">{game.total === null ? `Contrôle bientôt. ${euros(outside)} ne sont pas à l’abri.` : `Dernier jour. ${euros(outside)} sont encore hors du coffre.`}</p>}
      {long && bug && !bugOpen && !bug.exploitedBy.includes(HUMAN) && <button className="reopen" onClick={() => setIgnored('')}>Bug en cours : {bugText(game, bug).title}. Revoir</button>}

      <main>
        {tab === 'afaire' && long && <Todo game={game} act={act} frozen={blocked} />}
        {(tab === 'marche' || (tab === 'afaire' && !long)) && <Market game={game} act={act} frozen={blocked} />}
        {tab === 'coin' && <MyCoin game={game} act={act} frozen={blocked} />}
        {tab === 'empire' && <Empire game={game} act={act} frozen={blocked} />}
        {tab === 'classement' && <Ranking game={game} act={act} frozen={blocked} />}
      </main>

      <div className="dock">
        {toast && <p key={toast.id} className={`toast ${toast.tone}`} role="status">{toast.text}</p>}
        {bug && bugOpen && !frozen && !paused && !absence && !tuto ? <BugAlert key={bugKey} game={game} bug={bug} act={act} onIgnore={() => setIgnored(bugKey)} />
          : tuto && <Tutorial long={long} paused={paused} setTab={setTab} onFocus={setFocus} onDone={endTuto} />}
      </div>
      <nav aria-label="Rubriques" className={long ? 'five' : ''}>
        {TABS.filter(([id]) => long || id !== 'afaire').map(([id, label]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} className={focus === id ? 'focus' : ''} onClick={() => setTab(id)}>
            <TabIcon name={id} />{id === 'afaire' && count > 0 && <mark>{count}<span className="sr"> en attente</span></mark>}{label}
          </button>
        ))}
      </nav>

      {sheet === 'fil' && <Sheet title="Fil d’actualité" onClose={() => setSheet(null)}><FeedList game={game} limit={80} /></Sheet>}
      {absence && !paused && <Sheet title="Pendant ton absence" onClose={closeAbsence}><AbsenceSummary {...absence} /><button className="primary" onClick={closeAbsence}>Reprendre les affaires</button></Sheet>}
      {paused && (
        <Sheet title={long ? 'Menu' : 'Pause'} onClose={closeMenu}>
          {leaving ? <>
            <p>{game.total === null ? 'La partie s’arrête ici et ton patrimoine devient ton score.' : 'La partie sera effacée, sans score.'}</p>
            <button className="danger" onClick={() => { closeMenu(); if (game.total === null) act({ type: 'retire' }); else home(true); }}>{game.total === null ? 'Arrêter et voir le score' : 'Effacer la partie'}</button>
            <button onClick={() => setLeaving(false)}>Garder la partie</button>
          </> : <>
            <p>{long ? 'Tu peux fermer l’appli quand tu veux : les chantiers et les business continuent.' : 'La banque ne voit rien, prends ton temps. La partie est sauvegardée.'}</p>
            <p className="quiet">Code de cette partie : <b>{game.seed}</b></p>
            <button className="primary" onClick={closeMenu}>Reprendre</button>
            <button onClick={() => { closeMenu(); setSheet('succes'); }}>Succès, {badges.length} débloqués</button>
            <button onClick={() => home()}>Retour à l’accueil</button>
            <button className="link" onClick={() => setLeaving(true)}>{game.total === null ? 'Arrêter la partie' : 'Abandonner la partie'}</button>
          </>}
        </Sheet>
      )}
      {badgeSheet}
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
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
