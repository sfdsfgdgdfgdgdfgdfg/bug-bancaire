/** Effets d'une décision de crise. `cash` : part d'un jour de ventes. `p` : probabilité quand il y a plusieurs issues. */
export interface CrisisEffect { p?: number; cash?: number; morale?: number; staff?: number; reputation?: number; suspicion?: number; text: string }
export interface Crisis { id: string; title: string; text: string; choices: { label: string; outcomes: CrisisEffect[] }[] }

export const CLIENTS = ['La mairie', 'Un hôpital', 'Une chaîne d’hôtels', 'Le stade', 'Une école', 'Un supermarché', 'L’aéroport', 'Un festival', 'Une marque de sport', 'Le ministère', 'Une banque étrangère', 'Un parc d’attractions'];

/** Ce qui tombe en panne, par boutique. */
export const BREAKDOWNS = {
  atm: 'Distributeur bloqué', laundry: 'Machine qui fuit', kebab: 'Broche en panne', truck: 'Moteur en panne',
  gym: 'Tapis de course cassé', farm: 'Ventilation en panne', club: 'Sono coupée', casino: 'Site hors ligne',
} as const;

export const CRISES: Crisis[] = [
  { id: 'depart', title: 'Une cadre veut partir', text: 'Un concurrent lui propose plus. Elle te demande ta réponse aujourd’hui.', choices: [
    { label: 'L’augmenter', outcomes: [{ cash: -0.3, morale: 10, text: 'Elle reste, l’équipe est rassurée.' }] },
    { label: 'La laisser partir', outcomes: [{ staff: -1, morale: -6, text: 'Un poste est à pourvoir.' }] },
    { label: 'Bluffer', outcomes: [{ p: 0.45, text: 'Elle reste quand même.' }, { p: 0.55, staff: -1, morale: -15, text: 'Elle part, et elle le raconte.' }] }] },
  { id: 'greve', title: 'Menace de grève', text: 'L’équipe dit travailler trop pour ce qu’elle gagne.', choices: [
    { label: 'Payer une prime', outcomes: [{ cash: -0.4, morale: 25, text: 'Tout le monde reprend.' }] },
    { label: 'Discuter', outcomes: [{ p: 0.55, morale: 12, text: 'Vous trouvez un accord.' }, { p: 0.45, cash: -0.3, morale: -10, text: 'Une demi-journée de grève.' }] },
    { label: 'Ne pas céder', outcomes: [{ morale: -25, text: 'Ils restent, à contrecœur.' }] }] },
  { id: 'defaut', title: 'Produit défectueux', text: 'Des clients renvoient leur commande.', choices: [
    { label: 'Tout rappeler', outcomes: [{ cash: -0.5, reputation: 5, text: 'Les clients apprécient.' }] },
    { label: 'Rembourser ceux qui râlent', outcomes: [{ cash: -0.2, reputation: -3, text: 'Ça se tasse.' }] },
    { label: 'Nier', outcomes: [{ p: 0.4, text: 'L’affaire s’éteint.' }, { p: 0.6, cash: -0.7, reputation: -7, text: 'Un journal sort les preuves.' }] }] },
  { id: 'fournisseur', title: 'Un fournisseur augmente', text: 'Plus 30 % dès demain, à prendre ou à laisser.', choices: [
    { label: 'Accepter', outcomes: [{ cash: -0.35, text: 'Les livraisons continuent.' }] },
    { label: 'En changer', outcomes: [{ p: 0.6, cash: -0.1, text: 'Le nouveau est très bien.' }, { p: 0.4, cash: -0.45, morale: -8, text: 'Il livre en retard.' }] }] },
  { id: 'proces', title: 'Lettre d’avocat', text: 'Un concurrent dit que tu as copié son logo.', choices: [
    { label: 'Changer de logo', outcomes: [{ cash: -0.25, text: 'Affaire classée.' }] },
    { label: 'Aller au procès', outcomes: [{ p: 0.5, cash: 0.6, reputation: 3, text: 'Tu gagnes, il paie les frais.' }, { p: 0.5, cash: -0.8, text: 'Tu perds.' }] }] },
  { id: 'pirate', title: 'Serveurs bloqués', text: 'Un pirate réclame une rançon pour rendre les fichiers.', choices: [
    { label: 'Payer', outcomes: [{ cash: -0.5, suspicion: 6, text: 'Tout revient, la banque se pose des questions.' }] },
    { label: 'Repartir des sauvegardes', outcomes: [{ p: 0.65, cash: -0.15, text: 'Elles étaient à jour.' }, { p: 0.35, cash: -0.6, morale: -8, text: 'Elles dataient d’un mois.' }] }] },
  { id: 'accident', title: 'Accident du travail', text: 'Rien de grave, mais la machine était vieille.', choices: [
    { label: 'Changer la machine', outcomes: [{ cash: -0.45, morale: 15, text: 'L’équipe se sent écoutée.' }] },
    { label: 'La réparer', outcomes: [{ cash: -0.15, morale: -5, text: 'Elle tiendra encore un peu.' }] },
    { label: 'Ne rien déclarer', outcomes: [{ p: 0.5, morale: -10, text: 'Ça reste entre vous.' }, { p: 0.5, cash: -0.5, suspicion: 12, text: 'L’inspection l’apprend.' }] }] },
  { id: 'talent', title: 'Une candidature rare', text: 'Une experte est libre, mais elle est chère.', choices: [
    { label: 'La recruter', outcomes: [{ cash: -0.4, staff: 1, morale: 12, text: 'Elle fait progresser tout le monde.' }] },
    { label: 'Laisser passer', outcomes: [{ morale: -3, text: 'Elle signe en face.' }] }] },
  { id: 'reportage', title: 'Une équipe de télé', text: 'Ils veulent filmer une journée chez toi.', choices: [
    { label: 'Ouvrir les portes', outcomes: [{ p: 0.7, cash: 0.4, reputation: 5, text: 'Beau reportage, les commandes suivent.' }, { p: 0.3, reputation: -5, text: 'Ils filment la réserve.' }] },
    { label: 'Refuser', outcomes: [{ text: 'Ils vont ailleurs.' }] }] },
  { id: 'impaye', title: 'Un client ne paie pas', text: 'Sa facture a deux mois de retard.', choices: [
    { label: 'Relancer poliment', outcomes: [{ p: 0.5, cash: 0.35, text: 'Il paie en s’excusant.' }, { p: 0.5, text: 'Il ne répond plus.' }] },
    { label: 'Envoyer un huissier', outcomes: [{ p: 0.75, cash: 0.25, reputation: -2, text: 'Payé, moins les frais.' }, { p: 0.25, cash: -0.15, text: 'Il a fait faillite.' }] },
    { label: 'Lui faire peur', outcomes: [{ p: 0.6, cash: 0.45, suspicion: 8, text: 'Il paie dans l’heure.' }, { p: 0.4, suspicion: 18, text: 'Il porte plainte.' }] }] },
];
