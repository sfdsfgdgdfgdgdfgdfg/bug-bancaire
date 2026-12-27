import { rules } from '../config/balance';
import type { GameState, JobId, JobKind, Player } from './types';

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
  { id: 'coffre', name: 'Grand coffre', text: 'Coffre +10 % de place', max: 4 },
  { id: 'pourboire', name: 'Bon accueil', text: 'Pourboires de la rue +50 %', max: 4 },
  { id: 'salaire', name: 'Négociateur', text: 'Paie des petits boulots +20 %', max: 5 },
  { id: 'coach', name: 'Coup de main', text: 'Les boulots avancent deux fois plus les chantiers', max: 2 },
  { id: 'negoce', name: 'Marchandage', text: 'Business 4 % moins chers', max: 4 },
  { id: 'contremaitre', name: 'Contremaître', text: 'Un chantier de plus en même temps', max: 1 },
  { id: 'avocat', name: 'Bon avocat', text: 'Suspicion gagnée réduite de 12 %', max: 4 },
  { id: 'banquier', name: 'Ami au guichet', text: 'Saisies en cas de gel réduites d’un quart', max: 2 },
  { id: 'serrurier', name: 'Serrurier', text: 'Gros coups : 7 % de réussite en plus', max: 3 },
  { id: 'impresario', name: 'Beau parleur', text: 'Gains des événements +25 %', max: 3 },
  { id: 'chineur', name: 'Œil de chineur', text: 'Objets trouvés 40 % plus souvent', max: 3 },
];

/** Petits boulots, avec le niveau qui les débloque. */
export const JOBS: { id: JobId; name: string; level: number; kind: JobKind }[] = [
  { id: 'chasse', name: 'Chasse aux bugs', level: 1, kind: 'reflexe' },
  { id: 'kebab', name: 'Cuisine', level: 1, kind: 'tete' },
  { id: 'vitres', name: 'Laveur de vitres', level: 1, kind: 'adresse' },
  { id: 'caisse', name: 'Caissier', level: 1, kind: 'tete' },
  { id: 'billets', name: 'Faux billets', level: 2, kind: 'tete' },
  { id: 'tri', name: 'Tri des colis', level: 2, kind: 'reflexe' },
  { id: 'chantier', name: 'Grutier', level: 2, kind: 'adresse' },
  { id: 'livraison', name: 'Livraison', level: 3, kind: 'adresse' },
  { id: 'vestiaire', name: 'Vestiaire', level: 3, kind: 'tete' },
  { id: 'eclair', name: 'Trading éclair', level: 4, kind: 'reflexe' },
  { id: 'plateau', name: 'Serveur', level: 4, kind: 'adresse' },
  { id: 'code', name: 'Code du coffre', level: 5, kind: 'tete' },
  { id: 'plomberie', name: 'Plombier', level: 5, kind: 'tete' },
  { id: 'dj', name: 'DJ', level: 6, kind: 'reflexe' },
];
