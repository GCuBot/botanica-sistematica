"use client";

import { MyPlant } from "./StudyPlants";

import OralExamples from "./OralExamples";

import { createContext, useContext, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { ArrowRight, X } from "lucide-react";
import { regionsFor } from "@/data/studyLinks";

export type Destination = {
  section: "first" | "second" | "region";
  title: string;
  connection: string;
};

const OpenCard = createContext<(target: Destination) => void>(() => {});
const LinkedCard = dynamic(() => import("./LinkedCard"), {
  loading: () => <p className="p-5 text-gray-700">Cargando ficha…</p>,
});

export function StudyLinks({ children }: { children: ReactNode }) {
  const [history, setHistory] = useState<Destination[]>([]);
  const current = history.at(-1);
  const back = () => setHistory(prev => prev.slice(0, -1));

  return (
    <OpenCard.Provider value={target => setHistory(prev => [...prev, target])}>
      {children}
      {current && (
        <dialog
          ref={node => { if (node && !node.open) node.showModal(); }}
          onCancel={event => { event.preventDefault(); back(); }}
          aria-label={current.title}
          className="fixed inset-0 m-auto w-[96vw] max-w-4xl rounded-xl bg-white shadow-xl backdrop:bg-black/50"
        >
          <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3 text-sm text-gray-900">
            <button type="button" className="font-semibold text-emerald-800" onClick={back}>← Volver</button>
            <div className="min-w-0 flex-1">
              <strong>{current.title}</strong>
              <p className="truncate text-xs text-gray-600">{current.connection}</p>
            </div>
            <button type="button" aria-label="Cerrar fichas" className="p-2" onClick={() => setHistory([])}><X size={20} /></button>
          </div>
          <div key={history.length} className="max-h-[75dvh] overflow-y-auto overscroll-contain">
            <LinkedCard target={current} />
          </div>
        </dialog>
      )}
    </OpenCard.Provider>
  );
}

const linkStyle = "inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1.5 text-xs font-semibold text-emerald-800 hover:underline";

export function FamilyLinks({ family, name }: { family: string; name: string }) {
  const open = useContext(OpenCard);
  const first = ["Asteraceae", "Bignoniaceae", "Rosaceae", "Poaceae"].includes(family);
  return (
    <span className="inline-flex flex-wrap gap-1">
      <button type="button" className={linkStyle}
        onClick={() => open({ section: first ? "first" : "second", title: family, connection: name })}>
        {family} <ArrowRight size={14} />
      </button>
      {family === "Poaceae" && (
        <button type="button" className={linkStyle}
          onClick={() => open({ section: "second", title: "Poaceae II", connection: name })}>
          Poaceae II <ArrowRight size={14} />
        </button>
      )}
    </span>
  );
}

export function RegionalExamples({ title }: { title: string }) {
  const open = useContext(OpenCard);
  const regions = regionsFor(title);
  if (!regions.length) return null;
  return (
    <section className="mt-5 border-t border-gray-200 pt-4">
      <h4 className="font-bold text-gray-900">Ejemplos por ecorregión</h4>
      <p className="mt-1 text-sm text-gray-600">Elegí una ecorregión para ver su ambiente y las demás especies.</p>
      <div className="mt-3 grid gap-3 text-sm text-gray-700">
        {regions.map(region => (
          <div key={region.id} className="border-l-2 border-emerald-300 pl-3">
            <button type="button" className={linkStyle}
              onClick={() => open({ section: "region", title: region.title, connection: title })}>
              {region.title} <ArrowRight size={14} />
            </button>
            <ul>
              {region.examples.map(item => (
                <li className="mt-1" key={item.name}>
                  <i className="font-medium text-gray-900">{item.name}</i><OralExamples item={item} /><MyPlant name={item.name} /> · {item.note}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
