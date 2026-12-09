import { z } from 'zod';

export const CONTINENTS = [
  'Europe',
  'Asie',
  'Afrique',
  'Amérique du Nord',
  'Amérique du Sud',
  'Océanie',
] as const;

export type Continent = (typeof CONTINENTS)[number];

export const PlaceSchema = z.object({
  id: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'id doit être un slug ASCII minuscule'),
  name: z.string().trim().min(1).max(100),
  country: z.string().trim().min(1).max(80),
  continent: z.enum(CONTINENTS),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  note: z.string().trim().min(10).max(200),
});

export type Place = z.infer<typeof PlaceSchema>;

export const PlacesDatasetSchema = z.array(PlaceSchema).min(800, {
  message: 'Le dataset doit contenir au moins 800 lieux.',
});
