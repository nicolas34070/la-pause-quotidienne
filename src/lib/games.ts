export type GameId = 'calibre' | 'fourchette' | 'meridien' | 'timeliner';

export interface GameMeta {
  id: GameId;
  path: `/${GameId}`;
  name: string;
  tagline: string;
  description: string;
  duration: string;
  accentVar: string;
  contactLabel: string;
  contactPlaceholder: string;
}

export const GAMES: readonly GameMeta[] = [
  {
    id: 'calibre',
    path: '/calibre',
    name: 'Calibre',
    tagline: 'Ordres de grandeur',
    description:
      'Classez 7 objets, animaux ou phénomènes du plus petit au plus grand selon la grandeur du jour.',
    duration: '2 min',
    accentVar: 'var(--game-calibre)',
    contactLabel: 'Signaler un bug ou suggérer un objet',
    contactPlaceholder: 'Une suggestion d’objet, une valeur à vérifier ou un bug ?',
  },
  {
    id: 'fourchette',
    path: '/fourchette',
    name: 'Fourchette',
    tagline: 'Estimation chiffrée',
    description:
      '5 questions chiffrées par jour. Encadrez la bonne réponse : plus votre fourchette est serrée, plus vous marquez.',
    duration: '2 min',
    accentVar: 'var(--game-fourchette)',
    contactLabel: 'Signaler un bug ou suggérer une question',
    contactPlaceholder: 'Une idée de question chiffrée, une précision ou un bug ?',
  },
  {
    id: 'meridien',
    path: '/meridien',
    name: 'Méridien',
    tagline: 'Latitude du Nord au Sud',
    description:
      'Classez 8 lieux emblématiques du monde du plus au Nord au plus au Sud sur la carte des latitudes.',
    duration: '2 min',
    accentVar: 'var(--game-meridien)',
    contactLabel: 'Signaler un bug ou suggérer un lieu',
    contactPlaceholder: 'Un lieu à ajouter, des coordonnées à corriger ou un bug ?',
  },
  {
    id: 'timeliner',
    path: '/timeliner',
    name: 'Timeliner',
    tagline: 'Frise chronologique',
    description:
      'Placez 6 événements historiques dans le bon ordre chronologique, en mode Classique ou Expert ×2.',
    duration: '2 min',
    accentVar: 'var(--game-timeliner)',
    contactLabel: 'Signaler un bug ou suggérer un événement',
    contactPlaceholder: 'Un événement historique à proposer, une date à vérifier ou un bug ?',
  },
] as const;

export function getGameMeta(id: GameId): GameMeta {
  return GAMES.find((g) => g.id === id) ?? GAMES[0]!;
}
