import { examTaxa } from "@/data/firstExam";
import { secondExamEntries } from "@/data/secondExam";
import { ecoregionEntries } from "@/data/ecoregions";
import { familyName } from "@/data/studyLinks";
import { FamilyCard } from "./FirstExamPractice";
import { EntryDetails } from "./StudyCollection";
import type { Destination } from "./StudyLinks";

export default function LinkedCard({ target }: { target: Destination }) {
  if (target.section === "first") {
    const taxon = examTaxa.find(item => familyName(item.name) === target.title);
    if (taxon) return <FamilyCard taxon={taxon} />;
  } else {
    const region = target.section === "region";
    const entry = (region ? ecoregionEntries : secondExamEntries).find(item => item.title === target.title);
    if (entry) return (
      <EntryDetails
        entry={entry}
        diagnosticLabel={region ? "Rasgo clave" : "Carácter clave"}
        examplesLabel={region ? "Especies y actividades características" : "Géneros y especies de la clase"}
      />
    );
  }
  return <p className="p-4 text-gray-700">No se encontró la ficha de {target.title}.</p>;
}
