import type { Player } from './types';

export interface ItemSet { id: string; name: string; items: [id: string, emoji: string, name: string][] }

/** Six collections de six objets. Une collection complète augmente les revenus. */
export const SETS: ItemSet[] = [
  { id: 'bureau', name: 'Pot de départ', items: [['stylo', '🖊️', 'Stylo qui fuit'], ['trombone', '📎', 'Trombone tordu'], ['agrafeuse', '🗜️', 'Agrafeuse vide'], ['mug', '☕', 'Mug « Meilleur chef »'], ['plante', '🪴', 'Plante presque vivante'], ['calculette', '🧮', 'Calculatrice sans piles']] },
  { id: 'cuisine', name: 'Fond de frigo', items: [['piment', '🌶️', 'Piment porte-bonheur'], ['fromage', '🧀', 'Fromage majeur'], ['cornichon', '🥒', 'Cornichon solitaire'], ['oeuf', '🥚', 'Œuf philosophe'], ['baguette', '🥖', 'Baguette d’avant-hier'], ['sauce', '🫙', 'Sauce non identifiée']] },
  { id: 'nuit', name: 'Objets trouvés du club', items: [['lunettes', '🕶️', 'Lunettes de 4 h du matin'], ['boule', '🪩', 'Boule à facettes'], ['micro', '🎤', 'Micro de karaoké'], ['talon', '👠', 'Escarpin gauche'], ['paillette', '✨', 'Sachet de paillettes'], ['ticket', '🎫', 'Ticket de vestiaire']] },
  { id: 'jardin', name: 'Faune du quartier', items: [['pigeon', '🐦', 'Pigeon syndiqué'], ['chat', '🐈', 'Chat du voisin'], ['escargot', '🐌', 'Escargot pressé'], ['canard', '🦆', 'Canard en plastique'], ['rat', '🐀', 'Rat consultant'], ['grenouille', '🐸', 'Grenouille optimiste']] },
  { id: 'tech', name: 'Tiroir à câbles', items: [['disquette', '💾', 'Disquette « IMPORTANT »'], ['prise', '🔌', 'Chargeur de rien'], ['telecommande', '🎛️', 'Boutons sans machine'], ['ampoule', '💡', 'Idée d’occasion'], ['manette', '🎮', 'Manette collante'], ['antenne', '📡', 'Antenne du 20e siècle']] },
  { id: 'banque', name: 'Souvenirs de la banque', items: [['cle', '🗝️', 'Clé du coffre 12'], ['cravate', '👔', 'Cravate de secours'], ['tampon', '🔖', 'Tampon « REFUSÉ »'], ['lingot', '🧈', 'Lingot (c’est du beurre)'], ['cloche', '🛎️', 'Sonnette du guichet'], ['dossier', '🗂️', 'Dossier de Marcel']] },
];
export const ITEMS = SETS.flatMap((x) => x.items.map(([id, emoji, name]) => ({ id, emoji, name, set: x.id })));
export const fullSets = (p: Player) => (Object.keys(p.items).length < 6 ? 0 : SETS.filter((x) => x.items.every(([id]) => p.items[id])).length);
