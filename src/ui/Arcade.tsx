import { useRef, useState, type ComponentType } from 'react';
import { HUMAN, jobPay, jobTired, JOBS, robOdds, levelOf, rulesOf, topTier, type Action, type GameState, type JobId } from '../engine';
import { euros } from './format';
import { JobIcon } from './icons';
import { Billets } from './jeux/Billets';
import { Caisse } from './jeux/Caisse';
import { Chantier } from './jeux/Chantier';
import { Chasse } from './jeux/Chasse';
import { Code } from './jeux/Code';
import { Dj } from './jeux/Dj';
import { Eclair } from './jeux/Eclair';
import { Kebab } from './jeux/Kebab';
import { Livraison } from './jeux/Livraison';
import type { GameProps } from './jeux/outils';
import { Plateau } from './jeux/Plateau';
import { Plomberie } from './jeux/Plomberie';
import { Tri } from './jeux/Tri';
import { Vestiaire } from './jeux/Vestiaire';
import { Vitres } from './jeux/Vitres';
import { bestScore, saveBest } from './storage';

const GAMES: Record<JobId, ComponentType<GameProps>> = { chasse: Chasse, kebab: Kebab, billets: Billets, livraison: Livraison, eclair: Eclair, code: Code, caisse: Caisse, vitres: Vitres, tri: Tri, chantier: Chantier, vestiaire: Vestiaire, plomberie: Plomberie, plateau: Plateau, dj: Dj };
const HOW: Record<JobId, string> = {
  chasse: 'Tape les bugs, pas les inspecteurs. Les bugs blindés demandent deux coups. Ceux que tu laisses filer font baisser ta note.',
  kebab: 'Tape les ingrédients dans l’ordre du ticket. Il s’efface vite. Une erreur coûte 3 secondes et le client.',
  billets: 'Un faux billet a un seul défaut. Vérifie le nom, la feuille, le visage, le cadre et les chiffres.',
  livraison: 'Gauche ou droite pour changer de voie. Ramasse les colis, évite le reste.',
  eclair: 'Appuie pour acheter, lâche pour vendre. En normal et plus, chaque achat coûte des frais.',
  code: 'Trouve les couleurs et leur ordre. Une couleur peut revenir. Le temps est compté.',
  caisse: 'Rends la monnaie juste, avec les pièces et les billets. En normal et plus, c’est toi qui calcules.',
  vitres: 'Frotte la vitre du doigt sans la lâcher. Les taches foncées demandent plusieurs passages, les autocollants font perdre du temps.',
  tri: 'Envoie chaque colis du bon côté. La consigne écrite sur les boutons change en route.',
  chantier: 'Lâche chaque étage pile au-dessus du précédent. Ce qui dépasse est perdu.',
  vestiaire: 'Retiens où sont les affaires, puis rends-les. En dur et plus, certaines changent de place.',
  plomberie: 'Touche les tuyaux pour les tourner et amener l’eau jusqu’à la sortie.',
  plateau: 'Garde le plateau droit : appuie du côté opposé à la pente, par petits coups.',
  dj: 'Tape la piste quand la note passe la ligne blanche.',
};
export const TIERS = ['Facile', 'Normal', 'Dur', 'Infernal'];
export const HEIST: JobId[] = ['code', 'chasse', 'livraison'];
const HEIST_STEP = ['Ouvre le coffre', 'Coupe l’alarme', 'Prends la fuite'];

/** Ce qui se joue : un boulot, un duel, ou un gros coup en trois manches. */
export type Session = { kind: 'casino' } | { kind: 'job'; job: JobId } | { kind: 'task'; job: JobId; title: string; /** Un seul essai, même raté. */ once?: boolean; send: (score: number) => Action } | { kind: 'friend'; job: JobId; title: string; finish: (score: number) => string } | { kind: 'duel' } | { kind: 'heist'; target: number };

/** Un mini-jeu au hasard parmi ceux déjà ouverts, pour réparer ou aider soi-même. */
export const randomJob = (game: GameState): JobId => {
  const open = JOBS.filter((j) => j.level <= levelOf(game, game.players[HUMAN]) && j.id !== 'code');
  return open[Math.floor(Math.random() * open.length)].id;
};

interface Props {
  game: GameState;
  session: Exclude<Session, { kind: 'casino' }>;
  /** Remet le résultat au moteur. Renvoie le message à afficher. */
  onResult: (score: number, tier: number) => string;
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
  const jobId = session.kind === 'job' ? session.job : null;
  const top = jobId ? topTier(me, jobId) : 3;
  const [chosen, setChosen] = useState(() => (jobId && bestScore(jobId, 1) >= 70 ? Math.min(2, top) : 1));
  // Un duel impose sa difficulté. Un gros coup est plus dur quand le coffre est plein.
  const [heistTier] = useState(() => (session.kind === 'heist' && game.players[session.target].vault > 5000 ? 2 : 1));
  const tier = session.kind === 'job' ? chosen : session.kind === 'duel' ? duel?.tier ?? 1 : heistTier;
  const job: JobId = session.kind === 'job' || session.kind === 'task' || session.kind === 'friend' ? session.job : session.kind === 'duel' ? duel?.job ?? 'chasse' : HEIST[round];
  const spec = JOBS.find((j) => j.id === job)!;
  const Game = GAMES[job];
  const rival = duel && game.players[duel.bot];
  const target = session.kind === 'heist' ? game.players[session.target] : null;
  const average = () => scores.current.reduce((a, b) => a + b, 0) / Math.max(1, scores.current.length);

  const end = (n: number) => {
    setScore(n);
    scores.current.push(n);
    const better = n > bestScore(job, tier);
    if (better) saveBest(job, tier, n);
    setRecord(better && n > 0);
    if (session.kind !== 'heist') setMessage(onResult(n, tier));
    else if (round === HEIST.length - 1) setMessage(onResult(average(), tier));
    setPhase('end');
  };
  const again = () => { setRun(run + 1); setPhase('play'); };
  const more = session.kind === 'heist' && round < HEIST.length - 1;
  const R = rulesOf(game);

  return (
    <div className="arcade" role="dialog" aria-modal="true" aria-label={spec.name}>
      <header><h2>{session.kind === 'heist' ? `Gros coup : ${HEIST_STEP[round]}` : session.kind === 'duel' ? `Duel contre ${rival?.name}` : session.kind === 'task' || session.kind === 'friend' ? session.title : spec.name}</h2>
        {phase !== 'play' && !(session.kind === 'heist' && round > 0 && more) && <button onClick={onClose}>Fermer</button>}</header>
      {phase === 'intro' && (
        <div className="scene">
          <JobIcon id={job} />
          {session.kind !== 'job' && <h3>{spec.name}, {TIERS[tier].toLowerCase()}</h3>}
          <p>{HOW[job]}</p>
          {session.kind === 'duel' && duel && <p>Il faut <b>{duel.score}</b> ou plus. Mise : {euros(duel.bet)}.</p>}
          {session.kind === 'heist' && round === 0 && target && <p>{target.name} a {euros(target.vault)} au coffre. Trois manches, et ta moyenne donne tes chances : de {Math.round(robOdds(me, 0) * 100)} à {Math.round(robOdds(me, 100) * 100)} %. Suspicion +{R.suspicion.rob}.</p>}
          {session.kind === 'job' && (
            <div className="tiers" role="group" aria-label="Difficulté">
              {TIERS.map((n, t) => <button key={n} aria-pressed={t === tier} disabled={t > top} onClick={() => setChosen(t)}><b>{n}</b><span>{t > top ? `${R.life.unlock} en ${TIERS[t - 1].toLowerCase()}` : `${euros(jobPay(game, me, 60, t))} pour 60`}</span><span>{t > top ? '' : bestScore(job, t) ? `Record ${bestScore(job, t)}` : ''}</span></button>)}
            </div>
          )}
          {session.kind === 'friend' && <p className="quiet">Un seul essai. Le meilleur score emporte la mise.</p>}
          {session.kind === 'task' && <p className="quiet">{session.once ? `Un seul essai. ${R.life.passMark} ou plus baisse un peu le prix, 70 ou plus le baisse deux fois plus.` : `Il faut ${R.life.passMark} ou plus.`}</p>}
          {session.kind === 'job' && <p className="quiet">Sous {R.life.passMark}, tu n’es pas payé.{jobTired(game) && ' Paie réduite jusqu’à minuit.'}</p>}
          <button className="primary" onClick={() => setPhase('play')}>Commencer</button>
        </div>
      )}
      {phase === 'play' && <div className="scene" key={`${round}-${run}`}><Game tier={tier} onEnd={end} /></div>}
      {phase === 'end' && (
        <div className="scene">
          <p className="note">{score}<small> / 100{session.kind === 'job' && `, ${TIERS[tier].toLowerCase()}`}</small></p>
          {record && <p className="record">Record battu</p>}
          {message && <p className="gain">{message}</p>}
          {more ? <button className="primary" onClick={() => { setRound(round + 1); setPhase('intro'); }}>Manche suivante</button>
            : session.kind === 'task' && !session.once && score < R.life.passMark ? <><button className="primary" onClick={again}>Réessayer</button><button onClick={onClose}>Quitter</button></>
            : session.kind === 'job' ? <><button className="primary" onClick={again}>Rejouer</button><button onClick={() => setPhase('intro')}>Changer de difficulté</button><button onClick={onClose}>Quitter</button></>
              : <button className="primary" onClick={onClose}>Quitter</button>}
        </div>
      )}
    </div>
  );
}
