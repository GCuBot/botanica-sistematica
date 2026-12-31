import { examTaxa, cerealStudyCards, rosaceaeStudyCards } from "@/data/firstExam";
import { secondExamEntries } from "@/data/secondExam";
import { ecoregionEntries } from "@/data/ecoregions";
import type { StudyExample, StudyGroup } from "@/data/studyLibrary";
import { speciesKey, studyFamily } from "@/lib/studyPlants";
import type { Especie } from "@/types";

export const modes = {
  mixed: "Final integrador",
  first: "Primer parcial",
  second: "Segundo parcial",
  regions: "Ecorregiones",
  plants: "Mis plantas",
};

export type Mode = keyof typeof modes;
type Area = Exclude<Mode, "mixed">;
export type Question = {
  id: string;
  area: Area;
  step: number;
  prompt: string;
  answer: string;
  source: string;
};
type Pair = [string, string];

function topic(area: Area, key: string, source: string, questions: [Pair, Pair, Pair]): Question[] {
  return questions.map(([prompt, answer], step) => ({
    id: [area, key, step].join("/"), area, step, source, prompt, answer: answer.replaceAll("**", ""),
  }));
}

function names(item: StudyExample) {
  return item.oral?.map(o => o.species) ?? [item.name];
}

const regionNames = new Map<string, string[]>();
for (const region of ecoregionEntries) {
  for (const name of region.examples.flatMap(names)) {
    const key = speciesKey(name);
    regionNames.set(key, [...(regionNames.get(key) ?? []), region.title]);
  }
}

function distribution(name: string): Pair | undefined {
  const places = regionNames.get(speciesKey(name));
  if (places) return [
    "¿En qué ecorregión de las fichas se menciona " + name + "? Nombrá una.",
    places.join(" o "),
  ];
}

const first: Question[][] = [];
for (const taxon of examTaxa) {
  const level = taxon.name.endsWith("oideae") ? "subfamilia" : "familia";
  for (const item of taxon.examples) {
    const others = taxon.examples.filter(e => e !== item);
    first.push(topic("first", taxon.id + "/" + item.scientificName, taxon.name, [
      ["¿A qué " + level + " pertenece " + item.scientificName + "?", taxon.name + " · " + item.commonName],
      ["¿Qué caracteres te permiten reconocer " + taxon.name + "?", taxon.keyDiagnostic + "\n" + taxon.lookFor],
      ["Nombrá otros dos ejemplos de " + taxon.name + " además de " + item.scientificName + ".",
        others.map(e => e.scientificName + " · " + e.commonName).join("\n")],
    ]));
  }
}
for (const card of [...rosaceaeStudyCards, ...cerealStudyCards]) {
  first.push(topic("first", card.id, card.group, [
    ["¿Qué caracteres distinguen a " + card.name + "?", card.diagnosticTraits.join("\n")],
    ["¿Qué mirarías en una muestra de " + card.name + "?", card.lookFor],
    ["¿Con qué se puede confundir " + card.name + " o qué precaución tomarías al identificarlo?", card.confusion],
  ]));
}

function groups(group: StudyGroup): StudyGroup[] {
  return [group, ...(group.subgroup ? groups(group.subgroup) : [])];
}

const second: Question[][] = [];
for (const entry of secondExamEntries) {
  const ref = entry.title + " · " + entry.source.document + " · diap. " + entry.source.pages;
  for (const item of entry.examples) {
    for (const name of names(item)) {
      const others = entry.examples.filter(e => e !== item).flatMap(names);
      second.push(topic("second", entry.id + "/" + name, ref, [
        ["¿A qué familia pertenece " + name + "?", entry.title + "\n" + item.note],
        ["¿Cómo reconocerías la familia " + entry.title + "?", entry.keyDiagnostic + "\n" + entry.traits.join("\n")],
        distribution(name) ?? (others.length
          ? ["Nombrá otro ejemplo de " + entry.title + " además de " + name + ".", others.join("\n")]
          : ["¿Qué observarías en una muestra de " + entry.title + "?", entry.lookFor]),
      ]));
    }
  }
  for (const group of entry.subfamilies?.flatMap(groups) ?? []) {
    for (const name of group.examples.flatMap(names)) {
      second.push(topic("second", entry.id + "/" + name, ref, [
        ["¿A qué familia y grupo pertenece " + name + "?", entry.title + " · " + group.title + (group.scientificName ? " · " + group.scientificName : "")],
        ["¿Cómo son las flores del grupo de " + name + "?", group.flowers],
        distribution(name) ?? ["¿Cómo son las hojas del grupo de " + name + "?", group.leaves],
      ]));
    }
  }
  for (const cereal of entry.cerealCycles?.flatMap(c => c.species) ?? []) {
    second.push(topic("second", cereal.name, ref, [
      ["¿Cuál es el nombre científico del cultivo de " + cereal.common.toLowerCase() + "?", cereal.name],
      ["¿A qué subfamilia pertenece " + cereal.name + " y qué metabolismo fotosintético presenta?", cereal.subfamily + " · " + cereal.metabolism],
      ["Describí los caracteres que distinguen a " + cereal.name + ".", cereal.traits.join("\n")],
    ]));
  }
}
second.push(topic("second", "pinaceae/ramas", "Pinaceae · Comparación de géneros", [
  ["¿Cómo distinguís Pinus de Cedrus con una ramita sin conos?", "Pinus tiene fascículos de pocas acículas, generalmente 2, 3 o 5. Cedrus presenta numerosas acículas en rosetas sobre los brotes cortos."],
  ["¿Por qué una acícula solitaria no basta para identificar Abies?", "Los brotes largos jóvenes de Cedrus también tienen acículas solitarias. Buscá rosetas en las ramas viejas. Abies carece de braquiblastos."],
  ["¿Qué diferencia queda en la ramita de Abies y Picea cuando caen las acículas?", "Abies deja cicatrices circulares lisas. Picea deja salientes leñosas."],
]));

const regions = ecoregionEntries.map(entry => {
  const plants = entry.examples.flatMap(names).filter(n => n !== "Ovis aries" && n.includes(" "));
  return topic("regions", entry.id, entry.title + " · diap. " + entry.source.pages, [
    ["¿Qué ecorregión corresponde a esta descripción?\n" + entry.keyDiagnostic, entry.title],
    ["Nombrá dos especies vegetales mencionadas en la ficha de " + entry.title + ".", plants.join("\n")],
    ["¿Cómo distinguís " + entry.title + " de otros ambientes?", entry.confusion + "\n" + entry.lookFor],
  ]);
});

export function plantTopics(plants: Especie[]) {
  return plants.map(plant => {
    const name = plant.nombreCientifico;
    return topic("plants", plant.id, "Mis plantas · " + name, [
      ["En tu herbario, ¿a qué familia pertenece " + name + "?", studyFamily(plant) + " · " + plant.nombreVulgar],
      ["¿Cómo reconocerías " + name + " en una muestra?", plant.caracteristicas || plant.descripcion],
      distribution(name) ?? ["¿Qué distribución o ambiente indica el manual para " + name + "?", plant.distribucion],
    ]);
  });
}

export const syllabus = { first, second, regions };

function shuffled<T>(items: T[]) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function drawTopics(mode: Mode, count: number, plants: Question[][], pending: Set<string>) {
  const pools = mode === "mixed" ? shuffled([first, second, regions]) : [mode === "plants" ? plants : syllabus[mode]];
  const used = new Set<string>();
  const result: Question[] = [];
  const queues = pools.map(pool => shuffled(pool).sort((a, b) =>
    Number(a.some(q => pending.has(q.id))) - Number(b.some(q => pending.has(q.id)))
  ));
  for (let i = 0; i < count; i++) {
    const queue = queues[i % queues.length];
    if (!queue.length) break;
    const index = queue.findLastIndex(t => !used.has(t[0].source));
    const [next] = queue.splice(index, 1);
    used.add(next[0].source);
    result.push(...next);
  }
  return result;
}
