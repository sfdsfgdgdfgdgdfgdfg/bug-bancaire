import { countOf, ranking } from './selectors';
import type { GameState, Player } from './types';

/** Titre drôle de fin de partie, selon la façon de jouer. */
export function endTitle(s: GameState, p: Player): string {
  const x = p.stats;
  const rank = ranking(s).findIndex((q) => q.id === p.id) + 1;
  const shady = x.bugs + x.traps + x.rumors + x.dumps + x.robs + x.robFails;
  if (p.vault < 1) return 'Mécène involontaire de la banque';
  if (x.freezes >= 2) return 'Abonné premium au gel de compte';
  if (x.traps >= 2) return 'Testeur officiel des pièges de la banque';
  if (x.robs >= 2 && rank <= 3) return 'Serrurier du dimanche';
  if (x.robFails >= 2) return 'Cambrioleur en chaussons';
  if (x.dumps && rank <= 3) return 'Parrain du coin qui n’existe plus';
  if (x.rumors >= 3) return 'Agence de presse à lui tout seul';
  if (rank === 1 && shady === 0) return 'Saint patron du livret A';
  if (rank === 1) return 'Bug le plus rentable de l’histoire';
  if (rank === 8 && shady === 0) return 'Honnête, mais à quel prix';
  if (rank === 8) return 'Stagiaire du stagiaire';
  if (countOf(p, 'kebab') >= 3) return 'Baron de la broche';
  if (countOf(p, 'farm') >= 1) return 'Radiateur le plus riche du quartier';
  if (x.trades >= 60) return 'Doigt le plus rapide du guichet';
  if (shady === 0) return 'Client modèle, hélas';
  if (x.bugs >= 3) return 'Dresseur de bugs';
  return 'Petit épargnant, grandes ambitions';
}
