import { rules } from '../config/balance';
import { hasBankPerk, HUMAN, lawyerFee, lawyerWait, type Action, type GameState } from '../engine';
import { euros, span } from './format';

/** Tout ce qui fait baisser la suspicion, au même endroit. S'ouvre en touchant la jauge. */
export function Calm({ game, act, frozen, jobs, missions }: { game: GameState; act: (a: Action) => boolean; frozen: boolean; jobs: () => void; missions: () => void }) {
  const me = game.players[HUMAN];
  const { suspicion: S, missions: M, tickSeconds } = rules(game);
  const now = Math.round(me.suspicion);
  const fee = lawyerFee(game, me);
  const wait = lawyerWait(game);
  return (
    <>
      <p className="big">{now}<small> sur 100</small></p>
      <p className="quiet">{now < 1 ? 'La banque n’a rien contre toi.' : hasBankPerk(game, me, 75) ? 'Tu possèdes assez de la banque : ton compte ne peut plus être gelé.' : `À 100, ton compte gèle et la banque prend ${S.seizure * 100} % de ce qui n’est pas au coffre.`}</p>
      <ul className="now-list">
        <li><span><b>Payer un avocat</b><small>{wait ? `Libre dans ${span(wait * tickSeconds)}` : me.cash < fee ? `Il te manque ${euros(Math.ceil(fee - me.cash))}` : `Suspicion −${S.lawyer.drop} tout de suite`}</small></span><button disabled={frozen || now < 1 || wait > 0 || me.cash < fee} onClick={() => act({ type: 'lawyer' })}>{euros(fee)}</button></li>
        <li><span><b>Petit boulot réussi</b><small>Suspicion −{S.job} à chaque fois</small></span><button disabled={frozen} onClick={jobs}>Jouer</button></li>
        <li><span><b>Missions</b><small>Certaines font −{-M.suspicion}</small></span><button onClick={missions}>Voir</button></li>
        <li><span><b>Une journée sans tricher</b><small>Suspicion −{-S.cleanDay} à minuit, dans le jeu</small></span></li>
      </ul>
      <p className="quiet">Elle monte avec les bugs (+{S.bug}), les rumeurs (+{S.rumor}), les braquages (+{S.rob}) et la vente massive de ton coin (+{S.dump}).</p>
    </>
  );
}
