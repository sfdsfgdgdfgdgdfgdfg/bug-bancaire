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
  id: string; from: string; title: string; text: string;
  when?: (s: GameState, p: Player) => boolean;
  choices: { label: string; outcomes: Effect[] }[];
}

const has = (...ids: string[]) => (_: GameState, p: Player) => p.sites.some((x) => ids.includes(x.id));
const open = (_: GameState, p: Player) => p.sites.length > 0;
const building = (_: GameState, p: Player) => p.works.length > 0;
const coin = (s: GameState, p: Player) => !!coinOf(s, p.id) && !!p.tokens[p.id];
const suspect = (_: GameState, p: Player) => p.suspicion >= 20;

export const EVENTS: GameEvent[] = [
  { id: 'fisc', from: '🧾', title: 'Contrôle fiscal', when: open, text: 'Une inspectrice veut voir tes comptes. Elle a apporté sa propre calculatrice.', choices: [
    { label: 'Tout montrer', outcomes: [{ cash: -0.8, reputation: 5, text: 'Elle te félicite pour tes intercalaires.' }] },
    { label: 'Perdre les factures', outcomes: [{ p: 0.55, text: 'Elle repart avec un mal de crâne et rien d’autre.' }, { p: 0.45, cash: -1, suspicion: 15, text: 'Elle les retrouve. Dans ta poubelle. Agrafées.' }] },
  ] },
  { id: 'tuyau', from: '🕵️', title: 'Tuyau douteux', text: 'Un inconnu en imperméable vend « une info sûre à 300 % ».', choices: [
    { label: 'Acheter l’info', outcomes: [{ p: 0.5, cash: 1.8, text: 'L’info était bonne. L’imperméable aussi.' }, { p: 0.5, cash: -1, text: 'C’était la météo d’hier.' }] },
    { label: 'Le dénoncer', outcomes: [{ suspicion: -8, reputation: 2, text: 'La banque apprécie ton civisme.' }] },
    { label: 'Passer ton chemin', outcomes: [{ text: 'Il t’appelle « lâche » en trois langues.' }] },
  ] },
  { id: 'broche', from: '🥙', title: 'Panne de broche', when: has('kebab', 'truck'), text: 'La broche ne tourne plus. Un client la fait tourner à la main, mais il fatigue.', choices: [
    { label: 'Réparer', outcomes: [{ cash: -0.6, boost: [1.15, 6], text: 'La broche tourne si vite qu’elle fait ventilateur.' }] },
    { label: 'Payer le client', outcomes: [{ cash: -0.2, boost: [0.85, 6], text: 'Il demande déjà un treizième mois.' }] },
  ] },
  { id: 'influenceur', from: '🤳', title: 'Influenceur affamé', when: open, text: 'Il propose une story contre des repas gratuits. Il a 40 000 abonnés, dont sa mère.', choices: [
    { label: 'Accepter', outcomes: [{ p: 0.65, cash: -0.3, boost: [1.25, 8], text: 'Il y a la queue jusqu’au rond-point.' }, { p: 0.35, cash: -0.3, text: 'Il a posté une photo de sa fourchette.' }] },
    { label: 'Refuser poliment', outcomes: [{ reputation: 2, text: 'Il respecte ça. Enfin, il pleure, puis il respecte.' }] },
  ] },
  { id: 'chantier', from: '👷', title: 'Le chef de chantier', when: building, text: '« On peut finir ce soir, chef. Mais faut motiver l’équipe. »', choices: [
    { label: 'Payer la prime', outcomes: [{ cash: -0.9, rush: true, text: 'Fini. Il reste juste une porte qui donne sur un mur.' }] },
    { label: 'Offrir le café', outcomes: [{ p: 0.3, cash: -0.05, rush: true, text: 'Très bon café. Chantier terminé.' }, { p: 0.7, cash: -0.05, text: 'Ils te remercient, très longuement, assis.' }] },
    { label: 'Laisser faire', outcomes: [{ text: 'Il hausse les épaules. Une planche tombe.' }] },
  ] },
  { id: 'portefeuille', from: '👛', title: 'Portefeuille perdu', text: 'Par terre, un portefeuille plein. La photo montre un banquier souriant.', choices: [
    { label: 'Le rendre', outcomes: [{ suspicion: -10, reputation: 4, text: 'Le banquier note ton nom. En bien, pour une fois.' }] },
    { label: 'Garder l’argent', outcomes: [{ p: 0.6, cash: 1.2, reputation: -4, text: 'Personne n’a rien vu.' }, { p: 0.4, cash: 1.2, suspicion: 20, text: 'Il y avait un traceur. Et une caméra. Et sa femme.' }] },
  ] },
  { id: 'greve', from: '📣', title: 'Grève des employés', when: open, text: 'Tes employés réclament une machine à café qui fait du café.', choices: [
    { label: 'Acheter la machine', outcomes: [{ cash: -0.7, reputation: 4, boost: [1.1, 12], text: 'Productivité et tachycardie en hausse.' }] },
    { label: 'Négocier', outcomes: [{ p: 0.5, text: 'Ils acceptent une bouilloire et des excuses.' }, { p: 0.5, boost: [0.6, 6], text: 'La négociation dure six heures. La grève aussi.' }] },
  ] },
  { id: 'panneau', from: '📺', title: 'Panneau publicitaire', when: coin, text: 'Le panneau du périphérique est libre. Il reste des traces de pub pour des matelas.', choices: [
    { label: 'Louer pour ton coin', outcomes: [{ cash: -0.7, hype: 30, text: 'Trois carambolages, tous très intéressés.' }] },
    { label: 'Coller de nuit', outcomes: [{ p: 0.6, hype: 25, text: 'Du grand art. Un peu de travers.' }, { p: 0.4, hype: 15, suspicion: 12, text: 'La police a adoré le slogan. L’amende, moins.' }] },
    { label: 'Laisser tomber', outcomes: [{ text: 'Les matelas gardent leur panneau.' }] },
  ] },
  { id: 'troll', from: '🧌', title: 'Troll en ligne', when: coin, text: 'Un compte poste « arnaque » sous chaque message de ton coin. Il a une photo de cheval.', choices: [
    { label: 'Répondre avec humour', outcomes: [{ p: 0.7, hype: 15, reputation: 2, text: 'Le cheval rit. Internet aussi.' }, { p: 0.3, hype: -10, text: 'Ta blague est ratée. Le cheval gagne.' }] },
    { label: 'Acheter des faux avis', outcomes: [{ cash: -0.3, hype: 25, suspicion: 8, text: '4000 avis cinq étoiles, tous signés « Bernard ».' }] },
    { label: 'Ignorer', outcomes: [{ hype: -5, text: 'Il continue. Il a l’air d’avoir du temps.' }] },
  ] },
  { id: 'conseiller', from: '👔', title: 'Ton conseiller appelle', when: suspect, text: '« Bonjour, je constate des mouvements… créatifs sur votre compte. »', choices: [
    { label: 'Coopérer', outcomes: [{ cash: -0.6, suspicion: -18, text: 'Il raccroche rassuré. Il n’aurait pas dû.' }] },
    { label: 'Imiter le répondeur', outcomes: [{ p: 0.5, suspicion: -8, text: 'Il laisse un message. Tu fais le bip toi-même.' }, { p: 0.5, suspicion: 12, text: 'Tu as éternué pendant le bip.' }] },
  ] },
  { id: 'tante', from: '👵', title: 'Tata veut investir', text: 'Ta tante te confie ses économies. Elles sentent la lavande.', choices: [
    { label: 'Placer prudemment', outcomes: [{ cash: 0.5, reputation: 3, text: 'Elle t’envoie des confitures et une commission.' }] },
    { label: 'Tout miser', outcomes: [{ p: 0.45, cash: 2, text: 'Tata est riche. Tata veut un jet-ski.' }, { p: 0.55, cash: -0.8, reputation: -5, text: 'Noël va être long.' }] },
  ] },
  { id: 'inspecteur', from: '🧑‍🍳', title: 'Inspection d’hygiène', when: has('kebab', 'truck', 'club'), text: 'L’inspecteur passe un doigt sur le comptoir. Le doigt reste collé.', choices: [
    { label: 'Nettoyer en grand', outcomes: [{ cash: -0.5, reputation: 5, text: 'On découvre que le carrelage était blanc.' }] },
    { label: 'Glisser un billet', outcomes: [{ p: 0.6, cash: -0.4, text: 'Il range son carnet et prend une sauce blanche.' }, { p: 0.4, cash: -0.4, suspicion: 18, text: 'C’était un journaliste.' }] },
  ] },
  { id: 'chaussette', from: '🧦', title: 'Chaussettes disparues', when: has('laundry'), text: 'La machine 4 mange les chaussettes. Les clients réclament les gauches.', choices: [
    { label: 'Rembourser', outcomes: [{ cash: -0.4, reputation: 4, text: 'Tu es désormais connu comme « le juste ».' }] },
    { label: 'Vendre les orphelines', outcomes: [{ p: 0.6, cash: 0.9, text: 'Un musée d’art moderne en prend 200.' }, { p: 0.4, cash: 0.3, reputation: -6, text: 'Un client reconnaît sa chaussette fétiche.' }] },
  ] },
  { id: 'coupure', from: '⚡', title: 'Coupure de courant', when: has('farm', 'casino', 'gym'), text: 'Tes machines ont fait sauter le quartier. On dîne aux chandelles, sans l’avoir voulu.', choices: [
    { label: 'Louer un groupe', outcomes: [{ cash: -0.8, text: 'Bruyant, mais ça tourne.' }] },
    { label: 'Attendre', outcomes: [{ boost: [0.5, 6], text: 'Le courant revient au ralenti.' }] },
    { label: 'Se brancher chez le voisin', outcomes: [{ p: 0.55, boost: [1.1, 6], text: 'Le voisin a une très bonne installation.' }, { p: 0.45, suspicion: 14, boost: [0.7, 4], text: 'Le voisin est électricien.' }] },
  ] },
  { id: 'vip', from: '🕺', title: 'Soirée VIP', when: has('club', 'casino'), text: 'Une célébrité veut privatiser. Personne ne la connaît, mais elle insiste.', choices: [
    { label: 'Dérouler le tapis', outcomes: [{ p: 0.6, cash: 1.6, reputation: 3, text: 'Elle paie tout le monde, y compris le videur d’en face.' }, { p: 0.4, cash: -0.8, text: 'Elle est partie par la fenêtre, avec le tapis.' }] },
    { label: 'Fêter ça sans elle', outcomes: [{ boost: [1.15, 6], text: 'Soirée normale, donc rentable.' }] },
  ] },
  { id: 'coach', from: '💪', title: 'Coach trop motivé', when: has('gym'), text: 'Ton coach crie sur les clients. Et sur les plantes.', choices: [
    { label: 'Le garder', outcomes: [{ p: 0.6, boost: [1.25, 8], text: 'Les clients ont peur, donc ils reviennent.' }, { p: 0.4, reputation: -6, text: 'Une plante a porté plainte.' }] },
    { label: 'Lui offrir du yoga', outcomes: [{ cash: -0.3, reputation: 4, text: 'Il chuchote, maintenant. C’est pire, mais apprécié.' }] },
  ] },
  { id: 'stagiaire', from: '🧑‍🎓', title: 'Un stagiaire se propose', when: open, text: 'Il sait « tout faire sur Excel » et n’a jamais ouvert Excel.', choices: [
    { label: 'L’embaucher', outcomes: [{ p: 0.6, boost: [1.2, 10], text: 'Il a automatisé la caisse avec un élastique. Ça marche.' }, { p: 0.4, cash: -0.5, text: 'Il a imprimé Internet.' }] },
    { label: 'Lui donner un conseil', outcomes: [{ reputation: 3, text: 'Il t’a cité dans son rapport de stage.' }] },
  ] },
  { id: 'carton', from: '📦', title: 'Un carton sans nom', text: 'Un livreur dépose un carton. Il bourdonne légèrement.', choices: [
    { label: 'L’ouvrir', outcomes: [{ p: 0.55, cash: 1.1, text: 'Des calculatrices de collection. Qui bourdonnent.' }, { p: 0.45, cash: -0.5, text: 'Des abeilles. Pas de collection.' }] },
    { label: 'Le renvoyer', outcomes: [{ reputation: 2, text: 'L’expéditeur te remercie. Le livreur aussi, de loin.' }] },
  ] },
  { id: 'voisin', from: '🏚️', title: 'Le concurrent d’en face', when: open, text: 'Il casse ses prix et t’adresse un petit signe de la main.', choices: [
    { label: 'Baisser tes prix', outcomes: [{ boost: [0.8, 6], reputation: 5, text: 'Les clients t’adorent, ta caisse un peu moins.' }] },
    { label: 'Saboter son enseigne', outcomes: [{ p: 0.6, boost: [1.3, 8], reputation: -3, text: '« Chez Marcel » devient « Hé Marc ». Il ferme, vexé.' }, { p: 0.4, suspicion: 16, text: 'Marcel filmait.' }] },
    { label: 'Lui rendre son signe', outcomes: [{ reputation: 1, text: 'Une rivalité courtoise est née.' }] },
  ] },
  { id: 'tombola', from: '🎟️', title: 'Tombola de quartier', text: 'Premier prix : un jambon. Deuxième prix : de l’argent. L’ordre surprend.', choices: [
    { label: 'Prendre un carnet', outcomes: [{ p: 0.4, cash: 1.7, text: 'Deuxième prix ! Tu regrettes le jambon.' }, { p: 0.6, cash: -0.5, text: 'Rien. Le jambon part chez Marcel.' }] },
    { label: 'Sponsoriser', outcomes: [{ cash: -0.5, reputation: 7, text: 'Ton nom est sur le jambon. La gloire.' }] },
  ] },
  { id: 'lanceur', from: '🐀', title: 'Lanceur d’alerte', when: suspect, text: 'Un ex-employé de la banque vend ton dossier. L’original, dit-il.', choices: [
    { label: 'Acheter le dossier', outcomes: [{ p: 0.7, cash: -1, suspicion: -25, text: 'Tu brûles tout. Ça sent le toner.' }, { p: 0.3, cash: -1, text: 'C’était le dossier de Marcel.' }] },
    { label: 'Refuser', outcomes: [{ text: 'Il part le proposer à un autre.' }] },
  ] },
  { id: 'pigeon', from: '🐦', title: 'Pigeon installé', when: open, text: 'Un pigeon a fait son nid dans ta caisse. Il a l’air de tenir les comptes.', choices: [
    { label: 'Le garder', outcomes: [{ p: 0.7, reputation: 4, text: 'Les clients viennent le voir. Il ne rend pas la monnaie.' }, { p: 0.3, cash: -0.5, text: 'Il est parti avec un billet de 50.' }] },
    { label: 'Le déménager', outcomes: [{ cash: -0.15, text: 'Il revient déjà, avec des amis.' }] },
  ] },
  { id: 'gps', from: '🛰️', title: 'GPS farceur', when: open, text: 'Un GPS envoie 40 camions par jour devant ta porte.', choices: [
    { label: 'Leur vendre à manger', outcomes: [{ cash: 1.1, text: 'Quarante cafés, quarante demi-tours.' }] },
    { label: 'Installer un péage', outcomes: [{ p: 0.6, cash: 2, text: 'Ils ont payé. Sans discuter. Incroyable.' }, { p: 0.4, cash: 0.5, suspicion: 12, text: 'Le trente-neuvième était un camion de police.' }] },
  ] },
  { id: 'jumeau', from: '👯', title: 'Ton sosie', text: 'Quelqu’un se fait passer pour toi et signe des autographes.', choices: [
    { label: 'L’engager', outcomes: [{ cash: -0.4, reputation: 6, text: 'Il est plus sympa que toi. Tout le monde y gagne.' }] },
    { label: 'Lui prendre ses recettes', outcomes: [{ p: 0.6, cash: 1.4, text: 'Il ne peut pas porter plainte contre lui-même.' }, { p: 0.4, reputation: -5, text: 'Le public a choisi son camp. C’est l’autre.' }] },
  ] },
  { id: 'podcast', from: '🎙️', title: 'Invité d’un podcast', text: '« L’argent, tabou ou tas de billets ? » Ils veulent ton avis pendant 3 heures.', choices: [
    { label: 'Tout raconter', outcomes: [{ p: 0.6, reputation: 7, text: 'Onze auditeurs, tous conquis.' }, { p: 0.4, suspicion: 10, reputation: 3, text: 'Le douzième travaillait à la banque.' }] },
    { label: 'Parler de ton coin', outcomes: [{ hype: 20, reputation: -2, text: 'Tu as dit son nom 212 fois.' }] },
  ] },
  { id: 'robot', from: '🤖', title: 'Caisse automatique', when: open, text: 'Un vendeur te propose une caisse qui « ressent les clients ».', choices: [
    { label: 'L’installer', outcomes: [{ p: 0.65, cash: -0.6, boost: [1.3, 8], text: 'Elle complimente les gens. Ils reviennent.' }, { p: 0.35, cash: -0.6, boost: [0.85, 4], text: 'Elle a dit la vérité à une cliente sur sa coupe.' }] },
    { label: 'Garder l’ancienne', outcomes: [{ reputation: 2, text: 'Elle fait toujours « ding ». C’est rassurant.' }] },
  ] },
  { id: 'mariage', from: '💒', title: 'Mariage surprise', when: open, text: 'Un couple veut se marier dans ton local, entre deux clients.', choices: [
    { label: 'Dire oui', outcomes: [{ cash: 0.9, reputation: 3, text: 'Tu as pleuré. C’était les oignons.' }] },
    { label: 'Vendre les photos', outcomes: [{ p: 0.5, cash: 1.8, text: 'Belle lumière, bon prix.' }, { p: 0.5, reputation: -7, text: 'La belle-mère est avocate.' }] },
  ] },
  { id: 'marcel', from: '🧔', title: 'Marcel a une idée', text: 'Marcel veut lancer « le Uber des brouettes ». Il lui manque juste l’argent.', choices: [
    { label: 'Investir', outcomes: [{ p: 0.35, cash: 3, text: 'Contre toute attente, la brouette décolle.' }, { p: 0.65, cash: -1, text: 'Il a acheté une brouette. Une.' }] },
    { label: 'Le décourager', outcomes: [{ reputation: 1, text: 'Il pense déjà au « Netflix du parpaing ».' }] },
  ] },
  { id: 'pluie', from: '🌧️', title: 'Pluie de grenouilles', when: open, text: 'La météo annonçait « variable ». C’est vrai, elles sont de tailles différentes.', choices: [
    { label: 'Vendre des parapluies', outcomes: [{ cash: 1.2, text: 'Rupture de stock en six minutes.' }] },
    { label: 'Adopter une grenouille', outcomes: [{ reputation: 5, hype: 10, text: 'Elle s’appelle Dividende. Elle juge tout le monde.' }] },
  ] },
  { id: 'panneaux', from: '🪧', title: 'Manif devant chez toi', when: open, text: 'Ils protestent, mais personne ne sait contre quoi.', choices: [
    { label: 'Offrir à boire', outcomes: [{ cash: -0.3, reputation: 7, text: 'La manif est devenue un apéro.' }] },
    { label: 'Manifester avec eux', outcomes: [{ p: 0.6, reputation: 5, text: 'Tu as obtenu gain de cause. Laquelle ?' }, { p: 0.4, boost: [0.8, 3], text: 'Tu as bloqué ta propre entrée.' }] },
  ] },
  { id: 'heritage', from: '📜', title: 'Héritage étrange', text: 'Un grand-oncle inconnu te lègue 400 kilos de timbres.', choices: [
    { label: 'Tout vendre', outcomes: [{ cash: 1, text: 'Le philatéliste a pleuré, puis payé.' }] },
    { label: 'Chercher le timbre rare', outcomes: [{ p: 0.3, cash: 3.5, text: 'Il était là, collé sous ta chaussure.' }, { p: 0.7, cash: 0.2, text: 'Quatre heures plus tard, tu détestes les timbres.' }] },
  ] },
  { id: 'code', from: '🔐', title: 'Mot de passe oublié', when: suspect, text: 'La banque a oublié le mot de passe de ton dossier. Elle te le demande.', choices: [
    { label: 'Proposer « 1234 »', outcomes: [{ p: 0.6, suspicion: -15, text: 'C’était ça. Dossier « nettoyé par erreur ».' }, { p: 0.4, suspicion: 8, text: 'C’était un test. Tu l’as raté.' }] },
    { label: 'Faire l’innocent', outcomes: [{ suspicion: -4, text: 'Ton sourcil gauche a été très convaincant.' }] },
  ] },
  { id: 'chantier2', from: '🏺', title: 'Trouvaille au chantier', when: building, text: 'La pelleteuse a déterré un vase. Ou un très vieux seau.', choices: [
    { label: 'Appeler un musée', outcomes: [{ reputation: 8, text: 'C’était un seau, mais du 3e siècle.' }] },
    { label: 'Le vendre discrètement', outcomes: [{ p: 0.6, cash: 1.9, text: 'Un collectionneur de seaux. Ça existe.' }, { p: 0.4, cash: 0.6, suspicion: 10, text: 'Le musée collectionne aussi les factures.' }] },
    { label: 'Continuer à creuser', outcomes: [{ rush: true, reputation: -3, text: 'Chantier fini. L’Histoire te jugera.' }] },
  ] },
];
