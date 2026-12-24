import { useEffect, useRef, useState } from 'react';
import { Face } from './Face';
import { calm, roll, useLoop } from './jeux/outils';

type Kind = 'fan' | 'arnaque' | 'insulte';
interface Message { id: number; who: string; text: string; kind: Kind }

const TEXTS: Record<Kind, string[]> = {
  fan: [
    'J’en ai pris pour 20 €, j’ai bien fait ?', 'Salut depuis Lyon !', 'C’est quoi la suite pour le coin ?', 'Mon frère est dedans aussi', 'J’adore le nom', 'Tu fais un direct demain ?',
    'Je découvre, tu peux expliquer ?', 'Ma mère te regarde', 'Le logo est trop bien', 'On est combien à en avoir ?', 'Première fois que j’achète un truc comme ça', 'Tu peux dire bonjour à Inès ?',
    'Ça monte depuis hier non ?', 'T’as commencé comment ?', 'Franchement continue', 'Un petit mot pour mon anniversaire ?',
  ],
  arnaque: [
    'Gagne 500 € en cliquant sur mon lien', 'Donne ton mot de passe pour vérifier ton compte', 'Envoie-moi 1 jeton, je t’en rends 10', 'Je suis le vrai créateur, suivez-moi', 'Offre gratuite, il me faut juste ta carte',
    'Vire l’argent sur ce compte, vite', 'Je vends des comptes piratés', 'Clique avant la fermeture du site', 'Le support te demande ton code', 'Double tes jetons ici, sans risque',
  ],
  insulte: ['T’es nul, ferme ton direct', 'Votre coin c’est de la m****', 'Bande de moutons', 'Il est moche lui', 'Personne t’aime, arrête', 'Va te cacher', 'Pire direct de l’année', 'Dégage'],
};
const NAMES = ['lulu_69', 'momo93', 'Inès', 'sam_bzh', 'Rachid', 'Ophélie', 'dylan4000', 'Yanis', 'Corinne', 'Théo', 'Fatou', 'le_vrai_Gégé', 'marie-jo', 'Bastien', 'nadia.b'];
const TOTAL = 16;
/** Secondes pour répondre : large au début, plus serré à la fin. */
const timeFor = (n: number) => 6.5 - (n / TOTAL) * 2.5;

/** Seize messages, sans deux fois le même : un peu plus de fans que de gens à virer. */
function script(): Message[] {
  const kinds: Kind[] = [...Array<Kind>(9).fill('fan'), ...Array<Kind>(4).fill('arnaque'), ...Array<Kind>(3).fill('insulte')].sort(() => Math.random() - 0.5);
  // On commence toujours par un fan, le temps de prendre le coup.
  kinds.splice(kinds.indexOf('fan'), 1);
  const pools = { fan: [...TEXTS.fan], arnaque: [...TEXTS.arnaque], insulte: [...TEXTS.insulte] };
  return (['fan', ...kinds] as Kind[]).map((kind, id) => ({ id, kind, who: NAMES[roll(NAMES.length)], text: pools[kind].splice(roll(pools[kind].length), 1)[0] }));
}

interface Props { emoji: string; name: string; onEnd: (score: number) => string; onClose: () => void }

/** Un direct : un message à la fois, on répond ou on vire. Rien ne bouge pendant qu'on lit. */
export function Direct({ emoji, name, onEnd, onClose }: Props) {
  const [phase, setPhase] = useState<'intro' | 'live' | 'end'>('intro');
  const [result, setResult] = useState({ score: 0, viewers: 0, message: '' });
  return (
    <div className="arcade live" role="dialog" aria-modal="true" aria-label="Direct">
      <header><h2>{phase === 'live' ? name : 'Direct'}</h2>{phase !== 'live' && <button onClick={onClose}>Fermer</button>}</header>
      {phase === 'intro' && (
        <div className="scene">
          <h3>{TOTAL} messages à traiter</h3>
          <p>Un fan te parle ? <b>Réponds</b>. Une arnaque ou une insulte ? <b>Vire</b>.</p>
          <p className="quiet">Chaque bonne décision fait venir du monde. Plus tu en réussis, plus ça achète.</p>
          <button className="primary" onClick={() => setPhase('live')}>Lancer le direct</button>
        </div>
      )}
      {phase === 'live' && <Show emoji={emoji} onEnd={(score, viewers) => { setResult({ score, viewers, message: onEnd(score) }); setPhase('end'); }} />}
      {phase === 'end' && (
        <div className="scene">
          <p className="note">{result.viewers}<small> spectateurs</small></p>
          <p>{Math.round((result.score / 100) * TOTAL)} bonnes décisions sur {TOTAL}.</p>
          <p className="gain">{result.message}</p>
          <button className="primary" onClick={onClose}>Revenir au coin</button>
        </div>
      )}
    </div>
  );
}

function Show({ emoji, onEnd }: { emoji: string; onEnd: (score: number, viewers: number) => void }) {
  const [list] = useState(script);
  const [at, setAt] = useState(0);
  const [viewers, setViewers] = useState(24);
  const [rest, setRest] = useState(1);
  /** Retour sur la dernière décision, affiché un court instant avant le message suivant. */
  const [verdict, setVerdict] = useState<{ ok: boolean; text: string; delta: number } | null>(null);
  const good = useRef(0);
  const age = useRef(0);
  const m = list[at];

  const decide = (choice: 'repondre' | 'virer' | null) => {
    if (verdict) return;
    const ok = choice !== null && (choice === 'repondre') === (m.kind === 'fan');
    if (ok) good.current++;
    const delta = ok ? 8 + roll(9) + Math.floor(viewers * 0.08) : -Math.min(viewers - 5, 6 + Math.floor(viewers * 0.06));
    const text = ok ? (m.kind === 'fan' ? 'Il est ravi' : 'Viré') : choice === null ? 'Trop tard' : m.kind === 'fan' ? 'C’était un fan' : m.kind === 'arnaque' ? 'C’était une arnaque' : 'C’était une insulte';
    setVerdict({ ok, text, delta });
    setViewers(Math.max(5, viewers + delta));
  };
  useEffect(() => {
    if (!verdict) return;
    const id = setTimeout(() => {
      if (at + 1 >= TOTAL) { onEnd(Math.round((good.current / TOTAL) * 100), viewers); return; }
      age.current = 0;
      setRest(1);
      setVerdict(null);
      setAt(at + 1);
    }, verdict.ok ? 480 : 1000);
    return () => clearTimeout(id);
  // `onEnd` change à chaque rendu du parent : le relancer remettrait le délai à zéro.
  }, [verdict, at]);
  // Le premier message attend autant qu'il faut : le chrono ne part qu'ensuite.
  useLoop((dt) => {
    if (verdict || at === 0) return;
    age.current += dt;
    const left = Math.max(0, 1 - age.current / timeFor(at));
    const shown = Math.ceil(left * 25) / 25;
    if (shown !== rest) setRest(shown);
    if (left <= 0) decide(null);
  });
  const key = useRef(decide);
  key.current = decide;
  useEffect(() => {
    const press = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') key.current('virer'); if (e.key === 'ArrowRight') key.current('repondre'); };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  return (
    <div className="show">
      <div className="studio">
        <span className="onair">EN DIRECT</span>
        <span className="seen">{viewers} spectateurs{verdict && <b className={verdict.ok ? 'up' : 'down'}> {verdict.delta >= 0 ? '+' : '−'}{Math.abs(verdict.delta)}</b>}</span>
        <div className="host"><Face id={0} size={84} /><span aria-hidden="true">{emoji}</span></div>
        {!calm() && verdict?.ok && <i key={at} className="heart" aria-hidden="true" />}
      </div>
      <p className="step">Message {at + 1} sur {TOTAL}</p>
      <div className={`message ${verdict ? (verdict.ok ? 'ok' : 'ko') : ''}`} aria-live="polite"><b>{m.who}</b><p>{m.text}</p>{verdict && <em>{verdict.text}</em>}</div>
      <div className="gauge fuse"><i style={{ width: `${rest * 100}%` }} /></div>
      <div className="duo"><button className="danger" onClick={() => decide('virer')}>Virer</button><button className="vrai" onClick={() => decide('repondre')}>Répondre</button></div>
    </div>
  );
}
