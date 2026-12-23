import type { Player } from './types';

export interface ItemSet { id: string; name: string; items: [id: string, name: string][] }

/** Six collections de six objets. Une collection complète augmente les revenus. */
export const SETS: ItemSet[] = [
  { id: 'bureau', name: 'Pot de départ', items: [['stylo', 'Stylo bille'], ['trombone', 'Trombone'], ['agrafeuse', 'Agrafeuse'], ['mug', 'Mug « Meilleur chef »'], ['plante', 'Plante verte'], ['calculette', 'Calculatrice']] },
  { id: 'cuisine', name: 'Fond de frigo', items: [['piment', 'Piment'], ['fromage', 'Vieux fromage'], ['cornichon', 'Bocal de cornichons'], ['oeuf', 'Œuf dur'], ['baguette', 'Baguette rassise'], ['sauce', 'Sauce maison']] },
  { id: 'nuit', name: 'Objets trouvés du club', items: [['lunettes', 'Lunettes noires'], ['boule', 'Boule à facettes'], ['micro', 'Micro de karaoké'], ['talon', 'Escarpin gauche'], ['paillette', 'Paillettes'], ['ticket', 'Ticket de vestiaire']] },
  { id: 'jardin', name: 'Faune du quartier', items: [['pigeon', 'Plume de pigeon'], ['chat', 'Collier de chat'], ['escargot', 'Coquille d’escargot'], ['canard', 'Canard en plastique'], ['rat', 'Souris mécanique'], ['grenouille', 'Grenouille en porcelaine']] },
  { id: 'tech', name: 'Tiroir à câbles', items: [['disquette', 'Disquette « IMPORTANT »'], ['prise', 'Chargeur inconnu'], ['telecommande', 'Télécommande'], ['ampoule', 'Ampoule'], ['manette', 'Manette collante'], ['antenne', 'Antenne râteau']] },
  { id: 'banque', name: 'Souvenirs de la banque', items: [['cle', 'Clé du coffre 12'], ['cravate', 'Cravate de secours'], ['tampon', 'Tampon « REFUSÉ »'], ['lingot', 'Faux lingot'], ['cloche', 'Sonnette du guichet'], ['dossier', 'Dossier classé']] },
];
export const ITEMS = SETS.flatMap((x) => x.items.map(([id, name]) => ({ id, name, set: x.id })));
export const fullSets = (p: Player) => (Object.keys(p.items).length < 6 ? 0 : SETS.filter((x) => x.items.every(([id]) => p.items[id])).length);
