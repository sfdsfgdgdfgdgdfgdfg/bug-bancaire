import { CHECKS, crewsFree, crowding, data, firmTodo, homeSlots, lineSlots, audience, rival, SLOTS, type Company, type Energie, type GameState, type Immo, type Jeux, type Livraison, type Media, type Menage, type Pharma, type Spatial, type Transport } from '../engine';

/** Ce qu'il faut faire dans une société : la consigne, et les lignes de son panneau qui la réclament. */
export interface Advice { text: string; marks: number[] }

const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}` : names[0]);
const which = <T>(all: T[], test: (x: T, i: number) => boolean) => all.flatMap((x, i) => (test(x, i) ? [i] : []));

/** Nul exactement quand le moteur ne réclame rien : le nombre rouge et la consigne disent toujours la même chose. */
export function firmAdvice(s: GameState, c: Company): Advice | null {
  const todo = firmTodo(s, c);
  if (!todo) return null;
  switch (c.sector) {
    case 'menage': {
      const { clients } = data<Menage>(c);
      const marks = which(clients, (x) => x.crew < x.need);
      const names = list(marks.map((i) => clients[i].name));
      const spare = clients.find((x) => x.crew > x.need);
      return { marks, text: crewsFree(c) > 0 || !spare ? `Ajoute une équipe à ${names}` : `Retire une équipe à ${spare.name}, puis donne-la à ${names}` };
    }
    case 'livraison': {
      const { trucks } = data<Livraison>(c);
      const marks = which(trucks, (x) => x.route < 0);
      return { marks, text: `Choisis un trajet pour ${marks.length > 1 ? 'les camions' : 'le camion'} ${list(marks.map((i) => String(i + 1)))}` };
    }
    case 'immo': {
      const d = data<Immo>(c);
      const marks = which(d.homes, (h) => !h.rented && !h.worksUntil);
      if (marks.length) return { marks, text: `Loue ou vends ${list(marks.map((i) => d.homes[i].name))}` };
      const deals = d.homes.length < homeSlots(c) ? d.offers.filter((o) => o.rate < 0.92) : [];
      return { marks: [], text: deals.length ? `Bonne affaire à acheter : ${list(deals.map((o) => o.name))}` : todo };
    }
    case 'jeux': {
      const { game } = data<Jeux>(c);
      return { marks: [], text: !game ? 'Choisis un genre pour créer un jeu' : game.done >= 100 ? `${game.name} est prêt : sors-le` : `Corrige les ${game.bugs} bugs de ${game.name}` };
    }
    case 'mode': return { marks: [], text: 'Choisis un style, puis une taille de collection' };
    case 'transport': {
      const { lines } = data<Transport>(c);
      if (lines.length < lineSlots(c)) return { marks: [], text: 'Ouvre une nouvelle ligne' };
      const full = lines.map((_, i) => crowding(s, c, i));
      const marks = which(full, (f) => f < 60 || f >= 98);
      return { marks, text: marks.map((i) => `${full[i] < 60 ? 'Baisse' : 'Monte'} le prix de ${lines[i].name}`).join('. ') };
    }
    case 'energie': return { marks: [], text: data<Energie>(c).charge >= 100 ? 'Batteries pleines : vends ton électricité' : 'Le prix est très haut : vends ton électricité' };
    case 'pharma': {
      const { labs } = data<Pharma>(c);
      const marks = which(labs, (x) => !!x && !x.until);
      if (marks.length) return { marks, text: `Continue ou vends la licence de ${list(marks.map((i) => labs[i]!.name))}` };
      return { marks: which(labs, (x) => !x), text: 'Lance une recherche dans un laboratoire libre' };
    }
    case 'spatial': {
      const d = data<Spatial>(c);
      const left = CHECKS.findIndex((_, i) => !d.checks.includes(i));
      return left < 0 ? { marks: [], text: 'Tout est vérifié : lance la fusée' } : { marks: [left], text: `Lance la vérification : ${CHECKS[left].toLowerCase()}` };
    }
    case 'media': {
      const marks = which(data<Media>(c).grid, (g, i) => audience(s, c, i, g.show, g.since) <= rival(s, c, i).score);
      return { marks, text: `Change le programme : ${list(marks.map((i) => SLOTS[i].toLowerCase()))}` };
    }
    default: return { marks: [], text: todo };
  }
}
