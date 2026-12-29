"use client";

import { MyPlant } from "./StudyPlants";

import OralExamples from "./OralExamples";

import { FamilyLinks } from "./StudyLinks";
import Image from "next/image";
import { useRef, useState } from "react";
import VegetationProfile from "@/components/VegetationProfile";
import { ecoregionCategories, ecoregionEntries } from "@/data/ecoregions";
import paths from "@/data/ecoregionPaths.json";
import type { StudyEntry } from "@/data/studyLibrary";

// Coordenadas en el viewBox. El punto de la Prepuna es orientativo.
type Label = [color: string, x: number, y: number, labelX: number, labelY: number, text: string];
const labels: Record<string, Label> = {
  puna: ["#b28ab8", 198, 47, 132, 24, "Puna"],
  prepuna: ["#965351", 199.5, 66, 132, 63, "Prepuna"],
  yungas: ["#14734e", 203, 105, 132, 103, "Yungas"],
  "altos-andes": ["#7589b0", 150, 166, 109, 160, "Altos Andes"],
  monte: ["#e9bc71", 178, 200, 109, 211, "Monte"],
  espinal: ["#9aaf52", 232, 278, 109, 273, "Espinal"],
  "bosques-patagonicos": ["#24796f", 135, 332, 109, 344, "Bosques|Patagónicos"],
  "chaco-seco": ["#db853d", 242, 67, 319, 20, "Chaco seco"],
  "chaco-humedo": ["#c9a139", 262, 117, 326, 53, "Chaco húmedo"],
  "selva-paranaense": ["#3a9349", 340, 95, 361, 91, "Selva|Paranaense"],
  "esteros-ibera": ["#42a9be", 293, 113, 356, 134, "Esteros|del Iberá"],
  "campos-malezales": ["#92c780", 306, 130, 345, 177, "Campos y|Malezales"],
  "delta-islas-parana": ["#397bb4", 274, 195, 338, 220, "Delta e islas|del Paraná"],
  pampa: ["#65b792", 255, 231, 330, 263, "Pampa"],
  "estepa-patagonica": ["#ba9983", 157, 409, 221, 375, "Estepa|Patagónica"],
  "islas-malvinas": ["#747fab", 286, 469, 327, 470, "Islas Malvinas"],
  antartida: ["#82bcd6", 382, 383, 340, 419, "Antártida"],
};

const regions = ecoregionEntries.map(entry => ({
  entry,
  path: paths[entry.id as keyof typeof paths],
  label: labels[entry.id],
}));
const families = [...new Set(ecoregionEntries.flatMap(entry =>
  entry.examples.flatMap(example => example.family ? [example.family] : [])
))].sort();

function RegionCard({ entry, family }: { entry: StudyEntry; family: string }) {
  const studied = entry.examples.filter(item => item.family);
  const others = entry.examples.filter(item => !item.family);
  return (
    <article className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: labels[entry.id][0] }} />
        <h3 aria-live="polite" className="text-2xl font-bold text-gray-900">{entry.title}</h3>
      </div>
      <div className="mt-3">
        <VegetationProfile id={entry.id} />
      </div>
      <p className="mt-2 text-sm leading-relaxed text-gray-700">{entry.keyDiagnostic}</p>
      <h4 className="mt-5 text-sm font-bold text-emerald-800">Flora de familias vistas en clase</h4>
      <ul className="mt-1">
        {studied.map(item => (
          <li key={item.name} className={`flex flex-wrap items-center justify-between gap-1 border-b border-gray-200 py-2 text-sm ${family === item.family ? "bg-emerald-50 px-2" : ""}`}>
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-semibold italic text-gray-900">
                {item.reference
                  ? <a className="underline decoration-dotted underline-offset-4" href={item.reference} target="_blank" rel="noopener noreferrer" title="Fuente complementaria">{item.name} ↗</a>
                  : item.name}
                <OralExamples item={item} /><MyPlant name={item.name} />
              </p>
              <p className="text-gray-600">{item.note}</p>
            </div>
            {item.family && <FamilyLinks family={item.family} name={item.name} />}
          </li>
        ))}
      </ul>
      {others.length > 0 && (
        <div className="mt-4 text-sm text-gray-700">
          <h4 className="font-bold text-gray-900">Otros ejemplos de la ficha</h4>
          {others.map(item => <p className="mt-1" key={item.name}><i>{item.name}</i><OralExamples item={item} /><MyPlant name={item.name} /> · {item.note}</p>)}
        </div>
      )}
      <details className="mt-4 text-sm text-gray-700">
        <summary className="cursor-pointer font-bold text-emerald-800">Ambiente y claves para reconocerlo</summary>
        <ul className="my-3 list-disc space-y-2 pl-5">{entry.traits.map(trait => <li key={trait}>{trait}</li>)}</ul>
        <p><b>Qué mirar</b> · {entry.lookFor}</p>
        <p className="mt-2"><b>Cómo diferenciarlo</b> · {entry.confusion}</p>
      </details>
      <a className="mt-4 block cursor-zoom-in" href={entry.image} target="_blank" rel="noopener noreferrer" aria-label={`Ampliar lámina de ${entry.title}`}>
        <Image src={entry.image} alt={entry.imageAlt} width={480} height={360} className="h-48 w-full rounded-lg bg-gray-950 object-contain" />
      </a>
      <p className="mt-2 text-xs text-gray-500">{entry.source.document} · diapositivas {entry.source.pages}</p>
    </article>
  );
}

export default function EcoregionMap({ category, setCategory }: {
  category: string;
  setCategory: (value: string) => void;
}) {
  const [compare, setCompare] = useState(false);
  const all = ecoregionCategories[0];
  const card = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState("pampa");
  const [family, setFamily] = useState("");
  const group = regions.filter(({ entry }) => category === all || entry.category === category);
  const available = families.filter(name => group.some(({ entry }) =>
    entry.examples.some(item => item.family === name)
  ));
  if (family && !available.includes(family)) {
    setFamily("");
    return null;
  }
  const matches = group.filter(({ entry }) => !family || entry.examples.some(item => item.family === family));
  const current = matches.find(({ entry }) => entry.id === selected) ?? matches[0];

  function select(id: string) {
    const target = regions.find(({ entry }) => entry.id === id);
    if (!target) return;
    if (!group.includes(target)) setCategory(all);
    if (!matches.includes(target)) setFamily("");
    setSelected(id);
    if (window.matchMedia("(max-width: 767px)").matches) {
      card.current?.scrollIntoView({ block: "start" });
    }
  }

  return (
    <div className="grid items-start gap-5 md:grid-cols-[1.1fr_1fr]">
      <div className="min-w-0">
        <div className="mb-3 flex rounded-lg bg-gray-100 p-1 text-sm font-semibold text-gray-700" role="group" aria-label="Vista de ecorregiones">
          {["Mapa de Argentina", "Comparar vegetación"].map((label, index) => (
            <button type="button" key={label} aria-pressed={compare === (index === 1)}
              onClick={() => setCompare(index === 1)}
              className="flex-1 rounded-md px-1 py-2 aria-pressed:bg-white aria-pressed:text-emerald-800 aria-pressed:shadow-sm">
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm font-semibold text-gray-800">
          <label>Familia
            <select className="mt-1 block w-full truncate rounded-lg border border-gray-300 bg-white p-2" value={family}
              onChange={event => setFamily(event.target.value)}>
              <option value="">Todas las familias</option>
              {available.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label>Ecorregión
            <select className="mt-1 block w-full truncate rounded-lg border border-gray-300 bg-white p-2" value={current.entry.id}
              onChange={event => select(event.target.value)}>
              {matches.map(({ entry }) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
            </select>
          </label>
        </div>
        <p className="my-3 text-sm text-gray-600" aria-live="polite">
          {matches.length} {matches.length === 1 ? "ficha" : "fichas"} · {category === all ? "Todos los grupos" : category}
          {family && ` · ${family}`}
          {compare ? ". Esquemas de vegetación sin escala." : ". Tocá una zona o su nombre para ver la ficha."}
          {!compare && matches.length < regions.length && " Las zonas grises quedan fuera del filtro."}
        </p>
        {compare ? (
          <div className="grid grid-cols-2 gap-2 md:max-h-[620px] md:overflow-y-auto">
            {matches.map(({ entry }) => (
              <button key={entry.id} type="button" onClick={() => select(entry.id)}
                aria-pressed={current.entry.id === entry.id}
                className="flex flex-col rounded-lg border border-gray-200 bg-white p-2 text-left hover:border-emerald-700 aria-pressed:border-emerald-700 aria-pressed:bg-emerald-50">
                <span className="mb-2 block text-sm font-bold text-gray-900">{entry.title}</span>
                <VegetationProfile id={entry.id} />
              </button>
            ))}
          </div>
        ) : (
        <svg viewBox="0 0 468 548" className="block w-full rounded-xl border border-gray-200 bg-[#f0f6f5]" role="group" aria-label="Ecorregiones de Argentina">
          <rect x="331" y="306" width="112" height="130" rx="10" fill="#e2eeef" stroke="#b6caca" />
          <text x="387" y="324" fontSize="11" textAnchor="middle" fill="#436466">Península</text>
          {regions.map(region => {
            const { entry, path, label: [color] } = region;
            return path && (
              <path key={entry.id} d={path} fillRule="evenodd"
                className="cursor-pointer hover:brightness-90"
                fill={matches.includes(region) ? color : "#d0dcdb"}
                stroke="white" strokeWidth=".65" strokeLinejoin="round"
                onClick={() => select(entry.id)}>
                <title>{entry.title}</title>
              </path>
            );
          })}
          {current.path && <path d={current.path} fill="none" stroke="#153c39" strokeWidth="2" strokeLinejoin="round" pointerEvents="none" />}
          {regions.map(region => {
            const { entry, label: [color, x, y, tx, ty, text] } = region;
            const left = tx < 150;
            const active = current === region;
            const parts = text.split("|");
            const width = Math.max(...parts.map(line => line.length)) * 8.2 + 18;
            const height = parts.length * 15 + 14;
            const polar = entry.id === "antartida";
            return (
              <g key={entry.id} role="button" tabIndex={0} aria-label={entry.title} aria-pressed={active}
                className="group cursor-pointer outline-none"
                onClick={() => select(entry.id)}
                onKeyDown={event => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    select(entry.id);
                  }
                }}>
                {!polar && <line x1={x} y1={y} x2={tx} y2={ty} stroke={active ? "#123f39" : "#516d6b"} strokeWidth={active ? 1.8 : 1} pointerEvents="none" />}
                {!polar && <circle cx={x} cy={y} r={active || !region.path ? 5 : 3.4} fill={matches.includes(region) ? color : "#cad5d5"} stroke="#fff" strokeWidth="1.5" />}
                <rect x={left ? tx-width : tx} y={ty-height/2} width={width} height={height} rx="6"
                  fill={active ? "#124a40" : "#f0f6f5"} className="group-hover:stroke-emerald-700 group-focus-visible:stroke-blue-600" strokeWidth="2" />
                <text fontSize="14" fontWeight={active ? 750 : 600} fill={active ? "#fff" : matches.includes(region) ? "#183f3c" : "#657775"} textAnchor="middle">
                  {parts.map((line, i) => <tspan key={line} x={tx + (left ? -width/2 : width/2)} y={ty+4+(i-(parts.length-1)/2)*15}>{line}</tspan>)}
                </text>
              </g>
            );
          })}
        </svg>
        )}
        <details className="mt-3 text-xs leading-relaxed text-gray-600">
          <summary className="cursor-pointer font-semibold">Grupos de estudio y fuentes</summary>
          <p className="mt-2">La diapositiva 10 reúne Chaco, Espinal, Monte y Pampa en la Región chaqueña. Los otros tres grupos organizan las fichas para repasar. Por ejemplo, el filtro Patagonia incluye también Malvinas y Antártida.</p>
          <p className="mt-1">Perfiles esquemáticos de la vegetación característica según las diapositivas 3 a 6 y las de cada ambiente. No representan la cobertura actual del suelo.</p>
          <p className="mt-2">Mapa de estudio simplificado de <a className="underline" href="https://www.arcgis.com/home/item.html?id=eb24b243af3c47ab950c558f1e45d91c">Brown y Pacheco (2006)</a>. Se unifican los dos sectores del Monte. La Prepuna se indica con un punto orientativo en el NOA.</p>
          <p className="mt-1">Costas de Malvinas y detalle de la península antártica a otra escala de <a className="underline" href="https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/">Natural Earth</a>. El filtro usa ejemplos de las fichas, incluidos cultivos. No representa la distribución completa de las familias.</p>
        </details>
      </div>
      <div ref={card} className="min-w-0 scroll-mt-4">
        <button type="button" className="mb-2 text-sm font-semibold text-emerald-800 md:hidden"
          onClick={() => card.current?.previousElementSibling?.scrollIntoView()}>
          ↑ Volver {compare ? "a la comparación" : "al mapa"}
        </button>
        <RegionCard key={current.entry.id} entry={current.entry} family={family} />
      </div>
    </div>
  );
}
