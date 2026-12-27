import { coinOf } from './selectors';
import type { GameState, Player } from './types';

/** `cash` est un multiple de la mise. `boost` : [facteur de revenu, heures]. `rush` termine le chantier le plus avancé. */
export interface Effect {
  /** Probabilité quand le choix a plusieurs issues. */
  p?: number;
  text: string;
  cash?: number; suspicion?: number; reputation?: number; hype?: number; boost?: [number, number]; rush?: boolean;
}
export interface GameEvent {
  id: string; title: string; text: string;
  when?: (s: GameState, p: Player) => boolean;
  choices: { label: string; outcomes: Effect[] }[];
}

const has = (...ids: string[]) => (_: GameState, p: Player) => p.sites.some((x) => ids.includes(x.id));
const open = (_: GameState, p: Player) => p.sites.length > 0;
const building = (_: GameState, p: Player) => p.works.length > 0;
const coin = (s: GameState, p: Player) => coinOf(s, p.id)?.dumped === false && !!p.tokens[p.id];
const suspect = (_: GameState, p: Player) => p.suspicion >= 20;

export const EVENTS: GameEvent[] = [
  { id: 'fisc', title: 'Contrôle fiscal', when: open, text: 'Une inspectrice des impôts demande à voir les comptes du mois.', choices: [
    { label: 'Sortir les papiers', outcomes: [{ cash: -0.8, reputation: 5, text: 'Tout est en règle, tu paies ce que tu dois.' }] },
    { label: 'Dire que tu les as perdus', outcomes: [{ p: 0.55, text: 'Elle laisse tomber pour cette fois.' }, { p: 0.45, cash: -1, suspicion: 15, text: 'Elle les retrouve dans ta poubelle. Amende.' }] },
  ] },
  { id: 'tuyau', title: 'Un tuyau', text: 'Un type devant le tabac dit savoir quelle crypto va monter cet après-midi.', choices: [
    { label: 'Payer pour savoir', outcomes: [{ p: 0.5, cash: 1.8, text: 'Il avait raison, tu revends au bon moment.' }, { p: 0.5, cash: -1, text: 'Il ne savait rien du tout.' }] },
    { label: 'Le signaler', outcomes: [{ suspicion: -8, reputation: 2, text: 'La banque te remercie par courrier.' }] },
    { label: 'Continuer ta route', outcomes: [{ text: 'Il aborde déjà quelqu’un d’autre.' }] },
  ] },
  { id: 'broche', title: 'Broche en panne', when: has('kebab', 'truck'), text: 'Le moteur de la broche a lâché en plein service de midi.', choices: [
    { label: 'Appeler le réparateur', outcomes: [{ cash: -0.6, boost: [1.15, 6], text: 'Réparée, et elle chauffe mieux qu’avant.' }] },
    { label: 'Tourner à la main', outcomes: [{ cash: -0.2, boost: [0.85, 6], text: 'Ça marche, mais le service est lent.' }] },
  ] },
  { id: 'influenceur', title: 'Demande de partenariat', when: open, text: 'Un influenceur veut manger gratuitement contre une story. Il a 40 000 abonnés.', choices: [
    { label: 'Accepter', outcomes: [{ p: 0.65, cash: -0.3, boost: [1.25, 8], text: 'Sa story marche, il y a la queue dehors.' }, { p: 0.35, cash: -0.3, text: 'Il a oublié de citer l’adresse.' }] },
    { label: 'Refuser', outcomes: [{ reputation: 2, text: 'Les habitués approuvent.' }] },
  ] },
  { id: 'chantier', title: 'Prime de chantier', when: building, text: 'Le chef de chantier propose de finir ce soir si l’équipe touche une prime.', choices: [
    { label: 'Payer la prime', outcomes: [{ cash: -0.9, rush: true, text: 'Le chantier est terminé.' }] },
    { label: 'Offrir le déjeuner', outcomes: [{ p: 0.3, cash: -0.05, rush: true, text: 'Ils finissent dans l’après-midi.' }, { p: 0.7, cash: -0.05, text: 'Ils ont bien mangé, rien ne change.' }] },
    { label: 'Garder le planning', outcomes: [{ text: 'Le chantier suit son cours.' }] },
  ] },
  { id: 'portefeuille', title: 'Portefeuille trouvé', text: 'Il est plein, et la carte dedans est celle d’un directeur d’agence.', choices: [
    { label: 'Le rapporter', outcomes: [{ suspicion: -10, reputation: 4, text: 'Il note ton nom et te remercie.' }] },
    { label: 'Prendre les billets', outcomes: [{ p: 0.6, cash: 1.2, reputation: -4, text: 'Personne n’a rien vu.' }, { p: 0.4, cash: 1.2, suspicion: 20, text: 'La caméra de l’agence t’a filmé.' }] },
  ] },
  { id: 'greve', title: 'Employés en grève', when: open, text: 'Ils veulent une vraie machine à café et des pauses.', choices: [
    { label: 'Dire oui', outcomes: [{ cash: -0.7, reputation: 4, boost: [1.1, 12], text: 'Reprise immédiate, bonne ambiance.' }] },
    { label: 'Négocier', outcomes: [{ p: 0.5, text: 'Vous tombez d’accord sur les pauses.' }, { p: 0.5, boost: [0.6, 6], text: 'Ils restent dehors jusqu’au soir.' }] },
  ] },
  { id: 'panneau', title: 'Panneau publicitaire libre', when: coin, text: 'Celui du périphérique se loue à la journée.', choices: [
    { label: 'Le louer', outcomes: [{ cash: -0.7, hype: 30, text: 'Ton coin s’affiche en quatre mètres par trois.' }] },
    { label: 'Coller une affiche de nuit', outcomes: [{ p: 0.6, hype: 25, text: 'Elle tient encore ce matin.' }, { p: 0.4, hype: 15, suspicion: 12, text: 'Une patrouille passait. Amende.' }] },
    { label: 'Laisser passer', outcomes: [{ text: 'Une marque de matelas le prend.' }] },
  ] },
  { id: 'troll', title: 'Mauvais commentaires', when: coin, text: 'Un compte écrit « arnaque » sous tous les messages de ton coin.', choices: [
    { label: 'Lui répondre', outcomes: [{ p: 0.7, hype: 15, reputation: 2, text: 'Ta réponse est partagée partout.' }, { p: 0.3, hype: -10, text: 'Tu t’énerves, tout le monde le voit.' }] },
    { label: 'Acheter de bons avis', outcomes: [{ cash: -0.3, hype: 25, suspicion: 8, text: 'Quatre mille avis en une nuit, ça se remarque.' }] },
    { label: 'Laisser courir', outcomes: [{ hype: -5, text: 'Quelques acheteurs hésitent.' }] },
  ] },
  { id: 'conseiller', title: 'Appel de ton conseiller', when: suspect, text: 'Il a vu passer des mouvements qu’il ne s’explique pas.', choices: [
    { label: 'Tout régulariser', outcomes: [{ cash: -0.6, suspicion: -18, text: 'Il ferme le dossier.' }] },
    { label: 'Ne pas décrocher', outcomes: [{ p: 0.5, suspicion: -8, text: 'Il laisse un message et n’insiste pas.' }, { p: 0.5, suspicion: 12, text: 'Il transmet au service des fraudes.' }] },
  ] },
  { id: 'tante', title: 'Les économies de ta tante', text: 'Elle te confie une enveloppe pour que tu la places.', choices: [
    { label: 'Placement sûr', outcomes: [{ cash: 0.5, reputation: 3, text: 'Elle te laisse une commission.' }] },
    { label: 'Tout en crypto', outcomes: [{ p: 0.45, cash: 2, text: 'Ça a doublé, elle est ravie.' }, { p: 0.55, cash: -0.8, reputation: -5, text: 'Tu la rembourses de ta poche.' }] },
  ] },
  { id: 'inspecteur', title: 'Contrôle d’hygiène', when: has('kebab', 'truck', 'club'), text: 'L’inspecteur passe demain matin.', choices: [
    { label: 'Tout nettoyer', outcomes: [{ cash: -0.5, reputation: 5, text: 'Note maximale, affichée en vitrine.' }] },
    { label: 'Glisser un billet', outcomes: [{ p: 0.6, cash: -0.4, text: 'Il coche toutes les cases.' }, { p: 0.4, cash: -0.4, suspicion: 18, text: 'Il refuse et fait un signalement.' }] },
  ] },
  { id: 'chaussette', title: 'Linge perdu', when: has('laundry'), text: 'Trois clients réclament des vêtements que personne ne retrouve.', choices: [
    { label: 'Rembourser', outcomes: [{ cash: -0.4, reputation: 4, text: 'Ils reviendront.' }] },
    { label: 'Vendre le linge oublié', outcomes: [{ p: 0.6, cash: 0.9, text: 'Une friperie prend le lot.' }, { p: 0.4, cash: 0.3, reputation: -6, text: 'Un client reconnaît sa veste dans la vitrine.' }] },
  ] },
  { id: 'coupure', title: 'Coupure de courant', when: has('farm', 'casino', 'gym'), text: 'Tes machines ont fait sauter le compteur de la rue.', choices: [
    { label: 'Louer un groupe électrogène', outcomes: [{ cash: -0.8, text: 'Tout repart en dix minutes.' }] },
    { label: 'Attendre le technicien', outcomes: [{ boost: [0.5, 6], text: 'Il passera en fin de journée.' }] },
    { label: 'Se brancher chez le voisin', outcomes: [{ p: 0.55, boost: [1.1, 6], text: 'Son installation est meilleure que la tienne.' }, { p: 0.45, suspicion: 14, boost: [0.7, 4], text: 'Il appelle la police.' }] },
  ] },
  { id: 'vip', title: 'Soirée privée', when: has('club', 'casino'), text: 'Une chanteuse veut réserver toute la salle samedi.', choices: [
    { label: 'Lui réserver', outcomes: [{ p: 0.6, cash: 1.6, reputation: 3, text: 'Elle règle l’addition de tout le monde.' }, { p: 0.4, cash: -0.8, text: 'Elle annule au dernier moment.' }] },
    { label: 'Ouvrir à tous', outcomes: [{ boost: [1.15, 6], text: 'Bonne soirée, salle pleine.' }] },
  ] },
  { id: 'coach', title: 'Plainte contre un coach', when: has('gym'), text: 'Des clients trouvent qu’il crie trop. D’autres viennent pour ça.', choices: [
    { label: 'Le garder', outcomes: [{ p: 0.6, boost: [1.25, 8], text: 'Ses cours affichent complet.' }, { p: 0.4, reputation: -6, text: 'Dix abonnés partent en face.' }] },
    { label: 'Le former', outcomes: [{ cash: -0.3, reputation: 4, text: 'Il parle enfin normalement.' }] },
  ] },
  { id: 'stagiaire', title: 'Candidature de stagiaire', when: open, text: 'Il est motivé et commence demain si tu veux.', choices: [
    { label: 'Le prendre', outcomes: [{ p: 0.6, boost: [1.2, 10], text: 'Il range la réserve et gagne une heure par jour.' }, { p: 0.4, cash: -0.5, text: 'Il se trompe dans une commande.' }] },
    { label: 'L’orienter ailleurs', outcomes: [{ reputation: 3, text: 'Il trouve grâce à toi.' }] },
  ] },
  { id: 'carton', title: 'Colis sans expéditeur', text: 'Il est à ton adresse, mais pas à ton nom.', choices: [
    { label: 'L’ouvrir', outcomes: [{ p: 0.55, cash: 1.1, text: 'Des montres neuves, vite revendues.' }, { p: 0.45, cash: -0.5, text: 'De la peinture, renversée partout.' }] },
    { label: 'Le rendre au livreur', outcomes: [{ reputation: 2, text: 'Le voisin récupère son colis.' }] },
  ] },
  { id: 'voisin', title: 'Concurrent en face', when: open, text: 'Marcel ouvre la même boutique que toi, moins chère.', choices: [
    { label: 'Baisser tes prix', outcomes: [{ boost: [0.8, 6], reputation: 5, text: 'Tes clients restent.' }] },
    { label: 'Abîmer son enseigne', outcomes: [{ p: 0.6, boost: [1.3, 8], reputation: -3, text: 'Il ferme quelques jours.' }, { p: 0.4, suspicion: 16, text: 'Il avait une caméra.' }] },
    { label: 'Ne rien changer', outcomes: [{ reputation: 1, text: 'Il y a assez de monde pour deux.' }] },
  ] },
  { id: 'tombola', title: 'Tombola du quartier', text: 'L’école vend des tickets. Le premier prix est en argent.', choices: [
    { label: 'Acheter un carnet', outcomes: [{ p: 0.4, cash: 1.7, text: 'Tu gagnes le premier prix.' }, { p: 0.6, cash: -0.5, text: 'Rien cette année.' }] },
    { label: 'Offrir un lot', outcomes: [{ cash: -0.5, reputation: 7, text: 'Ton nom est sur l’affiche.' }] },
  ] },
  { id: 'lanceur', title: 'Ton dossier est à vendre', when: suspect, text: 'Un ancien employé de la banque dit avoir l’original.', choices: [
    { label: 'L’acheter', outcomes: [{ p: 0.7, cash: -1, suspicion: -25, text: 'C’était bien le tien. Tu le détruis.' }, { p: 0.3, cash: -1, text: 'C’est celui de quelqu’un d’autre.' }] },
    { label: 'Refuser', outcomes: [{ text: 'Il raccroche.' }] },
  ] },
  { id: 'pigeon', title: 'Pigeons sur la façade', when: open, text: 'Ils nichent au-dessus de l’entrée. Les enfants adorent.', choices: [
    { label: 'Les laisser', outcomes: [{ p: 0.7, reputation: 4, text: 'Les gens s’arrêtent pour les photos.' }, { p: 0.3, cash: -0.5, text: 'Il faut repeindre le store.' }] },
    { label: 'Poser des pics', outcomes: [{ cash: -0.15, text: 'Ils vont chez Marcel.' }] },
  ] },
  { id: 'gps', title: 'Camions déviés', when: open, text: 'Une erreur de GPS envoie quarante camions par jour dans ta rue.', choices: [
    { label: 'Vendre des sandwichs', outcomes: [{ cash: 1.1, text: 'Quarante chauffeurs, quarante sandwichs.' }] },
    { label: 'Faire payer le passage', outcomes: [{ p: 0.6, cash: 2, text: 'Ils paient sans discuter.' }, { p: 0.4, cash: 0.5, suspicion: 12, text: 'La mairie l’apprend.' }] },
  ] },
  { id: 'jumeau', title: 'Usurpation', text: 'Quelqu’un se fait passer pour toi et prend des commandes à ton nom.', choices: [
    { label: 'L’embaucher', outcomes: [{ cash: -0.4, reputation: 6, text: 'Il est très bon vendeur.' }] },
    { label: 'Garder ses recettes', outcomes: [{ p: 0.6, cash: 1.4, text: 'Il préfère ne pas porter plainte.' }, { p: 0.4, reputation: -5, text: 'Les clients livrés en retard t’en veulent.' }] },
  ] },
  { id: 'podcast', title: 'Invitation dans un podcast', text: 'Ils veulent parler d’argent avec toi pendant une heure.', choices: [
    { label: 'Tout raconter', outcomes: [{ p: 0.6, reputation: 7, text: 'L’épisode marche bien.' }, { p: 0.4, suspicion: 10, reputation: 3, text: 'La banque l’a écouté aussi.' }] },
    { label: 'Parler de ton coin', outcomes: [{ hype: 20, reputation: -2, text: 'Bonne pub, un peu lourde.' }] },
  ] },
  { id: 'robot', title: 'Caisse automatique', when: open, text: 'Un commercial te prête une caisse à l’essai.', choices: [
    { label: 'L’installer', outcomes: [{ p: 0.65, cash: -0.6, boost: [1.3, 8], text: 'Moins d’attente, plus de ventes.' }, { p: 0.35, cash: -0.6, boost: [0.85, 4], text: 'Elle plante toutes les dix minutes.' }] },
    { label: 'Garder la tienne', outcomes: [{ reputation: 2, text: 'Les habitués préfèrent.' }] },
  ] },
  { id: 'mariage', title: 'Mariage à la dernière minute', when: open, text: 'Un couple cherche une salle pour ce soir.', choices: [
    { label: 'Leur prêter la tienne', outcomes: [{ cash: 0.9, reputation: 3, text: 'Ils laissent un bon pourboire.' }] },
    { label: 'Revendre les photos', outcomes: [{ p: 0.5, cash: 1.8, text: 'Un magazine les achète.' }, { p: 0.5, reputation: -7, text: 'La famille est furieuse.' }] },
  ] },
  { id: 'marcel', title: 'Marcel cherche un associé', text: 'Il veut louer des brouettes à la demande. Il lui manque l’argent.', choices: [
    { label: 'Investir', outcomes: [{ p: 0.35, cash: 3, text: 'Une chaîne de jardineries rachète tout.' }, { p: 0.65, cash: -1, text: 'Il a loué deux brouettes en tout.' }] },
    { label: 'Refuser', outcomes: [{ reputation: 1, text: 'Il cherche quelqu’un d’autre.' }] },
  ] },
  { id: 'pluie', title: 'Orage', when: open, text: 'Il pleut depuis ce matin et tout le monde s’abrite sous ton store.', choices: [
    { label: 'Vendre des parapluies', outcomes: [{ cash: 1.2, text: 'Stock écoulé en vingt minutes.' }] },
    { label: 'Offrir le café', outcomes: [{ reputation: 5, hype: 10, text: 'Ils en parlent autour d’eux.' }] },
  ] },
  { id: 'panneaux', title: 'Manifestation', when: open, text: 'Le cortège s’arrête devant chez toi.', choices: [
    { label: 'Sortir des bouteilles d’eau', outcomes: [{ cash: -0.3, reputation: 7, text: 'Beaucoup reviennent après.' }] },
    { label: 'Défiler avec eux', outcomes: [{ p: 0.6, reputation: 5, text: 'On te voit au journal local.' }, { p: 0.4, boost: [0.8, 3], text: 'Pendant ce temps, la boutique est fermée.' }] },
  ] },
  { id: 'heritage', title: 'Héritage', text: 'Un grand-oncle te laisse une collection de timbres.', choices: [
    { label: 'Vendre le lot', outcomes: [{ cash: 1, text: 'Un collectionneur passe le jour même.' }] },
    { label: 'Chercher le timbre rare', outcomes: [{ p: 0.3, cash: 3.5, text: 'Il était dans le troisième album.' }, { p: 0.7, cash: 0.2, text: 'Rien de valable, tu brades le reste.' }] },
  ] },
  { id: 'code', title: 'Question de sécurité', when: suspect, text: 'La banque te demande de confirmer un virement que tu n’as pas fait.', choices: [
    { label: 'Dire que c’est toi', outcomes: [{ p: 0.6, suspicion: -15, text: 'Ils classent l’alerte.' }, { p: 0.4, suspicion: 8, text: 'C’était un test.' }] },
    { label: 'Dire la vérité', outcomes: [{ suspicion: -4, text: 'Ils vérifient et te remercient.' }] },
  ] },
  { id: 'chantier2', title: 'Trouvaille sur le chantier', when: building, text: 'La pelleteuse a sorti un vase ancien.', choices: [
    { label: 'Prévenir un musée', outcomes: [{ reputation: 8, text: 'Il sera exposé avec ton nom.' }] },
    { label: 'Le vendre', outcomes: [{ p: 0.6, cash: 1.9, text: 'Un antiquaire paie en liquide.' }, { p: 0.4, cash: 0.6, suspicion: 10, text: 'L’antiquaire pose des questions.' }] },
    { label: 'Continuer les travaux', outcomes: [{ rush: true, reputation: -3, text: 'Chantier terminé, le vase aussi.' }] },
  ] },
];
