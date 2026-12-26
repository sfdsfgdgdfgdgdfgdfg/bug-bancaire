/**
 * Projet Firebase qui relie les parties entre amis. Son identifiant est public par nature : la protection vient de `firestore.rules`.
 * Vide : le jeu à plusieurs reste fermé.
 */
export const PROJECT: string = import.meta.env.VITE_FIREBASE_PROJECT ?? 'bug-empire-557c3';
export const SERVER: string = import.meta.env.VITE_FIRESTORE_URL ?? 'https://firestore.googleapis.com';
export const SITE = 'https://sfdsfgdgdfgdgdfgdfg.github.io/bug-bancaire/';
