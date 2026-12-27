import { useState } from 'react';
import { rules, type Mode } from '../config/balance';
import { ACHIEVEMENTS, clock, type GameState } from '../engine';
import { ModeArt } from './GameArt';
import { Plum } from './icons';
import { Sliced } from './Sliced';
import type { Slots } from './useGame';

const TEXT: Record<Mode, [string, string]> = {
  semaine: ['Semaine', 'Sept vrais jours, la partie continue appli fermée'],
  infini: ['Carrière entre amis', 'La même partie, avec un code à partager'],
  rapide: ['Rapide', 'La semaine en 10 minutes, sans mini-jeux'],
};

const MODE: Record<Mode, string> = { infini: 'Carrière', semaine: 'Semaine', rapide: 'Rapide' };

function status(g: GameState): string {
  if (g.finished) return 'terminée';
  const c = clock(g, g.t);
  if (!rules(g).realTime) return `${c.dayName} ${c.label}`.toLowerCase();
  return g.total === null ? `jour ${c.day + 1}, ${g.bank.percent} % de la banque` : `jour ${c.day + 1} sur 7`;
}

interface Props { slots: Slots; badges: string[]; onPlay: () => void; onFriends: (m: Mode) => void; onPick: (m: Mode) => void; onJoin: () => void; onBadges: () => void }

/** Un seul choix en arrivant : jouer. Le reste est rangé derrière « Autres modes ». */
export function Home({ slots, badges, onPlay, onFriends, onPick, onJoin, onBadges }: Props) {
  const [more, setMore] = useState(false);
  const game = slots.infini.solo;
  const together = (['infini', 'semaine', 'rapide'] as const).filter((m) => slots[m].friends);
  const alone = <button className={`play ${!game && together.length ? 'second' : ''}`} onClick={onPlay}>{together.length > 0 ? 'Jouer seul' : 'Jouer'}{game && <small>{status(game)[0].toUpperCase() + status(game).slice(1)}</small>}</button>;
  const friendly = together.map((m) => <button key={m} className={`play friends ${game ? 'second' : ''}`} onClick={() => onFriends(m)}>Jouer entre amis<small>{MODE[m]}, code {slots[m].friends!.room.code}</small></button>);
  if (more) return (
    <div className="pick">
      <button className="back" onClick={() => setMore(false)}>‹ Retour</button>
      <h1>Autres modes</h1>
      {(['semaine', 'rapide', 'infini'] as const).map((m) => {
        const { solo, friends } = slots[m];
        return <button key={m} className="choice" onClick={() => onPick(m)}><ModeArt id={m} /><span><b>{TEXT[m][0]}</b><small>{TEXT[m][1]}</small>{solo && m !== 'infini' && <small>Seul : {status(solo)}</small>}{friends && <small>Entre amis : {status(friends.game)}</small>}</span></button>;
      })}
      <button className="choice" onClick={onJoin}><ModeArt id="code" /><span><b>Rejoindre des amis</b><small>J’ai un code</small></span></button>
    </div>
  );
  return (
    <div className="home">
      <div className="poster" aria-hidden="true"><Sliced size={330} /></div>
      <div className="notif"><Plum size={34} /><p><b>Banque Mirabelle</b>Virement reçu : +1000,00 €<br />Motif : « test ne pas valider »</p></div>
      <h1>Bug Empire</h1>
      <p className="pitch">La banque t’a versé 1000 € par erreur. Fais-en un empire, puis rachète la banque.</p>
      {/* La partie déjà commencée passe en premier : on ne doit pas en ouvrir une autre par erreur. */}
      {game || !together.length ? <>{alone}{friendly}</> : <>{friendly}{alone}</>}
      <button className="wide" onClick={() => setMore(true)}>Autres modes <b>Semaine, Rapide, amis</b></button>
      <button className="wide" onClick={onBadges}>Succès <b>{badges.length} sur {ACHIEVEMENTS.length}</b></button>
      <small>Argent fictif. Parties gardées sur cet appareil.</small>
    </div>
  );
}
