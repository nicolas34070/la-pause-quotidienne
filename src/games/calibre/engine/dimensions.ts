import type { DimensionId, DimensionMeta } from './types';

export const DIMENSIONS: readonly DimensionMeta[] = [
  {
    id: 'mass',
    label: 'Masse',
    shortLabel: 'Masse',
    unit: 'kg',
    prompt: 'Du plus léger au plus lourd',
    lowLabel: 'Plus léger',
    highLabel: 'Plus lourd',
    accent: '#b45309',
  },
  {
    id: 'length',
    label: 'Hauteur / Longueur',
    shortLabel: 'Hauteur',
    unit: 'm',
    prompt: 'Du plus court au plus grand',
    lowLabel: 'Plus petit',
    highLabel: 'Plus grand',
    accent: '#1d4ed8',
  },
  {
    id: 'speed',
    label: 'Vitesse',
    shortLabel: 'Vitesse',
    unit: 'km/h',
    prompt: 'Du plus lent au plus rapide',
    lowLabel: 'Plus lent',
    highLabel: 'Plus rapide',
    accent: '#be123c',
  },
  {
    id: 'duration',
    label: 'Durée',
    shortLabel: 'Durée',
    unit: 's',
    prompt: 'Du plus bref au plus long',
    lowLabel: 'Plus bref',
    highLabel: 'Plus long',
    accent: '#6d28d9',
  },
  {
    id: 'distance',
    label: 'Distance',
    shortLabel: 'Distance',
    unit: 'km',
    prompt: 'Du plus proche au plus lointain',
    lowLabel: 'Plus court',
    highLabel: 'Plus long',
    accent: '#0f766e',
  },
  {
    id: 'area',
    label: 'Surface',
    shortLabel: 'Surface',
    unit: 'm²',
    prompt: 'De la plus petite à la plus vaste',
    lowLabel: 'Plus petit',
    highLabel: 'Plus vaste',
    accent: '#15803d',
  },
  {
    id: 'temperature',
    label: 'Température',
    shortLabel: 'Température',
    unit: '°C',
    prompt: 'Du plus froid au plus chaud',
    lowLabel: 'Plus froid',
    highLabel: 'Plus chaud',
    accent: '#c2410c',
    allowNonPositive: true,
  },
] as const;

export const DIMENSION_IDS: readonly DimensionId[] = DIMENSIONS.map((d) => d.id);

export const DIMENSION_MAP: Record<DimensionId, DimensionMeta> = Object.fromEntries(
  DIMENSIONS.map((d) => [d.id, d])
) as Record<DimensionId, DimensionMeta>;
