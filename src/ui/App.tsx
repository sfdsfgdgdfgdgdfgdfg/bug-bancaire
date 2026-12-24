import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { rules, type Mode } from '../config/balance';
import { activeBug, clock, coinsValue, cryptoValue, HUMAN, isFrozen } from '../engine';
import { Arcade, type Session } from './Arcade';
import { AbsenceSummary } from './Absence';
import { Badges } from './Badges';
import { BugAlert, bugText } from './BugAlert';
import { Casino } from './Casino';
import { Companies, firmTasks } from './Companies';
import { Empire, shopTasks } from './Empire';
import { End } from './End';
import { Face } from './Face';
import { FeedList } from './Feed';
import { euros, span, timer } from './format';
import { Home } from './Home';
import { Plum, TabIcon } from './icons';
import { Market } from './Market';
import { MyCoin } from './MyCoin';
import { Album, Quarter } from './Quarter';
import { Ranking } from './Ranking';
import { markTutorial, tutorialSeen } from './storage';
import { Todo } from './Todo';
import { Tutorial } from './Tutorial';
import { useGame } from './useGame';

const TABS = [['rue', 'Ma rue'], ['afaire', 'À faire'], ['marche', 'Marché'], ['coin', 'Mon coin'], ['empire', 'Boutiques'], ['societes', 'Entreprise'], ['classement', 'Rangs']] as const;
export type Tab = (typeof TABS)[number][0];

export function App() {
  const { game, second, slots, paused, setPaused, speed, setSpeed, toast, act, quiet, notify, start, resume, home, absence, closeAbsence, badges } = useGame();
  const [tab, setTab] = useState<Tab>('marche');
  const [sheet, setSheet] = useState<'fil' | 'succes' | 'album' | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [tuto, setTuto] = useState(false);
  const [focus, setFocus] = useState('');
  const [ignored, setIgnored] = useState('');
  const [opened, setOpened] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [market, setMarket] = useState<'cryptos' | 'coin'>('cryptos');
  const [pick, setPick] = useState('');
  const long = !!game && rules(game).realTime;
  const endTuto = useCallback(() => { setTuto(false); setFocus(''); markTutorial(long); }, [long]);
  const closeMenu = useCallback(() => { setPaused(false); setLeaving(false); }, [setPaused]);
  useEffect(() => { document.querySelector('main')?.scrollTo({ top: 0 }); }, [tab]);

  const begin = (mode: Mode, seed?: string) => {
    const real = rules({ mode }).realTime;
    setTab(real ? 'rue' : 'marche'); setSheet(null); setSession(null); setMarket('cryptos'); setPick(''); setTuto(!tutorialSeen(real)); setFocus(''); setIgnored('');
    start(mode, seed);
  };
  const badgeSheet = sheet === 'succes' && <Sheet title="Succès" onClose={() => setSheet(null)}><Badges got={badges} /></Sheet>;
  if (!game) return (
    <div className="app">
      <Home slots={slots} badges={badges} onStart={begin} onBadges={() => setSheet('succes')}
        onResume={(m) => { setTuto(false); setTab(rules({ mode: m }).realTime ? 'rue' : 'marche'); setSession(null); resume(m); }} />
      {badgeSheet}
    </div>
  );
  if (game.finished) return <div className="app"><End game={game} onReplay={(seed) => begin(game.mode, seed)} onHome={() => home()} />{toast && <div className="dock"><p className={`toast ${toast.tone}`}>{toast.text}</p></div>}</div>;

  const R = rules(game);
  const me = game.players[HUMAN];
  const bug = activeBug(game);
  const bugKey = bug ? `${game.seed}-${bug.id}` : '';
  const bugLeft = !!bug && !bug.exploitedBy.includes(HUMAN);
  // En temps réel, un bug dure des heures : il s'annonce par un bandeau et ne s'ouvre que si on le touche.
  const bugOpen = bugLeft && (long ? opened === bugKey : ignored !== bugKey);
  // Un bug de deux heures ne doit pas faire trembler l'écran deux heures : l'ignorer calme l'appli.
  const glitch = long ? bugLeft && ignored !== bugKey : !!bug;
  const frozen = isFrozen(game, me);
  const now = clock(game, game.t);
  const left = game.total === null ? game.control!.nextAt - game.t : game.total - game.t;
  const late = left <= R.time.dayTicks;
  const invested = cryptoValue(game, me) + coinsValue(game, me);
  const last = game.feed[game.feed.length - 1];
  const level = me.suspicion >= 65 ? 'high' : me.suspicion >= 35 ? 'mid' : 'low';
  const blocked = frozen || (paused && !long);
  const count = game.events.length + game.missions.filter((m) => m.done && !m.claimed).length;
  const alerts = Number(game.offer.length > 0) + Number(!!game.duel);
  const shopAlerts = long ? shopTasks(game).length : 0;
  const firmAlerts = long ? firmTasks(game) : 0;
  const badge: Partial<Record<Tab, number>> = { afaire: count, rue: alerts, empire: shopAlerts, societes: firmAlerts };
  const outside = me.cash + invested;

  return (
    <div className={`app play ${glitch ? 'glitch' : ''} ${frozen ? 'frozen' : ''}`}>
      <header className="top">
        <div className="bar">
          <span className="brand"><Plum />Mirabelle</span>
          <span className="when"><b>{game.total === null ? `Jour ${now.day + 1},` : now.dayName}</b> {now.label}</span>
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
        {last?.who != null && <Face id={last.who} />}<span>{last?.who != null && <b>{game.players[last.who].name} </b>}{last?.text}</span>
      </button>

      {frozen && <p className="ice" role="status">Compte gelé, encore {span((me.frozenUntil - game.t) * R.tickSeconds)}. Tes business continuent de tourner.</p>}
      {!frozen && late && outside > 1 && <p className="hurry">{game.total === null ? `Contrôle bientôt. ${euros(outside)} ne sont pas à l’abri.` : `Dernier jour. ${euros(outside)} sont encore hors du coffre.`}</p>}
      {long && bug && bugLeft && !bugOpen && <button className="reopen" onClick={() => setOpened(bugKey)}><b>Bug en cours : {bugText(game, bug).title}</b><span>Voir</span></button>}

      <main>
        {tab === 'rue' && long && <Quarter game={game} act={act} quiet={quiet} say={notify} frozen={blocked} paused={paused || !!session || !!sheet || !!absence} play={setSession}
          album={() => setSheet('album')} goMarket={(id) => { setPick(id); setMarket('cryptos'); setTab('marche'); }} />}
        {tab === 'afaire' && long && <Todo game={game} act={act} frozen={blocked} />}
        {tab === 'marche' && long && <div className="switch" role="group" aria-label="Rubrique du marché"><button aria-pressed={market === 'cryptos'} onClick={() => setMarket('cryptos')}>Cryptos</button><button aria-pressed={market === 'coin'} onClick={() => setMarket('coin')}>Mon coin</button></div>}
        {(tab === 'marche' || (tab === 'afaire' && !long)) && !(long && market === 'coin') && <Market key={pick} game={game} act={act} frozen={blocked} start={pick} second={second} />}
        {(tab === 'coin' || (tab === 'marche' && long && market === 'coin')) && <MyCoin game={game} act={act} frozen={blocked} quiet={quiet} />}
        {tab === 'empire' && <Empire game={game} act={act} frozen={blocked} play={setSession} />}
        {tab === 'societes' && long && <Companies game={game} act={act} frozen={blocked} play={setSession} />}
        {tab === 'classement' && <Ranking game={game} act={act} frozen={blocked} heist={long ? (target) => setSession({ kind: 'heist', target }) : undefined} />}
      </main>

      <div className="dock">
        {toast && !session && <p key={toast.id} className={`toast ${toast.tone}`} role="status">{toast.text}</p>}
        {bug && bugOpen && !frozen && !paused && !absence && !tuto ? <BugAlert key={bugKey} game={game} bug={bug} act={act} onIgnore={() => { setIgnored(bugKey); setOpened(''); }} />
          : tuto && <Tutorial long={long} paused={paused} setTab={setTab} onFocus={setFocus} onDone={endTuto} />}
      </div>
      <nav aria-label="Rubriques" className={long ? 'six' : ''}>
        {TABS.filter(([id]) => (long ? id !== 'coin' : !['afaire', 'rue', 'societes'].includes(id))).map(([id, label]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} className={focus === id ? 'focus' : ''} onClick={() => setTab(id)}>
            <TabIcon name={id} />{(badge[id] ?? 0) > 0 && <mark>{badge[id]}<span className="sr"> en attente</span></mark>}{label}
          </button>
        ))}
      </nav>

      {sheet === 'fil' && <Sheet title="Fil d’actualité" onClose={() => setSheet(null)}><FeedList game={game} limit={80} /></Sheet>}
      {absence && !paused && <Sheet title="Pendant ton absence" onClose={closeAbsence}><AbsenceSummary {...absence} /><button className="primary" onClick={closeAbsence}>Continuer</button></Sheet>}
      {paused && (
        <Sheet title={long ? 'Menu' : 'Pause'} onClose={closeMenu}>
          {leaving ? <>
            <p>{game.total === null ? 'La partie s’arrête ici et ton patrimoine devient ton score.' : 'La partie sera effacée, sans score.'}</p>
            <button className="danger" onClick={() => { closeMenu(); if (game.total === null) act({ type: 'retire' }); else home(true); }}>{game.total === null ? 'Arrêter et voir le score' : 'Effacer la partie'}</button>
            <button onClick={() => setLeaving(false)}>Garder la partie</button>
          </> : <>
            <p>{long ? 'Tu peux fermer l’appli, la partie continue.' : 'La partie est sauvegardée.'}</p>
            <p className="quiet">Code de cette partie : <b>{game.seed}</b></p>
            <button className="primary" onClick={closeMenu}>Reprendre</button>
            <button onClick={() => { closeMenu(); setSheet('succes'); }}>Succès, {badges.length} débloqués</button>
            <button onClick={() => home()}>Retour à l’accueil</button>
            <button className="link" onClick={() => setLeaving(true)}>{game.total === null ? 'Arrêter la partie' : 'Abandonner la partie'}</button>
          </>}
        </Sheet>
      )}
      {sheet === 'album' && <Sheet title="Collection" onClose={() => setSheet(null)}><Album game={game} /></Sheet>}
      {session?.kind === 'casino' && !paused && <Casino game={game} quiet={quiet} frozen={blocked} onClose={() => setSession(null)} />}
      {session && session.kind !== 'casino' && !paused && (
        <Arcade key={JSON.stringify(session)} game={game} session={session} onClose={() => setSession(null)}
          onResult={(score, tier) => quiet(session.kind === 'job' ? { type: 'job', job: session.job, score, tier } : session.kind === 'task' ? session.send(score) : session.kind === 'duel' ? { type: 'duel', score } : { type: 'rob', target: session.target, skill: score })?.message ?? ''} />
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
