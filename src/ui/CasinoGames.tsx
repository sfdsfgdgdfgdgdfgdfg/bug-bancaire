import { useEffect, useRef, useState } from 'react';
import { HUMAN, maxBet, MINE_CHOICES, minesPays, PIGEONS, PLINKO, ROCKET_MAX } from '../engine';
import { Bet, part, type TableProps } from './CasinoBet';
import { euros, signed } from './format';
import { calm, useLoop } from './jeux/outils';

const times = (n: number) => `×${n.toLocaleString('fr-FR', { maximumFractionDigits: 2, minimumFractionDigits: n % 1 ? 2 : 0 })}`;
const Gain = ({ n }: { n: number | null }) => <p className="result" aria-live="polite">{n === null ? '\u00a0' : <b className={n > 0 ? 'up' : n < 0 ? 'down' : ''}>{signed(n)}</b>}</p>;
/** La mise en cours, gardée tant que l'on reste à la table. */
function useBet({ game, frozen }: TableProps) {
  const me = game.players[HUMAN];
  const max = maxBet(me);
  const [bet, setBet] = useState(() => part(max, 0.02));
  const amount = Math.min(bet, max);
  return { max, amount, setBet, poor: frozen || amount < 1 };
}

/** Le multiplicateur grimpe ; il faut encaisser avant l'explosion. */
export function Rocket(props: TableProps) {
  const { game, quiet, hold } = props;
  const { max, amount, setBet, poor } = useBet(props);
  const flight = game.casino.rocket;
  const [mult, setMult] = useState(1);
  const [end, setEnd] = useState<{ gain: number; at: number; boom: boolean } | null>(null);
  const [past, setPast] = useState<{ at: number; boom: boolean }[]>([]);
  const time = useRef(0);
  const mine = useRef(false);
  const latest = useRef(quiet);
  latest.current = quiet;
  // Jeu fermé en plein vol : la mise est rendue, comme si l'on avait encaissé au décollage.
  useEffect(() => {
    if (!mine.current) latest.current({ type: 'casino', play: { game: 'cashout', at: 1 } });
    return () => { if (mine.current) latest.current({ type: 'casino', play: { game: 'cashout', at: 1 } }); };
  }, []);
  const stop = (at: number, boom: boolean) => {
    const r = quiet({ type: 'casino', play: boom ? { game: 'crash' } : { game: 'cashout', at } });
    mine.current = false;
    setMult(at);
    setEnd({ gain: r?.ok ? r.gain ?? 0 : 0, at, boom });
    setPast((p) => [...p, { at, boom }].slice(-6));
    hold(false);
  };
  useLoop((dt) => {
    if (!flight || !mine.current) return;
    time.current += dt;
    const now = Math.min(ROCKET_MAX, Math.exp(0.15 * time.current));
    if (now >= flight.crash) stop(flight.crash, flight.crash < ROCKET_MAX); else setMult(now);
  });
  const go = () => {
    if (!quiet({ type: 'casino', play: { game: 'rocket', bet: amount } })?.ok) return;
    time.current = 0; mine.current = true; setMult(1); setEnd(null);
    // Le solde du bas ne bouge plus tant que la fusée vole.
    hold(true);
  };
  const flying = !!flight && mine.current;
  const high = Math.min(1, Math.log(mult) / Math.log(12));
  return (
    <>
      <div className={`sky ${end?.boom ? 'boom' : ''}`}>
        <strong>{times(Math.floor(mult * 100) / 100)}</strong>
        <svg viewBox="0 0 320 190" aria-hidden="true"><path d={`M10 178Q${10 + high * 150} 178 ${20 + high * 250} ${168 - high * 120}`} fill="none" stroke="#ffd24a" strokeWidth="5" strokeLinecap="round" />
          <g transform={`translate(${24 + high * 250} ${160 - high * 120}) rotate(${70 - high * 30})`}>{end?.boom ? <path d="M0-28l7 16 17-8-8 17 18 5-18 6 8 16-17-7-7 17-6-17-17 7 8-16-18-6 18-5-8-17 17 8z" fill="#ff5a47" /> : <><path d="M0-24q12 10 9 32H-9Q-12-14 0-24z" fill="#fff" /><circle cy="-6" r="4" fill="#1746d1" /><path d="M-9 0l-8 12h8zM9 0l8 12H9z" fill="#ff5a47" />{flying && <path d="M-6 9h12L0 24z" fill="#ffd24a" />}</>}</g></svg>
        {end?.boom && <b>Explosée</b>}
      </div>
      <Gain n={end ? end.gain : null} />
      {flying ? <button className="primary cash-out" onPointerDown={() => stop(Math.floor(mult * 100) / 100, false)} onKeyDown={(e) => e.key === 'Enter' && stop(Math.floor(mult * 100) / 100, false)}>Encaisser {euros(flight.bet * (Math.floor(mult * 100) / 100))}</button>
        : <><Bet bet={amount} max={max} set={setBet} /><button className="primary" disabled={poor} onClick={go}>Décoller pour {euros(amount)}</button></>}
      {past.length > 0 && <p className="past">Derniers : {[...past].reverse().map((x, i) => <span key={i} className={x.boom ? 'down' : 'up'}>{times(Math.floor(x.at * 100) / 100)}</span>)}</p>}
      <p className="quiet">Elle peut exploser dès le départ. Une fois sur deux environ, elle n’atteint pas ×2. Sur 100 € joués, elle en rend 96 en moyenne.</p>
    </>
  );
}

/** Vingt-cinq cases, des bombes cachées. Chaque case sûre fait monter les gains. */
export function Mines(props: TableProps) {
  const { game, quiet, frozen } = props;
  const { max, amount, setBet, poor } = useBet(props);
  const [bombs, setBombs] = useState<number>(3);
  const m = game.casino.mines;
  const live = !!m && !m.done;
  const safe = m ? m.open.filter((x) => !m.bombs.includes(x)).length : 0;
  const pays = m ? minesPays(m.bombs.length, safe) : 1;
  return (
    <>
      <div className="field">{Array.from({ length: 25 }, (_, i) => {
        const open = m?.open.includes(i); const bomb = !!m && m.bombs.includes(i); const show = open || (m?.done && bomb);
        return <button key={i} aria-label={show ? (bomb ? 'Bombe' : 'Case sûre') : `Case ${i + 1}`} className={show ? (bomb ? (open ? 'bomb hit' : 'bomb') : 'safe') : ''} disabled={frozen || !live || open} onClick={() => quiet({ type: 'casino', play: { game: 'dig', cell: i } })}>
          {show && (bomb ? <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="14" r="7.5" fill="#22262e" /><path d="M16 8l3-3m0 0l2 1m-2-1l-1-2" stroke="#d98500" strokeWidth="2.2" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 7-8 11-8-11z" fill="#fff" /><path d="M4 10h16" stroke="#0f8a5f" strokeWidth="1.5" /></svg>)}
        </button>;
      })}</div>
      {live ? <>
        <p className="result">{safe ? <><b className="up">{times(Math.floor(pays * 100) / 100)}</b> soit {euros(m.bet * pays)}</> : `Mise ${euros(m.bet)}. Ouvre une case.`}</p>
        <button className="primary" disabled={frozen || !safe} onClick={() => quiet({ type: 'casino', play: { game: 'take' } })}>{safe ? `Encaisser ${euros(m.bet * pays)}` : 'Encaisser'}</button>
        <p className="quiet">Prochaine case : {times(Math.floor(minesPays(m.bombs.length, safe + 1) * 100) / 100)}, avec {Math.round(((25 - safe - m.bombs.length) / (25 - safe)) * 100)} % de chances.</p>
      </> : <>
        <Gain n={m?.done ? (m.done === 'pris' ? m.bet * (pays - 1) : -m.bet) : null} />
        <div className="choose" role="group" aria-label="Nombre de bombes">{MINE_CHOICES.map((n) => <button key={n} aria-pressed={bombs === n} onClick={() => setBombs(n)}>{n} bombes</button>)}</div>
        <Bet bet={amount} max={max} set={setBet} />
        <button className="primary" disabled={poor} onClick={() => quiet({ type: 'casino', play: { game: 'mines', bet: amount, bombs } })}>Jouer pour {euros(amount)}</button>
        <p className="quiet">Plus il y a de bombes, plus chaque case paie. Sur 100 € joués, la grille en rend 97 en moyenne.</p>
      </>}
    </>
  );
}

const ROWS = 10;
/** La bille rebondit dix fois et tombe dans une case. */
export function Plinko(props: TableProps) {
  const { game, quiet, hold } = props;
  const { max, amount, setBet, poor } = useBet(props);
  const [wild, setWild] = useState(false);
  const [step, setStep] = useState(-1);
  const [gain, setGain] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const { path } = game.casino;
  const falling = step >= 0 && step < ROWS;
  useEffect(() => {
    if (!falling) return;
    const id = setTimeout(() => { setStep(step + 1); if (step + 1 === ROWS) { setShown(true); hold(false); } }, 170);
    return () => clearTimeout(id);
  }, [step, falling, hold]);
  const go = () => {
    hold(true);
    const r = quiet({ type: 'casino', play: { game: 'plinko', bet: amount, wild } });
    if (!r?.ok) { hold(false); return; }
    setGain(r.gain ?? 0);
    if (calm()) { setStep(ROWS); setShown(true); hold(false); } else { setShown(false); setStep(0); }
  };
  const row = PLINKO[wild ? 'fou' : 'doux'];
  const right = path.slice(0, Math.max(0, step)).reduce((n, x) => n + x, 0);
  const x = 165 + (right * 2 - Math.max(0, step)) * 14; const y = 8 + Math.max(0, step) * 17;
  return (
    <>
      <div className="plinko"><svg viewBox="0 0 330 184" aria-hidden="true">{Array.from({ length: ROWS }, (_, r) => Array.from({ length: r + 1 }, (_, i) => <circle key={`${r}-${i}`} cx={165 + (i * 2 - r) * 14} cy={20 + r * 17} r="3" fill="#8b93a5" />))}
        {step >= 0 && <circle className="marble" r="7.5" fill="#ffd24a" style={{ transform: `translate(${x}px, ${y}px)` }} />}</svg>
        <ol>{row.map((n, i) => <li key={i} className={`${n >= 2 ? 'big' : n < 1 ? 'low' : ''} ${shown && step === ROWS && i === right ? 'on' : ''}`}>{String(n).replace('.', ',')}</li>)}</ol></div>
      <Gain n={shown ? gain : null} />
      <div className="choose" role="group" aria-label="Risque">{([[false, 'Tranquille'], [true, 'Risqué']] as const).map(([v, n]) => <button key={n} aria-pressed={wild === v} disabled={falling} onClick={() => { setWild(v); setShown(false); setStep(-1); }}>{n}</button>)}</div>
      <Bet bet={amount} max={max} set={setBet} disabled={falling} />
      <button className="primary" disabled={poor || falling} onClick={go}>Lâcher pour {euros(amount)}</button>
      <p className="quiet">Les cases du bord paient gros, mais la bille y tombe une fois sur 500. Sur 100 € joués, il en revient environ 97.</p>
    </>
  );
}

const FEATHERS = ['#6d7fa3', '#b97a50', '#0f8a5f', '#c86bb0', '#d98500'];
/** Cinq pigeons, cinq cotes. */
export function Race(props: TableProps) {
  const { game, quiet, hold } = props;
  const { max, amount, setBet, poor } = useBet(props);
  const [on, setOn] = useState(0);
  const [run, setRun] = useState<{ pace: number[]; gain: number; time: number } | null>(null);
  const [done, setDone] = useState(false);
  const { winner } = game.casino;
  const LENGTH = 4;
  const racing = !!run && !done;
  useLoop((dt) => {
    if (!run || done) return;
    const time = run.time + dt;
    setRun({ ...run, time });
    if (time >= LENGTH) { setDone(true); hold(false); }
  });
  const go = () => {
    hold(true);
    const r = quiet({ type: 'casino', play: { game: 'race', bet: amount, on } });
    if (!r?.ok) { hold(false); return; }
    setDone(calm());
    if (calm()) hold(false);
    setRun({ pace: PIGEONS.map(() => 0.78 + Math.random() * 0.16), gain: r.gain ?? 0, time: calm() ? LENGTH : 0 });
  };
  /** Avance d'un pigeon, de 0 à 1 : chacun a ses coups de fatigue, seul le gagnant finit. */
  const at = (i: number) => {
    if (!run) return 0;
    const t = Math.min(1, run.time / LENGTH);
    const end = i === winner ? 1 : run.pace[i];
    return Math.max(0, Math.min(1, t * end + 0.05 * Math.sin(t * Math.PI * (3 + i)) * (1 - t)));
  };
  return (
    <>
      <ul className="race" role="group" aria-label="Choisis ton pigeon">{PIGEONS.map((x, i) => (
        <li key={x.name}><button aria-pressed={on === i} disabled={racing} onClick={() => { setOn(i); setRun(null); setDone(false); }}>
          <span><b>{x.name}</b><em>{times(x.pays)}</em></span>
          <span className={`track ${done && run && winner === i ? 'first' : ''}`}><svg viewBox="0 0 34 26" aria-hidden="true" style={{ left: `calc(${at(i) * 100}% - ${at(i) * 34}px)` }}><path d="M3 12q8-6 16 0l4-6q5-3 7 2l3 2-3 1q-1 9-11 9-9 0-16-8z" fill={FEATHERS[i]} /><path d="M9 12q6 1 10 6-9 1-10-6z" fill="#0002" /><circle cx="27" cy="8" r="1.2" fill="#111" /><path d="M17 20v5M21 20v5" stroke="#d98500" strokeWidth="1.8" /></svg></span>
        </button></li>))}</ul>
      <p className="result" aria-live="polite">{done && run ? <>{PIGEONS[winner].name} gagne. <b className={run.gain > 0 ? 'up' : 'down'}>{signed(run.gain)}</b></> : '\u00a0'}</p>
      <Bet bet={amount} max={max} set={setBet} disabled={racing} />
      <button className="primary" disabled={poor || racing} onClick={go}>{euros(amount)} sur {PIGEONS[on].name}, rend {euros(amount * PIGEONS[on].pays)}</button>
      <p className="quiet">Chances de gagner : {PIGEONS.map((x) => `${x.name} ${Math.round(x.odds * 100)} %`).join(', ')}. Sur 100 € joués, il en revient environ 95.</p>
    </>
  );
}
