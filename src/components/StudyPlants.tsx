"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Leaf } from "lucide-react";
import { especiesData } from "@/data/clados";
import { getPhotoRecordsPage } from "@/lib/supabaseOperations";
import type { StudyEntry, StudyExample, StudyGroup } from "@/data/studyLibrary";
import { familyName, regionsFor } from "@/data/studyLinks";
import { indexStudyPlants, speciesKey, studyFamily } from "@/lib/studyPlants";
import type { PhotoRecord } from "@/types";

const RecordDetails = dynamic(() => import("./PlantRecordDetails"), {
  loading: () => <p className="bg-white p-4 text-gray-700">Abriendo planta…</p>,
});

const Plants = createContext<{
  bySpecies: Map<string, PhotoRecord[]>;
  open: (record: PhotoRecord) => void;
} | null>(null);

export interface StudyPlantProps {
  userId: string;
  completeRecords: PhotoRecord[] | null;
}

export function StudyPlants({ userId, completeRecords, children }: StudyPlantProps & { children: ReactNode }) {
  const [loaded, setLoaded] = useState<PhotoRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<PhotoRecord | null>(null);

  useEffect(() => {
    if (completeRecords) return;
    let cancelled = false;
    async function load() {
      const records: PhotoRecord[] = [];
      while (!cancelled) {
        const page = await getPhotoRecordsPage(userId, records.length, 500);
        if (cancelled) return;
        records.push(...page.records);
        if (records.length >= page.total || !page.records.length) break;
      }
      if (!cancelled) setLoaded(records);
    }
    load().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [userId, completeRecords, attempt]);

  const records = completeRecords ?? loaded;
  const value = useMemo(() => ({
    bySpecies: indexStudyPlants(records ?? [], userId, especiesData),
    open: setSelected,
  }), [records, userId]);

  return (
    <Plants.Provider value={value}>
      {!records && (
        <p className="mb-3 text-sm text-gray-600">
          {failed ? <>No se pudo consultar Mis plantas.{" "}
            <button type="button" className="underline" onClick={() => {
              setFailed(false);
              setAttempt(n => n + 1);
            }}>Reintentar</button>
          </> : "Buscando coincidencias en Mis plantas…"}
        </p>
      )}
      {children}
      {selected && (
        <dialog
          ref={node => { if (node && !node.open) node.showModal(); }}
          className="m-auto bg-transparent backdrop:bg-transparent"
          aria-label={"Mis plantas · N.º " + selected.plant_number}
          onCancel={event => { event.preventDefault(); setSelected(null); }}
        >
          <RecordDetails record={selected} onClose={() => setSelected(null)} />
        </dialog>
      )}
    </Plants.Provider>
  );
}

export function useStudySpecies() {
  const plants = useContext(Plants);
  return useMemo(() => Array.from(plants?.bySpecies.values() ?? [], records =>
    especiesData[records[0].especie_id]
  ), [plants]);
}

export function MyPlant({ name }: { name: string }) {
  const plants = useContext(Plants);
  const matches = plants?.bySpecies.get(speciesKey(name));
  if (!plants || !matches) return null;
  return (
    <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
      {matches.map(record => (
        <button key={record.id} type="button" onClick={() => plants.open(record)}
          aria-label={name + " · Abrir mi planta número " + record.plant_number}
          className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold not-italic text-emerald-800 hover:underline">
          <Leaf size={13} aria-hidden="true" /> Mi planta N.º {record.plant_number}
        </button>
      ))}
    </span>
  );
}

function exampleNames(item: StudyExample) {
  return [item.name, ...(item.oral ?? []).map(example => example.species)];
}

function groupNames(group: StudyGroup): string[] {
  return [
    ...group.examples.flatMap(exampleNames),
    ...(group.subgroup ? groupNames(group.subgroup) : []),
  ];
}

export function OtherPlants({ title, entry, examples }: {
  title: string;
  entry?: StudyEntry;
  examples?: { scientificName: string }[];
}) {
  const plants = useContext(Plants);
  const family = familyName(title);
  if (!plants || !family.endsWith("aceae")) return null;

  const shown = new Set([
    ...(examples ?? []).map(item => item.scientificName),
    ...(entry?.examples ?? []).flatMap(exampleNames),
    ...(entry?.subfamilies ?? []).flatMap(groupNames),
    ...(entry?.cerealCycles ?? []).flatMap(cycle => cycle.species.map(item => item.name)),
    ...regionsFor(title).flatMap(region => region.examples.flatMap(exampleNames)),
  ].map(speciesKey));

  const others = Array.from(plants.bySpecies.entries())
    .filter(([key]) => !shown.has(key))
    .map(([, records]) => especiesData[records[0].especie_id])
    .filter(species => studyFamily(species) === family);
  if (!others.length) return null;

  return (
    <details className="mt-5 border-t border-gray-200 pt-4" open={others.length <= 3}>
      <summary className="cursor-pointer font-bold text-emerald-800">
        Otras plantas mías de esta familia ({others.length})
      </summary>
      <ul className="mt-2 space-y-2 text-sm text-gray-700">
        {others.map(species => (
          <li key={species.id}>
            <i>{species.nombreCientifico}</i>
            {species.nombreVulgar && " · " + species.nombreVulgar}
            <MyPlant name={species.nombreCientifico} />
          </li>
        ))}
      </ul>
    </details>
  );
}
