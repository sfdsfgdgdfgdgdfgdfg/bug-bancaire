import { rules } from '../config/balance';
import type { GameState, JobId, Player } from './types';

/** Niveau atteint, et progression vers le suivant. Le niveau 1 est le départ. */
export function levelInfo(s: GameState, p: Player): { level: number; have: number; need: number } {
  const X = rules(s).life.xp;
  let level = 1; let left = p.xp;
  for (;;) {
    const need = X.base + X.perLevel * (level - 1);
    if (left < need) return { level, have: left, need };
    left -= need;
    level++;
  }
}
export const levelOf = (s: GameState, p: Player) => levelInfo(s, p).level;

export interface Perk { id: string; name: string; text: string; max: number }
export const PERKS: Perk[] = [
  { id: 'vitrine', name: 'Belle vitrine', text: 'Revenus des business +4 %', max: 5 },
  { id: 'vitesse', name: 'Béton rapide', text: 'Chantiers 12 % plus courts', max: 4 },
  { id: 'coffre', name: 'Double fond', text: 'Coffre +10 % de place', max: 4 },
  { id: 'pourboire', name: 'Sourire en or', text: 'Pourboires de la rue +50 %', max: 4 },
  { id: 'salaire', name: 'Négociateur', text: 'Paie des petits boulots +20 %', max: 5 },
  { id: 'coach', name: 'Coup de main', text: 'Tes boulots accélèrent 2 fois plus les chantiers', max: 2 },
  { id: 'negoce', name: 'Marchandage', text: 'Business 4 % moins chers', max: 4 },
  { id: 'contremaitre', name: 'Contremaître', text: 'Un chantier de plus en même temps', max: 1 },
  { id: 'avocat', name: 'Avocat véreux', text: 'Suspicion gagnée réduite de 12 %', max: 4 },
  { id: 'banquier', name: 'Ami au guichet', text: 'Saisies en cas de gel réduites d’un quart', max: 2 },
  { id: 'serrurier', name: 'Doigts de fée', text: 'Gros coups : 7 % de réussite en plus', max: 3 },
  { id: 'impresario', name: 'Baratin', text: 'Gains des événements +25 %', max: 3 },
  { id: 'chineur', name: 'Œil de chineur', text: 'Objets trouvés 40 % plus souvent', max: 3 },
];

/** Petits boulots, avec le niveau qui les débloque. */
export const JOBS: { id: JobId; name: string; text: string; level: number }[] = [
  { id: 'chasse', name: 'Chasse aux bugs', text: 'Écrase les bugs, épargne les inspecteurs.', level: 1 },
  { id: 'kebab', name: 'Coup de feu', text: 'Prépare les kebabs dans le bon ordre.', level: 1 },
  { id: 'billets', name: 'Faux billets', text: 'Trie les vrais et les faux, vite.', level: 2 },
  { id: 'livraison', name: 'Livraison', text: 'Slalome dans le trafic avec les commandes.', level: 3 },
  { id: 'eclair', name: 'Trading éclair', text: 'Garde le doigt appuyé quand ça monte.', level: 4 },
  { id: 'code', name: 'Code du coffre', text: 'Devine la combinaison en 7 essais.', level: 5 },
];
