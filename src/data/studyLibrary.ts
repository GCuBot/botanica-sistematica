export interface OralExample {
  species: string;
  common?: string;
  source: string;
}

export function exampleText(example: StudyExample) {
  return [example.name, example.note, example.family,
    ...(example.oral ?? []).flatMap(item => [item.species, item.common]),
  ].join(" ");
}

export interface StudyExample {
  oral?: OralExample[];
  family?: string;
  reference?: string;
  name: string;
  note: string;
}

export interface StudySource {
  document: string;
  pages: string;
}

export interface StudyGroup {
  title: string;
  scientificName?: string;
  pages: string;
  image: string;
  imageAlt: string;
  leaves: string;
  flowers: string;
  examples: StudyExample[];
  subgroup?: StudyGroup;
}

export interface CerealCycle {
  title: string;
  species: {
    name: string;
    common: string;
    subfamily: string;
    metabolism: "C3" | "C4";
    traits: string[];
    slides: { page: number; caption: string }[];
  }[];
}

export interface StudyEntry {
  cerealCycles?: CerealCycle[];
  subfamilies?: StudyGroup[];
  id: string;
  title: string;
  subtitle: string;
  category: string;
  image: string;
  imageAlt: string;
  keyDiagnostic: string;
  traits: string[];
  lookFor: string;
  confusion: string;
  examples: StudyExample[];
  keywords: string[];
  source: StudySource;
}
