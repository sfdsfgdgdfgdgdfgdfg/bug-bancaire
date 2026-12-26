import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { HUMAN, handValue, maxBet, RED, REELS, roulettePays, slotPays, TWO_CHERRIES, type Action, type GameState, type Outcome, type RouletteBet } from '../engine';
import { euros, signed } from './format';
import { calm } from './jeux/outils';

type Table = 'slots' | 'roulette' | 'blackjack';
interface Props { game: GameState; quiet: (a: Action) => Outcome | null; onClose: () => void; frozen: boolean }
/** `hold` fige le solde affiché pendant un tirage, pour ne pas dévoiler le résultat. */
type TableProps = Props & { hold: (on: boolean) => void };

/** Mises toutes prêtes, en part du solde. */
const QUICK: [number, string][] = [[0.1, '10 %'], [0.25, '25 %'], [0.5, '50 %'], [1, 'Tout']];
const part = (max: number, share: number) => Math.max(1, Math.floor(max * share));

function Symbol({ id }: { id: number }) {
  return (
    <svg viewBox="0 0 60 60" aria-label={REELS[id].name} role="img">
      {id === 0 && <><path d="M20 40C22 22 32 12 44 8M42 42C42 26 42 16 44 8" stroke="#3f6b35" strokeWidth="3" fill="none" /><circle cx="19" cy="43" r="10" fill="#c22b22" /><circle cx="42" cy="45" r="10" fill="#c22b22" /></>}
      {id === 1 && <><ellipse cx="30" cy="31" rx="21" ry="15" fill="#f2d024" transform="rotate(-25 30 31)" /><path d="M48 18l6-4M12 44l-6 3" stroke="#d3ae0c" strokeWidth="6" strokeLinecap="round" /></>}
      {id === 2 && <><path d="M12 42c6-4 5-9 6-17 1-7 5-12 12-12s11 5 12 12c1 8 0 13 6 17z" fill="#dd9200" /><circle cx="30" cy="48" r="5" fill="#8a5a00" /><path d="M26 12a4 4 0 0 1 8 0" stroke="#8a5a00" strokeWidth="3" fill="none" /></>}
      {id === 3 && <><path d="M6 20h48v20H6z" fill="#14051f" /><text x="30" y="36" fontSize="17" fontWeight="800" textAnchor="middle" fill="#fff">BAR</text></>}
      {id === 4 && <><circle cx="29" cy="36" r="18" fill="#f7b916" /><path d="M29 18c0-9 7-12 16-12 0 8-7 12-16 12z" fill="#e2574a" /><path d="M28 20c-6 8-6 22 0 32" stroke="#c98400" strokeWidth="2.5" fill="none" /></>}
      {id === 5 && <path d="M12 10h36v9C38 28 33 38 32 52H20c1-13 7-23 15-31H12z" fill="#c22b22" />}
    </svg>
  );
}

/** La mise : on tape la somme voulue, ou on choisit un montant tout prêt. Toujours entre 1 € et la mise maximale. */
function Bet({ bet, max, set, disabled }: { bet: number; max: number; set: (n: number) => void; disabled?: boolean }) {
  const id = useId();
  // Texte en cours de frappe : la case peut être vide un instant sans changer la mise.
  const [text, setText] = useState<string | null>(null);
  const type = (raw: string) => {
    const digits = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 15);
    const n = Math.min(max, Number(digits));
    setText(digits && String(n));
    if (n >= 1) set(n);
  };
  return (
    <div className="stake">
      <div className="stake-row">
        <label htmlFor={id}>Ta mise<small>Jusqu’à {euros(max)}, tout ton solde</small></label>
        <span><input id={id} inputMode="numeric" autoComplete="off" disabled={disabled} value={text ?? String(bet)} onFocus={(e) => e.target.select()} onChange={(e) => type(e.target.value)} onBlur={() => setText(null)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />€</span>
      </div>
      <div className="bet" role="group" aria-label="Mises rapides">{QUICK.map(([share, name]) => <button key={name} aria-pressed={bet === part(max, share)} disabled={disabled || max < 1} onClick={() => { setText(null); set(part(max, share)); }}>{name}</button>)}</div>
    </div>
  );
}

function Slots({ game, quiet, frozen, hold }: TableProps) {
  const me = game.players[HUMAN];
  const max = maxBet(me);
  const [bet, setBet] = useState(() => part(max, 0.02));
  const [spin, setSpin] = useState<number[] | null>(null);
  const [stopped, setStopped] = useState(3);
  const [won, setWon] = useState<number | null>(null);
  const reels = game.casino.reels;
  const amount = Math.min(bet, max);
  useEffect(() => {
    if (stopped >= 3) return;
    const flip = setInterval(() => setSpin([0, 1, 2].map(() => Math.floor(Math.random() * 6))), 90);
    const stop = setTimeout(() => setStopped(stopped + 1), 480);
    return () => { clearInterval(flip); clearTimeout(stop); };
  }, [stopped]);
  const play = () => {
    hold(true);
    const r = quiet({ type: 'casino', play: { game: 'slots', bet: amount } });
    if (!r?.ok) { hold(false); return; }
    setWon(r.gain ?? 0);
    setStopped(calm() ? 3 : 0);
  };
  const done = stopped >= 3;
  useEffect(() => { if (done) hold(false); }, [done, won, hold]);
  return (
    <>
      <div className="reels">{[0, 1, 2].map((i) => <span key={i}><Symbol id={i < stopped || !spin ? reels[i] : spin[i]} /></span>)}</div>
      <p className="result" aria-live="polite">{!done || won === null ? '\u00a0' : won > 0 ? <b className="up">{signed(won)}</b> : <b className="down">{signed(won)}</b>}</p>
      <Bet bet={amount} max={max} set={setBet} disabled={!done} />
      <button className="primary" disabled={frozen || !done || amount < 1 || me.cash < amount} onClick={play}>Lancer pour {euros(amount)}</button>
      <table><caption>Gains pour 1 € misé</caption><tbody>
        {REELS.map((r, i) => ({ r, i })).reverse().map(({ r, i }) => <tr key={r.id}><td>3 × {r.name}</td><td>{slotPays([i, i, i])} €</td></tr>)}
        <tr><td>2 × Cerise</td><td>{String(TWO_CHERRIES).replace('.', ',')} €</td></tr></tbody></table>
      <p className="quiet">Une partie sur cinq environ rend de l’argent. Sur 100 € joués, la machine en rend 93 en moyenne.</p>
    </>
  );
}

const SPOTS: [RouletteBet, string][] = [['rouge', 'Rouge'], ['noir', 'Noir'], ['pair', 'Pair'], ['impair', 'Impair'], ['d1', '1 à 12'], ['d2', '13 à 24'], ['d3', '25 à 36']];
const color = (n: number) => (n === 0 ? 'zero' : RED.includes(n) ? 'red' : 'black');

function Roulette({ game, quiet, frozen, hold }: TableProps) {
  const me = game.players[HUMAN];
  const max = maxBet(me);
  const [bet, setBet] = useState(() => part(max, 0.02));
  const [on, setOn] = useState<RouletteBet>('rouge');
  const [ball, setBall] = useState<{ n: number; left: number; gain: number } | null>(null);
  const [show, setShow] = useState(0);
  const amount = Math.min(bet, max);
  const numbers = game.casino.numbers;
  useEffect(() => {
    if (!ball?.left) return;
    const id = setTimeout(() => { setShow(ball.left === 1 ? ball.n : Math.floor(Math.random() * 37)); setBall({ ...ball, left: ball.left - 1 }); }, 60 + (16 - ball.left) ** 2 * 1.4);
    return () => clearTimeout(id);
  }, [ball]);
  const play = () => {
    hold(true);
    const r = quiet({ type: 'casino', play: { game: 'roulette', bet: amount, on } });
    if (r?.ok) setBall({ n: -1, left: calm() ? 1 : 16, gain: r.gain ?? 0 });
    else hold(false);
  };
  // Le numéro sorti arrive avec le nouvel état, juste après l'action.
  useEffect(() => { if (ball?.n === -1) setBall({ ...ball, n: numbers[numbers.length - 1] }); }, [ball, numbers]);
  const rolling = !!ball?.left;
  useEffect(() => { if (ball && !rolling) hold(false); }, [ball, rolling, hold]);
  const past = rolling ? numbers.slice(0, -1) : numbers;
  const last = ball ? show : numbers[numbers.length - 1];
  return (
    <>
      <div className={`ball ${last === undefined ? 'none' : color(last)}`}>{last ?? '–'}</div>
      <p className="result" aria-live="polite">{rolling || !ball ? '\u00a0' : <b className={ball.gain > 0 ? 'up' : 'down'}>{signed(ball.gain)}</b>}</p>
      <div className="spots">{SPOTS.map(([id, name]) => <button key={name} aria-pressed={on === id} className={id === 'rouge' ? 'red' : id === 'noir' ? 'black' : ''} disabled={rolling} onClick={() => setOn(id)}>{name}</button>)}</div>
      <div className="numbers" role="group" aria-label="Miser sur un numéro">{Array.from({ length: 37 }, (_, n) => <button key={n} aria-pressed={on === n} className={color(n)} disabled={rolling} onClick={() => setOn(n)}>{n}</button>)}</div>
      <Bet bet={amount} max={max} set={setBet} disabled={rolling} />
      <button className="primary" disabled={frozen || rolling || amount < 1 || me.cash < amount} onClick={play}>{euros(amount)} sur {typeof on === 'number' ? `le ${on}` : SPOTS.find(([id]) => id === on)![1].toLowerCase()}, rend {euros(amount * (typeof on === 'number' ? 36 : roulettePays(on, { rouge: 1, noir: 2, pair: 2, impair: 1, d1: 1, d2: 13, d3: 25 }[on])))}</button>
      {past.length > 0 && <p className="past">Derniers : {[...past].reverse().map((n, i) => <span key={i} className={color(n)}>{n}</span>)}</p>}
      <p className="quiet">Un seul zéro, qui fait perdre tous les autres paris. Sur 100 € joués, la table en rend 97 en moyenne.</p>
    </>
  );
}

const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
const Card = ({ n, i }: { n: number; i: number }) => {
  const red = (n + i) % 2 === 0;
  return <span className={`card ${red ? 'red' : ''}`} aria-label={RANK[n]}>{RANK[n]}<svg viewBox="0 0 20 20" aria-hidden="true"><path d={red ? 'M10 18L2 9c-2-5 5-9 8-4 3-5 10-1 8 4z' : 'M10 2l7 9c2 5-4 6-6 3l1 4H8l1-4c-2 3-8 2-6-3z'} fill="currentColor" /></svg></span>;
};
const RESULT = { gagne: 'Gagné', perdu: 'Perdu', egalite: 'Égalité, mise rendue', blackjack: 'Blackjack', saute: 'Au-dessus de 21, perdu' };

function Blackjack({ game, quiet, frozen }: Props) {
  const me = game.players[HUMAN];
  const h = game.casino.hand;
  const max = maxBet(me);
  const [bet, setBet] = useState(() => part(max, 0.02));
  const amount = Math.min(bet, max);
  const live = !!h && !h.result;
  const act = (g: 'hit' | 'stand' | 'double') => quiet({ type: 'casino', play: { game: g } });
  return (
    <>
      <div className="felt">
        <p>Banque{h && ` : ${handValue(h.dealer)}`}</p>
        <div className="cards">{h ? <>{h.dealer.map((n, i) => <Card key={i} n={n} i={i} />)}{live && <span className="card back" />}</> : <><span className="card back" /><span className="card back" /></>}</div>
        <p>Toi{h && ` : ${handValue(h.player)}`}</p>
        <div className="cards">{h ? h.player.map((n, i) => <Card key={i} n={n} i={i + 1} />) : <><span className="card back" /><span className="card back" /></>}</div>
      </div>
      <p className="result" aria-live="polite">{h?.result ? <b className={['gagne', 'blackjack'].includes(h.result) ? 'up' : h.result === 'egalite' ? '' : 'down'}>{RESULT[h.result]}{h.result === 'egalite' ? '' : `, ${signed(h.result === 'gagne' ? h.bet : h.result === 'blackjack' ? h.bet * 1.5 : -h.bet)}`}</b> : live ? `Mise ${euros(h.bet)}` : '\u00a0'}</p>
      {live ? <div className="moves"><button className="primary" disabled={frozen} onClick={() => act('hit')}>Carte</button><button className="primary" disabled={frozen} onClick={() => act('stand')}>Rester</button><button disabled={frozen || h.player.length !== 2 || me.cash < h.bet} onClick={() => act('double')}>Doubler</button></div>
        : <><Bet bet={amount} max={max} set={setBet} /><button className="primary" disabled={frozen || amount < 1 || me.cash < amount} onClick={() => quiet({ type: 'casino', play: { game: 'deal', bet: amount } })}>Distribuer pour {euros(amount)}</button></>}
      <p className="quiet">La banque tire jusqu’à 17. Un blackjack rend 2,5 fois la mise. Bien joué, la table rend environ 98 € sur 100.</p>
    </>
  );
}

export function Casino(props: Props) {
  const { game, onClose } = props;
  const me = game.players[HUMAN];
  const [held, setHeld] = useState<number | null>(null);
  const cash = useRef(me.cash);
  cash.current = me.cash;
  const hold = useCallback((on: boolean) => setHeld(on ? cash.current : null), []);
  const [table, setTable] = useState<Table>(game.casino.hand && !game.casino.hand.result ? 'blackjack' : 'slots');
  return (
    <div className="arcade casino" role="dialog" aria-modal="true" aria-label="Casino">
      <header><h2>Casino</h2><span className="purse">{euros(held ?? me.cash)}</span><button onClick={onClose}>Fermer</button></header>
      <div className="switch" role="group" aria-label="Table">{([['slots', 'Machine'], ['roulette', 'Roulette'], ['blackjack', 'Blackjack']] as const).map(([id, n]) => <button key={id} aria-pressed={table === id} disabled={held !== null} onClick={() => setTable(id)}>{n}</button>)}</div>
      <div className="scene">
        {table === 'slots' ? <Slots {...props} hold={hold} /> : table === 'roulette' ? <Roulette {...props} hold={hold} /> : <Blackjack {...props} />}
        {me.stats.casinoPlays > 0 && held === null && <p className="ledger">Depuis le début : {me.stats.casinoPlays} mises, <b className={me.stats.casinoNet >= 0 ? 'up' : 'down'}>{signed(me.stats.casinoNet)}</b></p>}
      </div>
    </div>
  );
}
