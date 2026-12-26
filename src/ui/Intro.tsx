import { useEffect, useRef, useState } from 'react';
import { rules } from '../config/balance';
import { activeBug, HUMAN, lawyerFee, ranking, type Action, type GameState, type IntroStep, type Outcome } from '../engine';
import { BugAlert } from './BugAlert';
import { Face } from './Face';
import { euros } from './format';
import { Plum } from './icons';
import { calm } from './jeux/outils';
import { Street } from './Street';

const BUILD_SECONDS = 10;
const ORDER: IntroStep[] = ['virement', 'passants', 'distributeur', 'chantier', 'bug', 'suspicion', 'avocat', 'rival'];
interface Props { game: GameState; act: (a: Action) => boolean; quiet: (a: Action) => Outcome | null; say: (text: string) => void }
interface Coin { id: number; x: number; y: number; dx: number; dy: number; delay: number }
let uid = 1;

/** Le début guidé : une phrase, une action. L'étape vit dans la partie, donc on la retrouve en rouvrant le jeu. */
export function Intro({ game, act, quiet, say }: Props) {
  const { step, count } = game.intro!;
  const me = game.players[HUMAN];
  const { intro: I, businesses } = rules(game);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [left, setLeft] = useState(BUILD_SECONDS);
  const send = (did: Extract<Action, { type: 'intro' }>['did']) => quiet({ type: 'intro', did });
  const sendRef = useRef(send);
  sendRef.current = send;

  // Dix secondes à l'écran. Si le jeu se ferme pendant ce temps, le chantier finit quand même.
  useEffect(() => {
    if (step !== 'chantier') return;
    const from = Date.now();
    const id = setInterval(() => {
      const rest = BUILD_SECONDS - (Date.now() - from) / 1000;
      setLeft(Math.max(0, rest));
      if (rest <= 0) { clearInterval(id); sendRef.current('chantier'); }
    }, 200);
    return () => clearInterval(id);
  }, [step]);

  /** Des pièces volent du passant jusqu'au solde. */
  const fly = (x: number, y: number) => {
    if (calm()) return;
    const app = document.querySelector('.app')?.getBoundingClientRect(); const cash = document.querySelector('.cash')?.getBoundingClientRect();
    if (!app || !cash) return;
    const fresh = Array.from({ length: 7 }, (_, i) => ({ id: uid++, x: x - app.left + (i % 3) * 12 - 12, y: y - app.top + (i % 2) * 10, dx: cash.left + 50 - x, dy: cash.top + 14 - y, delay: i * 0.05 }));
    setCoins((c) => [...c, ...fresh]);
    setTimeout(() => setCoins((c) => c.filter((k) => !fresh.some((f) => f.id === k.id))), 1200);
  };
  const bug = activeBug(game);
  const rival = ranking(game).find((p) => p.bot)!;
  const fee = lawyerFee(game, me);
  const atm = businesses.find((b) => b.id === 'atm')!;

  if (step === 'virement') return (
    <div className="intro-start">
      <div className="rain" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 94}%`, animationDelay: `${(i * 0.13) % 1.4}s` }} />)}</div>
      <p className="erreur">ERREUR 1000</p>
      <button className="jackpot" onClick={() => send('virement')}>+1 000 €<small>Touche l’argent</small></button>
      <div className="notif"><Plum size={34} /><p><b>Banque Mirabelle</b>Ne touchez à rien.</p></div>
      <button className="skip" onClick={() => send('passer')}>Passer</button>
    </div>
  );

  const line: Record<Exclude<IntroStep, 'virement'>, string> = {
    passants: `Tape ${I.passers - count} passant${I.passers - count > 1 ? 's' : ''} pour ${I.passers - count > 1 ? 'leurs pourboires' : 'son pourboire'}.`,
    distributeur: 'Touche le terrain pour y mettre un distributeur.',
    chantier: `Ton distributeur ouvre dans ${Math.ceil(left)} s.`,
    bug: 'L’appli bugue : la laverie est à moitié prix. Profites-en.',
    suspicion: 'La banque t’a vu. Touche ta suspicion, en haut à droite.',
    avocat: `À 100, ton compte gèle. Paie l’avocat pour la faire baisser.`,
    rival: `${rival.name} te cherche. Réponds.`,
  };
  return (
    <>
      <main className="intro">
        <Street game={game} quiet={quiet} say={say} paused={false} casino={() => {}} guide={{
          hint: step === 'passants', tap: (x, y) => { fly(x, y); send('passant'); }, share: step === 'chantier' ? 1 - left / BUILD_SECONDS : undefined,
          build: step === 'distributeur' ? { price: euros(atm.price), run: () => act({ type: 'intro', did: 'distributeur' }) } : undefined,
        }} />
        <section className="coach" aria-live="polite">
          <div className="dots" aria-hidden="true">{ORDER.map((x) => <i key={x} className={ORDER.indexOf(x) < ORDER.indexOf(step) ? 'on' : x === step ? 'now' : ''} />)}</div>
          <h2>{line[step]}</h2>
          {step === 'bug' && bug && !bug.exploitedBy.includes(HUMAN) && <BugAlert game={game} bug={bug} act={act} />}
          {step === 'avocat' && <button className="primary wide" disabled={me.cash < fee} onClick={() => act({ type: 'lawyer' })}>Payer l’avocat {euros(fee)}<small>Suspicion −{Math.round(Math.min(me.suspicion, rules(game).suspicion.lawyer.drop))}</small></button>}
          {step === 'rival' && <div className="taunt"><Face id={rival.id} size={64} /><q>Un distributeur ? Trop mignon. La banque, elle sera à moi.</q><div className="duo"><button onClick={() => send('reponse')}>On verra bien</button><button className="primary" onClick={() => send('reponse')}>Rêve toujours</button></div></div>}
          <button className="skip" onClick={() => send('passer')}>Passer</button>
        </section>
      </main>
      {coins.map((c) => <i key={c.id} className="flycoin" aria-hidden="true" style={{ left: c.x, top: c.y, animationDelay: `${c.delay}s`, ['--dx' as string]: `${c.dx}px`, ['--dy' as string]: `${c.dy}px` }} />)}
    </>
  );
}
