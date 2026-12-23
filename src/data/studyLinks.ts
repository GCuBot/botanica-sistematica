import { exampleText } from "./studyLibrary";
import { ecoregionEntries } from "./ecoregions";

export function familyName(title: string) {
  return title.split(" ")[0];
}

// Solo se vinculan ejemplos clasificados en la ficha regional.
const byFamily = new Map<string, typeof ecoregionEntries>();
for (const region of ecoregionEntries) {
  const families = new Set(region.examples.map(item => item.family));
  for (const family of families) {
    if (!family) continue;
    const regions = byFamily.get(family) ?? [];
    regions.push({ ...region, examples: region.examples.filter(item => item.family === family) });
    byFamily.set(family, regions);
  }
}

export function regionsFor(title: string) {
  return byFamily.get(familyName(title)) ?? [];
}

export function regionalSearchText(title: string) {
  return regionsFor(title).flatMap(region => [
    region.title, ...region.examples.map(exampleText),
  ]).join(" ");
}
