"use client";

import { MyPlant, OtherPlants } from "./StudyPlants";

import OralExamples from "./OralExamples";

import PinaceaeComparison from './PinaceaeComparison';
import { FamilyLinks, RegionalExamples } from "./StudyLinks";
import { regionalSearchText } from "@/data/studyLinks";
import Image from "next/image";
import { BookOpenText, Map as MapIcon, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { exampleText } from "@/data/studyLibrary";
import type { CerealCycle, StudyEntry, StudyExample, StudyGroup } from "@/data/studyLibrary";
import { usePersistentState } from "@/hooks/usePersistentState";

type StudyMode = "lookup" | "sheets" | "map";

interface StudyCollectionProps {
  mapView?: (category: string, setCategory: (value: string) => void) => React.ReactNode;
  title: string;
  description: string;
  entries: StudyEntry[];
  categories: readonly string[];
  storagePrefix: string;
  searchLabel: string;
  searchPlaceholder: string;
  emptyMessage: string;
  diagnosticLabel: string;
  examplesLabel: string;
}

function Highlighted({ text }: { text: string }) {
  return text.split("**").map((part, index) =>
    index % 2 === 1
      ? <strong key={index} className="font-bold text-emerald-900">{part}</strong>
      : part
  );
}

function normalize(value: string) {
  return value
    .replaceAll("**", "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function groupText(group: StudyGroup): string {
  return [
    group.title,
    group.scientificName,
    group.leaves,
    group.flowers,
    ...group.examples.map(exampleText),
    group.subgroup && groupText(group.subgroup),
  ].join(" ");
}

function searchableText(entry: StudyEntry) {
  return normalize([
    entry.title,
    entry.subtitle,
    regionalSearchText(entry.title),
    entry.category,
    entry.keyDiagnostic,
    entry.lookFor,
    entry.confusion,
    ...(entry.subfamilies ?? []).map(groupText),
    ...(entry.cerealCycles ?? []).flatMap(cycle => [
      cycle.title,
      ...cycle.species.flatMap(item => [
        item.name, item.common, item.subfamily, item.metabolism,
        ...item.traits, ...item.slides.map(slide => slide.caption),
      ]),
    ]),
    ...entry.traits,
    ...entry.keywords,
    ...entry.examples.map(exampleText),
  ].join(" "));
}

function Examples({ examples }: { examples: StudyExample[] }) {
  return (
    <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {examples.map((example) => (
        <div key={example.name} className="min-w-0">
          <dt className="break-words font-semibold italic text-gray-900">
            {example.reference
              ? <a className="underline" href={example.reference} target="_blank" rel="noopener noreferrer">{example.name} ↗</a>
              : example.name}
            <OralExamples item={example} />
            <MyPlant name={example.name} />
          </dt>
          <dd className="text-gray-600">{example.note}</dd>
          {example.family && <dd className="mt-1"><FamilyLinks family={example.family} name={example.name} /></dd>}
        </div>
      ))}
    </dl>
  );
}

function GroupDetails({ group, parent, query }: { group: StudyGroup; parent?: string; query?: string }) {
  const matchesExample = query && group.examples.some(example =>
    normalize(exampleText(example)).includes(query)
  );
  const Heading = parent ? "h6" : "h5";
  return (
    <section className={parent
      ? "mt-4 border-l-4 border-emerald-300 bg-emerald-50 p-3 sm:p-4"
      : "mt-5 border-t border-gray-200 pt-4"}>
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-gray-600">
        <span className="font-semibold uppercase text-emerald-800">
          {parent ? `Dentro de ${parent}` : "Subfamilia"}
        </span>
        <span>Diapositivas {group.pages}</span>
      </div>
      <Heading className="mt-1 text-lg font-bold text-gray-900">{group.title}</Heading>
      {group.scientificName && <p className="text-sm italic text-gray-600">{group.scientificName}</p>}
      <div className="mt-3 grid items-start gap-4 sm:grid-cols-[2fr_3fr] sm:gap-6">
        <a href={group.image} target="_blank" rel="noopener noreferrer"
          aria-label={`Ampliar foto de ${group.title} en otra pestaña`}
          className="block cursor-zoom-in overflow-hidden rounded-md">
          <Image
            src={group.image}
            alt={group.imageAlt}
            width={999}
            height={749}
            sizes="(max-width: 640px) 100vw, 40vw"
            className="h-auto w-full"
          />
        </a>
        <dl className="grid gap-3 text-sm leading-relaxed text-gray-700">
          <div>
            <dt className="font-bold text-gray-900">Hojas</dt>
            <dd><Highlighted text={group.leaves} /></dd>
          </div>
          <div>
            <dt className="font-bold text-gray-900">Flores</dt>
            <dd><Highlighted text={group.flowers} /></dd>
          </div>
        </dl>
      </div>
      <details className="mt-3" open={Boolean(matchesExample)}>
        <summary className="cursor-pointer text-sm font-semibold text-emerald-800">
          Ejemplos de la clase ({group.examples.length})
        </summary>
        <Examples examples={group.examples} />
      </details>
      {group.subgroup && <GroupDetails group={group.subgroup} parent={group.title} query={query} />}
    </section>
  );
}

function CerealDetails({ cycles }: { cycles: CerealCycle[] }) {
  return (
    <div className="mt-6 border-t border-gray-200 pt-5">
      <h4 className="text-xl font-bold text-gray-900">Cereales por ciclo</h4>
      <nav className="mt-3 flex flex-wrap gap-2" aria-label="Ir a un cereal">
        {cycles.flatMap(cycle => cycle.species.map(item => (
          <a key={item.name} href={`#cereal-${item.name.split(" ")[0]}`}
            className="rounded-md border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
            {item.common}
          </a>
        )))}
      </nav>
      {cycles.map(cycle => (
        <section key={cycle.title} className="mt-5">
          <h5 className="border-l-4 border-emerald-700 bg-emerald-50 px-3 py-2 font-bold text-emerald-900">{cycle.title}</h5>
          {cycle.species.map(item => (
            <section key={item.name} id={`cereal-${item.name.split(" ")[0]}`}
              className="scroll-mt-6 border-b border-gray-200 py-5 last:border-b-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h6 className="text-lg font-bold text-gray-900">
                  {item.common} <i className="ml-1 text-base font-normal text-gray-700">{item.name}</i>
                  <MyPlant name={item.name} />
                </h6>
                <span className="rounded bg-gray-100 px-2 py-1 text-sm font-semibold text-gray-800">
                  {item.subfamily} · {item.metabolism}
                </span>
              </div>
              <div className="mt-3 grid gap-5 md:grid-cols-2">
                <ul className="space-y-3 text-sm leading-relaxed text-gray-700">
                  {item.traits.map(trait => (
                    <li key={trait} className="border-l-2 border-emerald-300 pl-3"><Highlighted text={trait} /></li>
                  ))}
                </ul>
                <div className="grid grid-cols-2 content-start gap-3">
                  {item.slides.map(({ page, caption }) => {
                    const src = `/study/second-exam/poaceae-${page}.jpg`;
                    return (
                      <a key={page} href={src} target="_blank" rel="noopener noreferrer"
                        className="cursor-zoom-in text-xs leading-snug text-gray-600 hover:underline">
                        <Image src={src} alt={`Ampliar lámina de ${item.common.toLowerCase()}`}
                          width={999} height={749} sizes="(max-width: 768px) 45vw, 240px"
                          className="mb-2 h-auto w-full rounded border border-gray-200" />
                        <b>{page}</b> · {caption}
                      </a>
                    );
                  })}
                </div>
              </div>
            </section>
          ))}
        </section>
      ))}
      <p className="text-xs text-gray-500">
        <a className="underline" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8640679/" target="_blank" rel="noopener noreferrer">
          Referencia complementaria sobre las subfamilias del arroz, el maíz y el sorgo
        </a>
      </p>
    </div>
  );
}

export function EntryDetails({
  entry,
  query,
  diagnosticLabel,
  examplesLabel,
}: {
  entry: StudyEntry;
  query?: string;
  diagnosticLabel: string;
  examplesLabel: string;
}) {
  const expanded = entry.subfamilies || entry.cerealCycles || entry.id === "pinaceae";
  return (
    <article className={`overflow-hidden border border-gray-200 bg-white${expanded ? " md:col-span-2" : ""}`}>
      <div
        className="relative bg-gray-950"
        style={{ aspectRatio: "16 / 9", minHeight: "220px", maxHeight: expanded ? "360px" : undefined, width: "100%" }}
      >
        <Image
          src={entry.image}
          alt={entry.imageAlt}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-contain"
        />
      </div>

      <div className="p-4 sm:p-6">
        <p className="text-xs font-semibold uppercase text-emerald-800">{entry.subfamilies ? "Familia" : entry.category}</p>
        <h3 className="mt-1 text-2xl font-bold text-gray-900">{entry.title}</h3>
        <p className="mt-1 text-sm text-gray-600">{entry.subtitle}</p>

        <div className="mt-5 border-l-4 border-amber-400 bg-amber-50 px-3 py-3 text-sm text-gray-900 dark-panel-warm">
          <span className="mr-1.5 text-xs font-bold uppercase text-gray-700">{diagnosticLabel}:</span>
          <span className={expanded ? undefined : "font-semibold"}><Highlighted text={entry.keyDiagnostic} /></span>
        </div>

        {entry.id === "pinaceae" && <PinaceaeComparison />}

        <ul className="mt-5 grid gap-x-6 gap-y-3 text-sm text-gray-700 sm:grid-cols-2">
          {entry.traits.map((trait) => (
            <li key={trait} className="border-l-2 border-emerald-300 pl-3">
              <Highlighted text={trait} />
            </li>
          ))}
        </ul>

        <div className="mt-6 grid gap-5 border-t border-gray-200 pt-5 text-sm text-gray-700 sm:grid-cols-2">
          <div>
            <h4 className="font-bold text-gray-900">Qué mirar</h4>
            <p className="mt-1">{entry.lookFor}</p>
          </div>
          <div>
            <h4 className="font-bold text-gray-900">{entry.subfamilies ? "Cómo interpretar la foto" : entry.cerealCycles ? "Posible confusión" : "Diferenciar de"}</h4>
            <p className="mt-1">{entry.confusion}</p>
          </div>
        </div>

        {entry.examples.length > 0 && (
          <div className="mt-6 border-t border-gray-200 pt-5">
            <h4 className="text-xs font-bold uppercase text-gray-600">{examplesLabel}</h4>
            <Examples examples={entry.examples} />
          </div>
        )}

        <RegionalExamples title={entry.title} />

        {entry.cerealCycles && <CerealDetails cycles={entry.cerealCycles} />}

        {entry.subfamilies && (
          <section className="mt-6 border-t border-gray-200 pt-5">
            <h4 className="text-xl font-bold text-gray-900">Subfamilias del segundo parcial</h4>
            <p className="mt-1 text-sm text-gray-700">
              Compará las hojas y las flores de las tres subfamilias. El grupo mimosoide forma parte de las cesalpinioideas.
            </p>
            {entry.subfamilies.map((group) => (
              <GroupDetails key={group.title} group={group} query={query} />
            ))}
          </section>
        )}

        <OtherPlants title={entry.title} entry={entry} />
        <p className="mt-6 border-t border-gray-200 pt-4 text-xs text-gray-500">
          Fuente: {entry.source.document} · diapositivas {entry.source.pages}
        </p>
      </div>
    </article>
  );
}

export default function StudyCollection({
  mapView,
  title,
  description,
  entries,
  categories,
  storagePrefix,
  searchLabel,
  searchPlaceholder,
  emptyMessage,
  diagnosticLabel,
  examplesLabel,
}: StudyCollectionProps) {
  const [mode, setMode] = usePersistentState<StudyMode>(
    `${storagePrefix}:mode`,
    mapView ? "map" : "lookup",
    mapView ? ["map", "lookup", "sheets"] : ["lookup", "sheets"]
  );
  const [query, setQuery] = useState("");
  const [selectedLookupId, setSelectedLookupId] = useState<string | null>(null);
  const [category, setCategory] = usePersistentState(
    `${storagePrefix}:category`,
    categories[0],
    categories
  );

  const normalizedQuery = normalize(query.trim());
  const results = useMemo(() => {
    if (normalizedQuery.length < 2) return [];
    return entries
      .filter((entry) => searchableText(entry).includes(normalizedQuery))
      .slice(0, 12);
  }, [entries, normalizedQuery]);

  const selectedLookup = entries.find((entry) => entry.id === selectedLookupId) ?? null;
  const visibleSheets = category === categories[0]
    ? entries
    : entries.filter((entry) => entry.category === category);

  return (
    <section className="min-w-0 max-w-full overflow-hidden">
      <div className="mb-5 min-w-0">
        <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
        <p className="mt-1 max-w-full break-words text-gray-600">{description}</p>
      </div>

      <div className="mb-6 flex overflow-x-auto border-b border-gray-300" role="tablist" aria-label={`Modos de ${title}`}>
        {mapView && (
          <button
            type="button"
            role="tab"
            aria-selected={mode === "map"}
            onClick={() => setMode("map")}
            className={`flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold ${mode === "map" ? "border-emerald-700 text-emerald-800" : "border-transparent text-gray-600 hover:text-gray-900"}`}
          >
            <MapIcon aria-hidden="true" size={17} />
            Mapa
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={mode === "lookup"}
          onClick={() => setMode("lookup")}
          className={`flex items-center gap-2 border-b-2 px-2 sm:px-4 py-3 text-sm font-semibold ${mode === "lookup" ? "border-emerald-700 text-emerald-800" : "border-transparent text-gray-600 hover:text-gray-900"}`}
        >
          <Search aria-hidden="true" size={17} />
          Consulta
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "sheets"}
          onClick={() => setMode("sheets")}
          className={`flex items-center gap-2 border-b-2 px-2 sm:px-4 py-3 text-sm font-semibold ${mode === "sheets" ? "border-emerald-700 text-emerald-800" : "border-transparent text-gray-600 hover:text-gray-900"}`}
        >
          <BookOpenText aria-hidden="true" size={17} />
          Fichas
        </button>
      </div>

      {mode !== "lookup" && (
        <div className="mb-5 flex flex-wrap gap-1 border-b border-gray-200" aria-label="Filtrar por grupo">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={`shrink-0 border-b-2 px-3 py-2.5 text-sm font-semibold ${category === item ? "border-emerald-700 text-emerald-800" : "border-transparent text-gray-600 hover:text-gray-900"}`}
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {mode === "map" ? mapView?.(category, setCategory) : mode === "lookup" ? (
        <div className="mx-auto min-w-0 max-w-4xl">
          <label htmlFor={`${storagePrefix}-search`} className="text-sm font-semibold text-gray-800">
            {searchLabel}
          </label>
          <div className="relative mt-2">
            <Search aria-hidden="true" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              id={`${storagePrefix}-search`}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelectedLookupId(null);
              }}
              placeholder={searchPlaceholder}
              className="min-w-0 w-full rounded-md border border-gray-300 py-2.5 pl-10 pr-3 text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          {normalizedQuery.length >= 2 && !selectedLookup && (
            <div className="mt-2 overflow-hidden border border-gray-200 bg-white">
              {results.length > 0 ? results.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedLookupId(entry.id)}
                  className="flex w-full items-start justify-between gap-3 border-b border-gray-100 px-3 py-3 text-left last:border-b-0 hover:bg-emerald-50"
                >
                  <span>
                    <span className="block font-semibold text-gray-900">{entry.title}</span>
                    <span className="mt-0.5 block text-xs text-gray-600">{entry.subtitle}</span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-emerald-800">{entry.category}</span>
                </button>
              )) : (
                <p className="px-3 py-3 text-sm text-gray-600">{emptyMessage}</p>
              )}
            </div>
          )}

          {selectedLookup && (
            <div className="mt-5">
              <EntryDetails entry={selectedLookup} query={normalizedQuery} diagnosticLabel={diagnosticLabel} examplesLabel={examplesLabel} />
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className="mb-4 flex items-end justify-between gap-3">
            <h3 className="text-xl font-bold text-gray-900">{category}</h3>
            <span className="shrink-0 text-xs font-semibold text-gray-500">
              {visibleSheets.length} {visibleSheets.length === 1 ? "ficha" : "fichas"}
            </span>
          </div>

          <div className="grid items-start gap-5 md:grid-cols-2">
            {visibleSheets.map((entry) => (
              <EntryDetails
                key={entry.id}
                entry={entry}
                diagnosticLabel={diagnosticLabel}
                examplesLabel={examplesLabel}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
