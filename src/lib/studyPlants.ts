import { normalizeTaxonName, getAllNames, taxonomicAliases } from "@/data/taxonomicAliases";
import type { Especie, PhotoRecord } from "@/types";

const synonyms = new Map([
  ["prosopis alba", "neltuma alba"],
  ["acacia caven", "vachellia caven"],
]);
for (const entry of taxonomicAliases) {
  for (const name of getAllNames(entry)) {
    synonyms.set(normalizeTaxonName(name), normalizeTaxonName(entry.acceptedName));
  }
}

export function speciesKey(name: string) {
  const key = normalizeTaxonName(name).replace(/\s+/g, " ").replace(/ x /g, " × ");
  return synonyms.get(key) ?? key;
}

export function indexStudyPlants(records: PhotoRecord[], userId: string, catalog: Record<string, Especie>) {
  const bySpecies = new Map<string, PhotoRecord[]>();
  for (const record of records) {
    if (record.user_id !== userId) continue;
    const species = catalog[record.especie_id];
    if (!species) continue;
    const key = speciesKey(species.nombreCientifico);
    // El manual también permite guardar identificaciones a nivel de familia o género.
    if (!key.includes(" ") || /\bspp?\.?(?: |$)/.test(key)) continue;
    const list = bySpecies.get(key) ?? [];
    list.push(record);
    bySpecies.set(key, list);
  }
  return bySpecies;
}

const manualFamilies: Record<string, string> = {
  Gramineae: "Poaceae",
  Palmae: "Arecaceae",
  Leguminosae: "Fabaceae",
  Cruciferae: "Brassicaceae",
  Umbelliferae: "Apiaceae",
  Labiatae: "Lamiaceae",
  Compositae: "Asteraceae",
};

export function studyFamily(species: Especie) {
  const family = species.familia.replace(/^[IVXLCDM]+\.\s*/, "").split(" ")[0];
  return manualFamilies[family] ?? family;
}
