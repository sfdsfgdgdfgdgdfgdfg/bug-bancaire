import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { rules, type Mode } from '../config/balance';
import { ACHIEVEMENTS, activeBug, clock, coinsValue, cryptoValue, dailyIncome, eventContent, HUMAN, isFrozen, type Place } from '../engine';
import { Arcade, type Session } from './Arcade';
import { AbsenceSummary } from './Absence';
import { AdContext, AdOffer, AdPlayer, type AdRequest } from './Ads';
import { Badges } from './Badges';
import { BugAlert, bugText } from './BugAlert';
import { Casino } from './Casino';
import { Calm } from './Calm';
import { Companies, FirmPage, firmTasks } from './Companies';
import { Coffre, Shops, shopTasks } from './Empire';
import { End } from './End';
import { Estate, PropertyPage } from './Estate';
import { Intro } from './Intro';
import { Party } from './Party';
import { Taxes } from './Taxes';
import { FeedList } from './Feed';
import { FriendsTab, invited, Invite, Pick, Podium } from './Friends';
import { euros, signed, span, timer } from './format';
import { Home } from './Home';
import { TabIcon } from './icons';
import { Market } from './Market';
import { MyCoin } from './MyCoin';
import { Album, collection, Jobs, Level, Quarter, type Go } from './Quarter';
import { Ranking } from './Ranking';
import { markTutorial, MODES, tutorialSeen, type RoomLink } from './storage';
import { EventCard, Missions } from './Todo';
import { Tutorial } from './Tutorial';
import { useGame } from './useGame';
import { useSwipe } from './useSwipe';
import { summary, useRoom } from './useRoom';
import type { Friend } from '../net/rooms';

const LONG_TABS = [['rue', 'Rue'], ['affaires', 'Affaires'], ['marche', 'Marché'], ['moi', 'Moi']] as const;
const SHORT_TABS = [['marche', 'Marché'], ['coin', 'Mon coin'], ['empire', 'Boutiques'], ['classement', 'Rangs']] as const;
export type Tab = (typeof LONG_TABS)[number][0] | (typeof SHORT_TABS)[number][0];
export type Part = 'boutiques' | 'societes' | 'biens' | 'coffre';

export function App() {
  const { game, room, second, slots, paused, setPaused, speed, setSpeed, toast, act, quiet, notify, start, resume, align, home, absence, closeAbsence, badges } = useGame();
  const [tab, setTab] = useState<Tab>('marche');
  const [sheet, setSheet] = useState<'fil' | 'succes' | 'album' | 'boulots' | 'suspicion' | null>(null);
  const [part, setPart] = useState<Part>('boutiques');
  const [mine, setMine] = useState<'missions' | 'amis' | 'classement'>('missions');
  const [firm, setFirm] = useState<number | null>(null);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [shop, setShop] = useState('');
  const [event, setEvent] = useState<number | string | null>(null);
  const [all, setAll] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [tuto, setTuto] = useState(false);
  const [focus, setFocus] = useState('');
  const [ignored, setIgnored] = useState('');
  const [opened, setOpened] = useState('');
  const [ad, setAd] = useState<AdRequest | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [market, setMarket] = useState<'cryptos' | 'coin'>('cryptos');
  const [pick, setPick] = useState('');
  // Un lien d'invitation ouvre directement l'écran pour rejoindre.
  const [code] = useState(invited);
  const [choice, setChoice] = useState<{ mode: Mode | null } | null>(code ? { mode: null } : null);
  const long = !!game && rules(game).realTime;
  const salon = useRoom(room, game, quiet, notify, align);
  const endTuto = useCallback(() => { setTuto(false); setFocus(''); markTutorial(long); }, [long]);
  const refresh = salon?.refresh;
  const watching = tab === 'marche' || tab === 'coin';
  useEffect(() => {
    if (!refresh || !watching) return;
    void refresh();
    const id = setInterval(() => { if (!document.hidden) void refresh(); }, 7000);
    return () => clearInterval(id);
  }, [refresh, watching]);
  const closeMenu = useCallback(() => { setPaused(false); setLeaving(false); }, [setPaused]);
  useEffect(() => { document.querySelector('main')?.scrollTo({ top: 0 }); }, [tab, part, firm, placeId, mine, market]);

  const begin = (mode: Mode, seed?: string, joined?: RoomLink) => {
    const real = rules({ mode }).realTime;
    setTab(real ? 'rue' : 'marche'); setPart('boutiques'); setFirm(null); setPlaceId(null); setShop(''); setEvent(null); setAll(false); setMine('missions'); setSheet(null); setSession(null); setMarket('cryptos'); setPick(''); setTuto(mode !== 'infini' && !tutorialSeen(real)); setFocus(''); setIgnored('');
    setChoice(null);
    start(mode, seed, joined);
  };
  const badgeSheet = sheet === 'succes' && <Sheet title="Succès" onClose={() => setSheet(null)}><Badges got={badges} /></Sheet>;
  const back = (m: Mode, friends = false) => { setTuto(false); setTab(rules({ mode: m }).realTime ? 'rue' : 'marche'); setSession(null); setFirm(null); setPlaceId(null); setShop(''); setEvent(null); setPart('boutiques'); setChoice(null); resume(m, friends); };
  // Fermé pendant le début, le jeu reprend à la même étape : pas de résumé d'absence à ce moment-là.
  const guided = !!game?.intro;
  useEffect(() => { if (guided && absence) closeAbsence(); }, [guided, absence, closeAbsence]);
  // Un lien d'invitation déjà utilisé sur ce téléphone rouvre la partie, au lieu de redemander un pseudo.
  const reopen = useRef(() => {});
  reopen.current = () => {
    if (!code) return;
    window.history.replaceState(null, '', window.location.pathname);
    const m = MODES.find((k) => slots[k].friends?.room.code === code);
    if (m) back(m, true);
  };
  useEffect(() => reopen.current(), []);
  /** Toutes les pages dans l'ordre où l'on glisse, sans celles qui ne sont pas encore ouvertes. */
  const pages: [Tab, string][] = !game ? [] : !long ? SHORT_TABS.map(([id]) => [id, '']) : [
    ['rue', ''], ...(['boutiques', 'societes', 'biens', 'coffre'] as const).filter((x) => (x !== 'societes' && x !== 'biens') || game.open.includes(x)).map((x): [Tab, string] => ['affaires', x]),
    ...(game.open.includes('marche') ? [['marche', 'cryptos'], ['marche', 'coin']] as [Tab, string][] : []), ['moi', 'missions'], ...(room ? [['moi', 'amis']] as [Tab, string][] : []), ['moi', 'classement'],
  ];
  const swipe = useSwipe((way) => {
    // Dans la fiche d'un bien ou d'une société, glisser vers la droite revient à la liste.
    if (tab === 'affaires' && (firm !== null || placeId !== null)) { if (way > 0) return false; setFirm(null); setPlaceId(null); return true; }
    const sub = !long ? '' : tab === 'affaires' ? part : tab === 'marche' ? market : tab === 'moi' ? mine : '';
    const next = pages[pages.findIndex(([t, x]) => t === tab && x === sub) + way];
    if (!next || !pages.some(([t, x]) => t === tab && x === sub)) return false;
    setTab(next[0]);
    if (long && next[0] === 'affaires') setPart(next[1] as Part);
    if (long && next[0] === 'marche') setMarket(next[1] as 'cryptos' | 'coin');
    if (next[0] === 'moi') setMine(next[1] as 'missions' | 'amis' | 'classement');
    return true;
  });
  if (!game) return (
    <div className="app">
      {choice ? <Pick key={choice.mode ?? 'code'} mode={choice.mode} code={code} solo={!!choice.mode && !!slots[choice.mode].solo} friends={choice.mode ? slots[choice.mode].friends?.room ?? null : null}
        onSolo={() => (slots[choice.mode!].solo ? back(choice.mode!) : begin(choice.mode!))} onResume={() => back(choice.mode!, true)}
        onLaunch={(x) => begin(x.mode, x.seed, x.room)} onKnown={(c) => { const m = MODES.find((k) => slots[k].friends?.room.code === c); if (m) back(m, true); return !!m; }} onClose={() => setChoice(null)} />
        : <Home slots={slots} badges={badges} onPlay={() => (slots.infini.solo ? back('infini') : begin('infini'))} onFriends={(m) => back(m, true)} onPick={(mode) => setChoice({ mode })} onJoin={() => setChoice({ mode: null })} onBadges={() => setSheet('succes')} />}
      {badgeSheet}
    </div>
  );
  const self: Friend | null = salon && { ...summary(game, salon.link.name), id: salon.link.id, at: '' };
  if (game.finished) return <div className="app"><End game={game} friends={salon && self && <Podium room={salon} me={self} />} onReplay={(seed) => begin(game.mode, seed)} onHome={() => home()} />{toast && <div className="dock"><p className={`toast ${toast.tone}`}>{toast.text}</p></div>}</div>;

  const R = rules(game);
  const me = game.players[HUMAN];
  const bug = activeBug(game);
  const bugKey = bug ? `${game.seed}-${bug.id}` : '';
  const bugLeft = !!bug && !bug.exploitedBy.includes(HUMAN);
  // En temps réel, un bug dure des heures : il s'annonce par un bandeau et ne s'ouvre que si on le touche.
  const bugOpen = bugLeft && (long ? opened === bugKey : ignored !== bugKey);
  // Un bug de deux heures ne doit pas faire trembler l'écran deux heures : l'ignorer calme l'appli.
  const glitch = game.intro ? game.intro.step === 'virement' || game.intro.step === 'bug' : long ? bugLeft && ignored !== bugKey : !!bug;
  const frozen = isFrozen(game, me);
  const now = clock(game, game.t);
  const left = game.total === null ? game.control!.nextAt - game.t : game.total - game.t;
  const late = left <= R.time.dayTicks;
  const invested = cryptoValue(game, me) + coinsValue(game, me);
  const level = me.suspicion >= 65 ? 'high' : me.suspicion >= 35 ? 'mid' : 'low';
  const blocked = frozen || (paused && !long && !room);
  const alerts = game.events.length + Number(game.offer.length > 0) + Number(!!game.duel);
  const shopAlerts = long ? shopTasks(game).length : 0;
  const firmAlerts = long ? firmTasks(game) : 0;
  const claims = game.missions.filter((m) => m.done && !m.claimed).length;
  const friendAlerts = salon ? salon.incoming.length + salon.unread : 0;
  const badge: Partial<Record<Tab, number>> = { rue: alerts, affaires: shopAlerts + firmAlerts + Number(!!game.tax.bill), moi: claims + friendAlerts, classement: friendAlerts };
  /** Arriver sur une rubrique qui a un nombre rouge ouvre la page concernée, pas la dernière vue. */
  const land = (id: Tab) => {
    if (!long || id === tab) return;
    if (id === 'affaires') {
      const waiting: [Part, number][] = [['boutiques', shopAlerts], ['societes', firmAlerts], ['coffre', Number(!!game.tax.bill)]];
      if (!waiting.some(([x, n]) => x === part && n > 0)) { const next = waiting.find(([x, n]) => n > 0 && (x !== 'societes' || game.open.includes(x))); if (next) setPart(next[0]); }
    }
    if (id === 'moi' && !(mine === 'missions' && claims) && !(mine === 'amis' && friendAlerts)) { if (claims) setMine('missions'); else if (friendAlerts) setMine('amis'); }
  };
  const company = me.companies.find((c) => c.id === firm);
  const decision = game.events.find((e) => e.key === event);
  const go: Go = {
    shop: (id) => { setShop(id); setPart('boutiques'); setTab('affaires'); },
    firm: (id) => { setFirm(id); setPart('societes'); setTab('affaires'); },
    homes: () => { setPlaceId(null); setPart('biens'); setTab('affaires'); },
    vault: () => { setPart('coffre'); setTab('affaires'); },
    market: (id) => { setPick(id); setMarket('cryptos'); setTab('marche'); },
    event: setEvent,
    friends: () => { setMine('amis'); setTab('moi'); },
    jobs: () => setSheet('boulots'),
    calm: () => { if (!game.intro) setSheet('suspicion'); else if (game.intro.step === 'suspicion') quiet({ type: 'intro', did: 'jauge' }); },
  };
  const outside = me.cash + invested;

  const news = game.news[0];
  const visit = (x: Place) => { setFirm(null); setPlaceId(null); if (x === 'marche') setTab('marche'); else { setPart(x); setTab('affaires'); } };
  return (
    <AdContext.Provider value={{ game, watch: setAd }}>
    <div className={`app play ${glitch ? 'glitch' : ''} ${frozen ? 'frozen' : ''}`}>
      <header className="top">
        <div className={`cash ${focus === 'solde' ? 'focus' : ''}`}>
          <strong>{euros(me.cash)}</strong>
          <p>{signed(dailyIncome(game, me))} par jour</p>
        </div>
        <div className="state">
          <p><b>{game.total === null ? `Jour ${now.day + 1},` : now.dayName}</b> {now.label}</p>
          <p className={`suspicion ${level} ${focus === 'suspicion' || game.intro?.step === 'suspicion' ? 'focus' : ''} ${long ? 'tap' : ''}`} onClick={long ? go.calm : undefined} onKeyDown={long ? (e) => { if (e.key === 'Enter') go.calm(); } : undefined} tabIndex={long ? 0 : undefined} role="meter" aria-label="Suspicion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(me.suspicion)}>Suspicion {Math.round(me.suspicion)}{long && ' ›'}<i><i style={{ width: `${me.suspicion}%` }} /></i></p>
          {game.total !== null && <p className={late ? 'down' : ''}>Fin dans {long ? span(left * R.tickSeconds) : timer(left)}</p>}
        </div>
        {!long && <div className="controls"><button onClick={() => setPaused(true)} aria-label={room ? 'Menu' : 'Pause'}><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1v12M11 1v12" stroke="currentColor" strokeWidth="3.6" /></svg></button>{!room && <button onClick={() => setSpeed(speed === 1 ? 2 : 1)} aria-label={`Vitesse ${speed}, changer`}>×{speed}</button>}</div>}
      </header>

      {frozen && <p className="ice" role="status">Compte gelé, encore {span((me.frozenUntil - game.t) * R.tickSeconds)}. Tes affaires continuent de tourner.</p>}
      {!frozen && late && game.total !== null && outside > 1 && <p className="hurry">Dernier jour. {euros(outside)} sont encore hors du coffre.</p>}
      {long && !game.intro && bug && bugLeft && !bugOpen && <button className="reopen" onClick={() => setOpened(bugKey)}><b>Bug en cours : {bugText(game, bug).title}</b><span>Voir</span></button>}

      {game.intro ? <Intro game={game} act={act} quiet={quiet} say={notify} /> : <main ref={swipe}>
        {tab === 'rue' && long && <Quarter game={game} act={act} quiet={quiet} say={notify} frozen={blocked} paused={paused || !!ad || !!session || !!sheet || !!absence || !!decision} play={setSession} go={go} incoming={salon?.incoming.length ?? 0} all={all} showAll={() => setAll(true)} />}
        {tab === 'affaires' && (company && part === 'societes' ? <FirmPage key={company.id} game={game} act={act} frozen={blocked} play={setSession} c={company} back={() => setFirm(null)} /> : placeId && part === 'biens' ? <PropertyPage key={placeId} game={game} act={act} quiet={quiet} play={setSession} frozen={blocked} id={placeId} back={() => setPlaceId(null)} /> : <>
          <Switch label="Affaires" value={part} set={(x) => { setPart(x); setFirm(null); setPlaceId(null); }} options={([['boutiques', 'Boutiques', shopAlerts], ['societes', 'Sociétés', firmAlerts], ['biens', 'Immobilier', 0], ['coffre', 'Argent', Number(!!game.tax.bill)]] as [Part, string, number][]).filter(([id]) => (id !== 'societes' && id !== 'biens') || game.open.includes(id))} />
          {part === 'boutiques' && <Shops key={shop} game={game} act={act} frozen={blocked} play={setSession} start={shop} />}
          {part === 'societes' && <Companies game={game} act={act} frozen={blocked} open={setFirm} />}
          {part === 'biens' && <Estate game={game} act={act} quiet={quiet} frozen={blocked} open={setPlaceId} />}
          {part === 'coffre' && (game.tax.bill ? <><Taxes game={game} act={act} frozen={blocked} /><Coffre game={game} act={act} frozen={blocked} /></> : <><Coffre game={game} act={act} frozen={blocked} /><Taxes game={game} act={act} frozen={blocked} /></>)}
        </>)}
        {tab === 'marche' && long && <Switch label="Marché" value={market} set={setMarket} options={[['cryptos', 'Bourse', 0], ['coin', 'Mon coin', 0]]} />}
        {tab === 'marche' && !(long && market === 'coin') && <Market room={salon} key={pick} game={game} act={act} frozen={blocked} start={pick} second={second} />}
        {(tab === 'coin' || (tab === 'marche' && long && market === 'coin')) && <MyCoin game={game} act={act} frozen={blocked} quiet={quiet} />}
        {tab === 'empire' && <><Coffre game={game} act={act} frozen={blocked} /><Shops game={game} act={act} frozen={blocked} play={setSession} /></>}
        {tab === 'moi' && <>
          <Switch label="Moi" value={mine} set={setMine} options={[['missions', 'Missions', claims], ...(salon ? [['amis', 'Amis', friendAlerts] as ['amis', string, number]] : []), ['classement', 'Classement', 0]]} />
          {mine === 'missions' && <>
            <section><h2>Missions du jour</h2><Missions game={game} act={act} frozen={blocked} /></section>
            <Level game={game} />
            <section className="links">
              <button onClick={() => setSheet('album')}><b>Collection</b><span>{collection(game)}</span></button>
              <button onClick={() => setSheet('succes')}><b>Succès</b><span>{badges.length} sur {ACHIEVEMENTS.length}</span></button>
              <button onClick={() => setSheet('fil')}><b>Fil d’actualité</b><span>Voir</span></button>
              <button onClick={() => setPaused(true)}><b>Menu</b><span>{room ? 'Code du salon, quitter' : 'Quitter'}</span></button>
            </section>
          </>}
        </>}
        {salon && self && (tab === 'classement' || (tab === 'moi' && mine === 'amis')) && <FriendsTab game={game} room={salon} me={self} frozen={blocked} play={setSession} />}
        {(tab === 'classement' || (tab === 'moi' && mine === 'classement')) && <Ranking friends={salon ? salon.friends.filter((x) => x.id !== salon.link.id) : undefined} game={game} act={act} frozen={blocked} heist={long ? (target) => setSession({ kind: 'heist', target }) : undefined} />}
      </main>}

      <div className="dock">
        {toast && !session && (!game.intro || toast.tone === 'bad') && <p key={toast.id} className={`toast ${toast.tone}`} role="status">{toast.text}</p>}
        {bug && bugOpen && !game.intro && !frozen && !paused && !absence && !tuto ? <BugAlert key={bugKey} game={game} bug={bug} act={act} onIgnore={() => { setIgnored(bugKey); setOpened(''); }} />
          : tuto && <Tutorial long={long} paused={paused} setTab={setTab} onFocus={setFocus} onDone={endTuto} />}
      </div>
      {!game.intro && <nav aria-label="Rubriques">
        {(long ? LONG_TABS.filter(([id]) => id !== 'marche' || game.open.includes('marche')) : SHORT_TABS).map(([id, label]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} className={focus === id ? 'focus' : ''} onClick={() => { land(id); setTab(id); setFirm(null); setPlaceId(null); }}>
            <TabIcon name={id} />{(badge[id] ?? 0) > 0 && <mark>{badge[id]}<span className="sr"> en attente</span></mark>}{label}
          </button>
        ))}
      </nav>}

      {sheet === 'fil' && <Sheet title="Fil d’actualité" onClose={() => setSheet(null)}><FeedList game={game} limit={80} /></Sheet>}
      {absence && !paused && !game.intro && <Sheet title="Pendant ton absence" onClose={closeAbsence}><AbsenceSummary {...absence} offer={<AdOffer place="absence" gained={absence.after.players[HUMAN].stats.income - absence.before.players[HUMAN].stats.income} />} /><button className="primary" onClick={closeAbsence}>Continuer</button></Sheet>}
      {paused && (
        <Sheet title={long || room ? 'Menu' : 'Pause'} onClose={closeMenu}>
          {leaving ? <>
            <p>{game.total === null ? 'La partie s’arrête ici et ton patrimoine devient ton score.' : room ? 'Tu quittes la partie entre amis, elle sera effacée de ce téléphone.' : 'La partie sera effacée, sans score.'}</p>
            <button className="danger" onClick={() => { closeMenu(); if (game.total === null) act({ type: 'retire' }); else home(true); }}>{game.total === null ? 'Arrêter et voir le score' : 'Effacer la partie'}</button>
            <button onClick={() => setLeaving(false)}>Garder la partie</button>
          </> : <>
            <p>{long ? 'Tu peux fermer l’appli, la partie continue.' : room ? 'La partie continue pour tout le monde.' : 'La partie est sauvegardée.'}</p>
            {room && <Invite code={room.code} />}
            <button className="primary" onClick={closeMenu}>Reprendre</button>
            <button onClick={() => { closeMenu(); setSheet('succes'); }}>Succès, {badges.length} débloqués</button>
            <button onClick={() => home()}>Retour à l’accueil</button>
            <button className="link" onClick={() => setLeaving(true)}>{game.total === null ? 'Arrêter la partie' : 'Abandonner la partie'}</button>
          </>}
        </Sheet>
      )}
      {decision && !paused && <Sheet title={eventContent(decision.id)?.title ?? 'Événement'} onClose={() => setEvent(null)}><EventCard game={game} act={act} frozen={blocked} id={decision.key} done={() => setEvent(null)} /></Sheet>}
      {sheet === 'boulots' && <Sheet title="Petits boulots" onClose={() => setSheet(null)}><Jobs game={game} frozen={blocked} play={(x) => { setSheet(null); setSession(x); }} /></Sheet>}
      {sheet === 'suspicion' && <Sheet title="Suspicion" onClose={() => setSheet(null)}><Calm game={game} act={act} frozen={blocked} jobs={go.jobs} missions={() => { setSheet(null); setMine('missions'); setTab('moi'); }} /></Sheet>}
      {sheet === 'album' && <Sheet title="Collection" onClose={() => setSheet(null)}><Album game={game} /></Sheet>}
      {session?.kind === 'casino' && !paused && <Casino game={game} quiet={quiet} frozen={blocked} onClose={() => setSession(null)} />}
      {session && session.kind !== 'casino' && !paused && (
        <Arcade key={JSON.stringify(session)} game={game} session={session} onClose={() => setSession(null)}
          onResult={(score, tier) => session.kind === 'friend' ? session.finish(score) : quiet(session.kind === 'job' ? { type: 'job', job: session.job, score, tier } : session.kind === 'task' ? session.send(score) : session.kind === 'duel' ? { type: 'duel', score } : { type: 'rob', target: session.target, skill: score })?.message ?? ''} />
      )}
      {news && !game.intro && tab !== 'moi' && !absence && !session && !ad && <Party key={`${news.kind}${news.kind === 'open' ? news.what : ''}`} news={news} close={() => act({ type: 'news' })} go={visit} />}
      {badgeSheet}
      {ad && <AdPlayer onDone={(watched) => { setAd(null); if (watched) act({ type: 'ad', ...ad }); }} />}
    </div>
    </AdContext.Provider>
  );
}

/** Deux ou trois rubriques dans un même onglet. */
function Switch<T extends string>({ label, value, set, options }: { label: string; value: T; set: (x: T) => void; options: [T, string, number][] }) {
  return <div className="switch" role="group" aria-label={label}>{options.map(([id, name, n]) => <button key={id} aria-pressed={value === id} onClick={() => set(id)}>{name}{n > 0 && <mark>{n}</mark>}</button>)}</div>;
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
