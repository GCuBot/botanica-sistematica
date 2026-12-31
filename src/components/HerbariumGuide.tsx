"use client";

import { useEffect, useRef, useState } from "react";
import { speciesKeyRoutes } from "@/lib/keyRoutes";
import type { Especie, PhotoRecord, PlantFormData } from "@/types";
import Quiz from "./Quiz";
import SpeciesForm from "./SpeciesForm";
import RecordsList from "./RecordsList";
import CommunityProfiles from "./CommunityProfiles";

const family = "ed2_family_bignoniaceae";
const exampleId = "ed2_clytostoma_callistegioides";
const fullRoute = speciesKeyRoutes.find(item => item.especie.id === exampleId);
const start = fullRoute?.steps.findIndex(item => item.nodeId === family) ?? -1;
const route = fullRoute && start >= 0 ? {
  steps: fullRoute.steps.slice(start),
  hints: [
    "El zarcillo es el órgano que la planta usa para sujetarse. Si termina en una sola punta, es simple. Si se divide en tres ganchos, es trigarfio.",
  ],
  resultNote: <>En la ficha del primer parcial, la dama del monte figura como <i>Bignonia callistegioides</i>. En la clave aparece como <i>Clytostoma callistegioides</i>. Ambos nombres se refieren a la misma especie.</>,
} : null;
const sol = { user_id: "tutorial-sol", display_name: "Sol Paz", is_visible: true, created_at: "", updated_at: "" };

const instructions = {
  start: "Abrí Identificador en el menú. En el celular se llama Identificar.",
  identifier: "Familia Bignoniaceae · En un bosque de la ribera encontrás una trepadora de flores grandes de color lila. Cada hoja tiene dos folíolos y un zarcillo que termina en una sola punta. ¿Qué especie es?",
  form: "Revisá el nombre, tu apellido y la fecha. En Lugar escribí, por ejemplo, «Punta Lara, bosque de la ribera». Podés elegir una foto local. Tocá Guardar registro.",
  saved: "¡Registro guardado! Abrí Mis plantas en el menú. En el celular se llama Plantas.",
  records: "Esta es tu ficha de prueba. Podés abrirla, editarla con el lápiz o seleccionarla para generar etiquetas. Para avanzar, tocá el tacho y confirmá la eliminación.",
  edit: "Modificá algún dato y guardá los cambios para volver a Mis plantas.",
  deleted: "¡Eliminaste la ficha de prueba! Ya sabés cargar y borrar una planta. Abrí Comunidad en el menú para practicar con un perfil ficticio.",
  community: "Tocá Buscar perfiles, buscá a Sol Paz y elegí Agregar. Así vas a encontrar su herbario en Mis amigos.",
  done: "¡Listo! Encontrá a Sol en Mis amigos y abrí su ficha. Al finalizar vas a volver a tu pantalla anterior.",
};
export type GuideStep = keyof typeof instructions;

export function guideTarget(step: GuideStep | null) {
  if (step === "start") return "identifier";
  if (step === "saved") return "records";
  if (step === "deleted") return "community";
}

interface Props {
  step: GuideStep;
  advance: (step: GuideStep | null) => void;
  userName: string;
}

export default function HerbariumGuide({ step, advance, userName }: Props) {
  const [species, setSpecies] = useState<Especie>();
  const [plant, setPlant] = useState<PhotoRecord>();
  const panel = useRef<HTMLElement>(null);
  const photo = plant?.photo_url;
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo);
  }, [photo]);
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest" });
    if (panel.current && panel.current.getBoundingClientRect().top < 0) {
      panel.current.scrollIntoView({ block: "start" });
    }
  }, [step]);

  function save(data: PlantFormData) {
    if (!species) return;
    setPlant({
      id: "tutorial-plant", user_id: "tutorial", plant_number: 1,
      especie_id: species.id, nombre_vulgar: data.nombreVulgar, nombre_usuario: data.nombreUsuario,
      fecha: data.fecha, lugar: data.lugar, observaciones: data.observaciones,
      is_confirmed: plant?.is_confirmed ?? false, created_at: plant?.created_at ?? new Date().toISOString(),
      photo_url: data.foto ? URL.createObjectURL(data.foto) : data.removeExistingPhoto ? null : photo ?? null,
    });
    advance(step === "edit" ? "records" : "saved");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <section ref={panel} aria-label="Tutorial del herbario" className="scroll-mt-20 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">Herbario de práctica</h2>
          <button type="button" className="shrink-0 rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white"
            onClick={() => advance(null)}>{step === "done" || step === "deleted" ? "Finalizar tutorial" : "Salir del tutorial"}</button>
        </div>
        <p role="status" className="mt-2 text-sm font-medium">{route ? instructions[step] : "La ruta de ejemplo no está disponible."}</p>
        <p className="mt-2 text-xs">Solo ves datos de prueba. La ficha y la foto se descartan al salir o recargar. No ocupan cupo.</p>
      </section>
      {step === "identifier" && route && (
        <div className="mx-auto max-w-2xl">
          <Quiz rootNodeId={family} guide={route} onComplete={item => { setSpecies(item); advance("form"); }} />
        </div>
      )}
      {(step === "form" || step === "edit") && species && (
        <div className="flex justify-center">
          <SpeciesForm especie={species} defaultUserName={userName} record={plant} onSubmit={save}
            onCancel={step === "edit" ? () => advance("records") : undefined} />
        </div>
      )}
      {step === "records" && plant && (
        <RecordsList tutorial records={[plant]} totalRecords={1} isLoading={false} hasAllRecords
          onLoadAll={async () => [plant]} onLoadMore={async () => []}
          onConfirm={async (_, confirmed) => setPlant({ ...plant, is_confirmed: confirmed })}
          onEdit={() => advance("edit")}
          onDelete={async () => { setPlant(undefined); advance("deleted"); }} />
      )}
      {(step === "community" || step === "done") && route && (
        <CommunityProfiles profiles={[sol]} currentUserId="tutorial" ownRecords={[]} isLoading={false}
          records={[{ id: "sol-plant", user_id: sol.user_id, especie_id: exampleId,
            nombre_usuario: sol.display_name, plant_number: 1, lugar: "Delta del Paraná", fecha: "2026-10-15",
            photo_url: null, is_confirmed: true, created_at: "2026-10-15" }]}
          friendIds={step === "done" ? [sol.user_id] : []}
          onAddFriend={async () => advance("done")} onRemoveFriend={async () => advance("community")} />
      )}
    </div>
  );
}
