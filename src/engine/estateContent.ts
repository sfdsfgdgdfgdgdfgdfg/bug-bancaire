/** Les vingt biens, du moins cher au plus cher. Revenu par jour de jeu, sans amélioration. Chacun s'achète une seule fois, ses améliorations aussi. */
export interface PropertySpec { id: string; name: string; price: number; income: number; /** Du moins cher au plus cher. */ upgrades: [id: string, name: string][] }

export const PROPERTIES: PropertySpec[] = [
  { id: 'garage', name: 'Garage', price: 800, income: 400, upgrades: [['neons', 'Néons'], ['etabli', 'Établi'], ['porte', 'Porte électrique'], ['borne', 'Borne de recharge']] },
  { id: 'cabane', name: 'Cabane', price: 1900, income: 850, upgrades: [['guirlande', 'Guirlande'], ['hamac', 'Hamac'], ['echelle', 'Échelle'], ['toboggan', 'Toboggan']] },
  { id: 'caravane', name: 'Caravane', price: 4500, income: 1900, upgrades: [['peinture', 'Peinture'], ['barbecue', 'Barbecue'], ['antenne', 'Antenne'], ['auvent', 'Auvent']] },
  { id: 'studio', name: 'Studio', price: 10500, income: 4000, upgrades: [['stores', 'Stores'], ['fibre', 'Fibre'], ['cuisine', 'Cuisine'], ['balcon', 'Balcon']] },
  { id: 'deux', name: 'Deux-pièces', price: 25000, income: 8500, upgrades: [['fenetres', 'Fenêtres neuves'], ['clim', 'Climatisation'], ['bain', 'Salle de bain'], ['balcon', 'Balcon']] },
  { id: 'maison', name: 'Maison', price: 58000, income: 18000, upgrades: [['jardin', 'Jardin'], ['solaire', 'Panneaux solaires'], ['garage', 'Garage'], ['veranda', 'Véranda'], ['piscine', 'Piscine']] },
  { id: 'loft', name: 'Loft', price: 140000, income: 23000, upgrades: [['fresque', 'Fresque'], ['terrasse', 'Terrasse'], ['jacuzzi', 'Jacuzzi'], ['verriere', 'Verrière'], ['ascenseur', 'Ascenseur']] },
  { id: 'villa', name: 'Villa', price: 330000, income: 29000, upgrades: [['palmiers', 'Palmiers'], ['portail', 'Portail'], ['garage', 'Garage de luxe'], ['tennis', 'Tennis'], ['piscine', 'Piscine']] },
  { id: 'chalet', name: 'Chalet', price: 780000, income: 37000, upgrades: [['cheminee', 'Cheminée'], ['terrasse', 'Terrasse'], ['motoneige', 'Motoneige'], ['bain', 'Bain nordique'], ['sauna', 'Sauna']] },
  { id: 'immeuble', name: 'Immeuble', price: 1.8e6, income: 48000, upgrades: [['toit', 'Toit végétal'], ['balcons', 'Balcons'], ['parking', 'Parking'], ['ascenseur', 'Ascenseur'], ['commerces', 'Commerces']] },
  { id: 'domaine', name: 'Domaine viticole', price: 4.3e6, income: 65000, upgrades: [['vignes', 'Vignes'], ['pressoir', 'Pressoir'], ['cave', 'Cave'], ['boutique', 'Boutique'], ['montgolfiere', 'Montgolfière']] },
  { id: 'hotel', name: 'Hôtel', price: 10e6, income: 95000, upgrades: [['enseigne', 'Enseigne'], ['voiturier', 'Voiturier'], ['restaurant', 'Restaurant'], ['spa', 'Spa'], ['piscine', 'Piscine']] },
  { id: 'chateau', name: 'Château', price: 24e6, income: 155000, upgrades: [['jardins', 'Jardins'], ['ecuries', 'Écuries'], ['douves', 'Douves'], ['artifice', 'Feu d’artifice'], ['tours', 'Tours']] },
  { id: 'centre', name: 'Centre commercial', price: 57e6, income: 280000, upgrades: [['fontaine', 'Fontaine'], ['parking', 'Parking'], ['patinoire', 'Patinoire'], ['ecran', 'Écran géant'], ['cinema', 'Cinéma']] },
  { id: 'tour', name: 'Tour', price: 135e6, income: 560000, upgrades: [['antenne', 'Antenne'], ['verre', 'Ascenseur en verre'], ['bar', 'Bar sur le toit'], ['led', 'Façade lumineuse'], ['heliport', 'Héliport']] },
  { id: 'ile', name: 'Île privée', price: 320e6, income: 1.4e6, upgrades: [['ponton', 'Ponton'], ['bungalows', 'Bungalows'], ['phare', 'Phare'], ['heliport', 'Héliport'], ['yacht', 'Yacht']] },
  { id: 'ski', name: 'Station de ski', price: 750e6, income: 3.6e6, upgrades: [['igloo', 'Igloo'], ['canons', 'Canons à neige'], ['snowpark', 'Snowpark'], ['nuit', 'Piste de nuit'], ['telesiege', 'Télésiège']] },
  { id: 'quartier', name: 'Quartier entier', price: 1.8e9, income: 8.5e6, upgrades: [['marche', 'Marché'], ['parc', 'Parc'], ['ecole', 'École'], ['tramway', 'Tramway'], ['stade', 'Stade']] },
  { id: 'ville', name: 'Ville', price: 4.2e9, income: 19e6, upgrades: [['musee', 'Musée'], ['roue', 'Grande roue'], ['pont', 'Pont'], ['port', 'Port'], ['metro', 'Métro'], ['aeroport', 'Aéroport']] },
  { id: 'lune', name: 'Base sur la Lune', price: 10e9, income: 40e6, upgrades: [['drapeau', 'Drapeau'], ['rover', 'Rover'], ['serre', 'Serre'], ['telescope', 'Télescope'], ['dome', 'Dôme'], ['fusee', 'Fusée']] },
];
/** Part du prix du bien prise par chaque amélioration, et même part de son revenu ajoutée. Leur somme vaut 1. */
export const SHARES: Record<number, number[]> = { 4: [0.16, 0.21, 0.27, 0.36], 5: [0.1, 0.15, 0.2, 0.25, 0.3], 6: [0.08, 0.11, 0.15, 0.18, 0.22, 0.26] };
/** Familles de quatre biens, dans l'ordre de la liste. En posséder les quatre augmente leur revenu. */
export const FAMILIES = ['Petits toits', 'Belles adresses', 'Grand confort', 'Folie des grandeurs', 'Empire'];
/** Demandes pour un bien : quelqu'un veut l'utiliser un moment. */
export const REQUESTS: Record<string, string> = {
  garage: 'Un groupe de rock cherche où répéter ce soir.', cabane: 'Une école veut y faire sa sortie nature.', caravane: 'Un festival la veut pour ses artistes.', studio: 'Un photographe le veut pour la journée.', deux: 'Une série y tourne une scène de dispute.',
  maison: 'Une famille cherche une maison pour les vacances.', loft: 'Une marque de baskets y prépare un défilé.', villa: 'Un influenceur veut y filmer sa « vie normale ».', chalet: 'Un club de ski le veut pour la semaine.', immeuble: 'Une entreprise loue tout un étage.',
  domaine: 'Un magazine veut y organiser une dégustation.', hotel: 'Une équipe de foot réserve toutes les chambres.', chateau: 'Un mariage de 300 invités.', centre: 'Une star veut y signer ses disques.', tour: 'Un film a besoin d’un toit pour sa cascade.',
  ile: 'Un milliardaire veut disparaître quelques jours.', ski: 'Une coupe du monde cherche une piste.', quartier: 'Un marathon veut y passer.', ville: 'Les Jeux cherchent une ville d’accueil.', lune: 'Des touristes sont prêts à payer le voyage.',
};
