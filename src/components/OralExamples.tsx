import { MyPlant } from "./StudyPlants";
import type { StudyExample } from "@/data/studyLibrary";

export default function OralExamples({ item }: { item: StudyExample }) {
  if (!item.oral?.length) return null;
  return (
    <span className="font-normal not-italic text-gray-700">
      {" (ej. "}
      {item.oral.map(({ species, common, source }, index) => (
        <span key={species}>
          {index > 0 && ", "}
          <a href={source} target="_blank" rel="noopener noreferrer"
            title="Fuente del ejemplo para el oral"
            className="font-medium italic text-emerald-800 underline decoration-dotted underline-offset-4">
            {species}
          </a>
          {common && " · " + common}
          <MyPlant name={species} />
        </span>
      ))}
      {")"}
    </span>
  );
}
