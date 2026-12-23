import { useRef, useState, type ComponentType } from 'react';
import { HUMAN, jobPay, jobTired, JOBS, robOdds, rulesOf, type GameState, type JobId } from '../engine';
import { euros } from './format';
import { JobIcon } from './icons';
import { Billets } from './jeux/Billets';
import { Chasse } from './jeux/Chasse';
import { Code } from './jeux/Code';
import { Eclair } from './jeux/Eclair';
import { Kebab } from './jeux/Kebab';
import { Livraison } from './jeux/Livraison';
import type { GameProps } from './jeux/outils';
import { bestScore, saveBest } from './storage';

const GAMES: Record<JobId, ComponentType<GameProps>> = { chasse: Chasse, kebab: Kebab, billets: Billets, livraison: Livraison, eclair: Eclair, code: Code };
const HOW: Record<JobId, string> = {
  chasse: 'Tape les bugs avant qu’ils filent. Les dorés valent triple. Ne touche pas aux inspecteurs.',
  kebab: 'Tape les ingrédients dans l’ordre du ticket. Après trois clients, le ticket s’efface : retiens-le. Une erreur coûte 2 secondes.',
  billets: 'Un faux billet a un seul défaut : nom mal écrit, feuille verte, portrait qui boude, numéros ou valeurs différents.',
  livraison: 'Tape à gauche ou à droite pour changer de voie. Ramasse les colis, évite les voitures. Trois vies.',
  eclair: 'Garde le doigt appuyé quand la courbe monte, lâche quand elle descend. 35 secondes.',
  code: 'Trouve les 4 couleurs dans le bon ordre. Une couleur peut revenir. Sept essais, sans chrono.',
};
export const HEIST: JobId[] = ['code', 'chasse', 'livraison'];
const HEIST_STEP = ['Ouvre le coffre', 'Coupe l’alarme', 'Prends la fuite'];

/** Ce qui se joue : un boulot, un duel, ou un gros coup en trois manches. */
export type Session = { kind: 'job'; job: JobId } | { kind: 'duel' } | { kind: 'heist'; target: number };

interface Props {
  game: GameState;
  session: Session;
  /** Remet le résultat au moteur. Renvoie le message à afficher. */
  onResult: (score: number) => string;
  onClose: () => void;
}

export function Arcade({ game, session, onResult, onClose }: Props) {
  const me = game.players[HUMAN];
  // Le duel disparaît de l'état une fois joué : on garde ses termes ici.
  const [duel] = useState(game.duel);
  const [phase, setPhase] = useState<'intro' | 'play' | 'end'>('intro');
  const [round, setRound] = useState(0);
  const [run, setRun] = useState(0);
  const scores = useRef<number[]>([]);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState('');
  const [record, setRecord] = useState(false);
  const job: JobId = session.kind === 'job' ? session.job : session.kind === 'duel' ? duel?.job ?? 'chasse' : HEIST[round];
  const spec = JOBS.find((j) => j.id === job)!;
  const Game = GAMES[job];
  const rival = duel && game.players[duel.bot];
  const target = session.kind === 'heist' ? game.players[session.target] : null;
  const average = () => scores.current.reduce((a, b) => a + b, 0) / Math.max(1, scores.current.length);

  const end = (n: number) => {
    setScore(n);
    scores.current.push(n);
    const better = n > bestScore(job);
    if (better) saveBest(job, n);
    setRecord(better && n > 0);
    if (session.kind !== 'heist') setMessage(onResult(n));
    else if (round === HEIST.length - 1) setMessage(onResult(average()));
    setPhase('end');
  };
  const again = () => { setRun(run + 1); setPhase('play'); };
  const more = session.kind === 'heist' && round < HEIST.length - 1;
  const R = rulesOf(game);

  return (
    <div className="arcade" role="dialog" aria-modal="true" aria-label={spec.name}>
      <header><h2>{session.kind === 'heist' ? `Gros coup : ${HEIST_STEP[round]}` : session.kind === 'duel' ? `Duel contre ${rival?.name}` : spec.name}</h2>
        {phase !== 'play' && !(session.kind === 'heist' && round > 0 && more) && <button onClick={onClose}>Fermer</button>}</header>
      {phase === 'intro' && (
        <div className="scene">
          <JobIcon id={job} />
          <p className="best">{session.kind === 'job' && (bestScore(job) ? <>Record <b>{bestScore(job)}</b></> : 'Première fois ? Prends ton temps.')}
            {session.kind === 'duel' && duel && <>Fais au moins <b>{duel.score}</b> pour gagner {euros(duel.bet)}</>}
            {session.kind === 'heist' && target && <>Cible : <b>{target.name}</b>, {euros(target.vault)} au coffre</>}</p>
          {session.kind !== 'job' && <h3>{spec.name}</h3>}
          <p>{HOW[job]}</p>
          {session.kind === 'job' && <p className="quiet">{jobTired(game) ? 'Tu as déjà beaucoup travaillé aujourd’hui : paie réduite jusqu’à minuit, expérience entière.' : `Un score de 60 rapporte environ ${euros(jobPay(game, me, 60))}.`} À partir de 40, tes chantiers avancent.</p>}
          {session.kind === 'heist' && round === 0 && <p className="quiet">Trois manches. Plus tu es adroit, plus tu as de chances : {Math.round(robOdds(me, 0) * 100)} % au pire, {Math.round(robOdds(me, 100) * 100)} % au mieux. Suspicion +{R.suspicion.rob} dans tous les cas.</p>}
          <button className="primary" onClick={() => setPhase('play')}>C’est parti</button>
        </div>
      )}
      {phase === 'play' && <div className="scene" key={`${round}-${run}`}><Game onEnd={end} /></div>}
      {phase === 'end' && (
        <div className="scene">
          <p className="note">{score}<small> sur 100</small></p>
          {record && <p className="record">Nouveau record !</p>}
          {session.kind === 'duel' && duel && <h3>{score >= duel.score ? `${rival?.name} fait semblant de n’avoir rien vu.` : `${rival?.name} danse sur le comptoir.`}</h3>}
          {message && <p className="gain">{message}</p>}
          {more ? <button className="primary" onClick={() => { setRound(round + 1); setPhase('intro'); }}>Manche suivante</button>
            : session.kind === 'job' ? <><button className="primary" onClick={again}>Rejouer</button><button onClick={onClose}>Retour à la rue</button></>
              : <button className="primary" onClick={onClose}>Continuer</button>}
        </div>
      )}
    </div>
  );
}
