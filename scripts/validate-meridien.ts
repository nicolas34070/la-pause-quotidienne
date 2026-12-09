import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CONTINENTS, PlacesDatasetSchema, type Continent } from '../src/games/meridien/engine/schema';

const DATASET_PATH = resolve(process.cwd(), 'src/games/meridien/data/places.json');

function main(): void {
  const raw = readFileSync(DATASET_PATH, 'utf-8');
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch (error) {
    console.error('Erreur de parsing JSON dans src/games/meridien/data/places.json:', error);
    process.exit(1);
  }

  const result = PlacesDatasetSchema.safeParse(parsedJson);
  if (!result.success) {
    console.error('Validation Zod échouée pour src/games/meridien/data/places.json:');
    for (const issue of result.error.issues.slice(0, 25)) {
      console.error(`  - [${issue.path.join('.')}] ${issue.message}`);
    }
    process.exit(1);
  }

  const places = result.data;
  const errors: string[] = [];

  const seenIds = new Set<string>();
  const seenNameCountry = new Set<string>();

  const continentCounts: Record<Continent, number> = {
    Europe: 0,
    Asie: 0,
    Afrique: 0,
    'Amérique du Nord': 0,
    'Amérique du Sud': 0,
    Océanie: 0,
  };

  let northCount = 0;
  let southCount = 0;

  for (const place of places) {
    if (seenIds.has(place.id)) {
      errors.push(`ID dupliqué : ${place.id}`);
    }
    seenIds.add(place.id);

    const key = `${place.name.toLowerCase()}|${place.country.toLowerCase()}`;
    if (seenNameCountry.has(key)) {
      errors.push(`Lieu dupliqué (nom + pays) : ${place.name} (${place.country})`);
    }
    seenNameCountry.add(key);

    if (place.lat === 0 && place.lng === 0) {
      errors.push(`Coordonnées (0, 0) suspectes pour : ${place.name}`);
    }

    continentCounts[place.continent] += 1;
    if (place.lat >= 0) {
      northCount += 1;
    } else {
      southCount += 1;
    }
  }

  const southRatio = southCount / places.length;
  const northRatio = northCount / places.length;

  if (southRatio < 0.2) {
    errors.push(
      `Répartition Hémisphère Sud insuffisante : ${(southRatio * 100).toFixed(1)}% (minimum 20%).`
    );
  }
  if (northRatio < 0.5) {
    errors.push(
      `Répartition Hémisphère Nord insuffisante : ${(northRatio * 100).toFixed(1)}% (minimum 50%).`
    );
  }

  const minPerContinent: Record<Continent, number> = {
    Europe: 120,
    Asie: 120,
    Afrique: 100,
    'Amérique du Nord': 100,
    'Amérique du Sud': 80,
    Océanie: 45,
  };

  for (const continent of CONTINENTS) {
    if (continentCounts[continent] < minPerContinent[continent]) {
      errors.push(
        `Continent "${continent}" sous-représenté : ${continentCounts[continent]} (minimum ${minPerContinent[continent]}).`
      );
    }
  }

  if (errors.length > 0) {
    console.error('Erreurs de cohérence du dataset :');
    for (const err of errors.slice(0, 30)) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(`Dataset valide : ${places.length} lieux uniques.`);
  console.log(
    `Hémisphères : Nord ${northCount} (${(northRatio * 100).toFixed(1)}%) | Sud ${southCount} (${(southRatio * 100).toFixed(1)}%)`
  );
  console.log(
    `Continents : ${CONTINENTS.map((c) => `${c}: ${continentCounts[c]}`).join(' · ')}`
  );
}

main();
