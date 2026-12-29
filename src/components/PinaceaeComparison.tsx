import { MyPlant } from "./StudyPlants";
import Image from "next/image";
import { useState } from "react";

const genera = [
  { name: "Pinus", label: "2, 3 o 5 por fascículo", detail: "Tres acículas comparten una vaina", note: "Buscá la vaina que envuelve la base del fascículo joven. En este ejemplo salen tres acículas de un mismo brote corto." },
  { name: "Cedrus", label: "Muchas en roseta", detail: "Una roseta sobre un brote corto", note: "En las ramas más viejas buscá un brote corto y leñoso con numerosas acículas que se abren en todas direcciones." },
  { name: "Abies", label: "Una por punto de inserción", detail: "Cada acícula tiene su propia base", note: "Las acículas suelen ser planas y se insertan directamente en la ramita, sin braquiblastos. Al caer dejan una cicatriz circular lisa." },
] as const;

type Genus = typeof genera[number]["name"];

const photos = {
  Pinus: {
    species: "Pinus taeda",
    alt: "Vástago de Pinus taeda con fascículos de tres acículas unidos al tallo rojizo. En el centro se ve la vaina del brote corto.",
    file: "Pinus_taeda_loblolly_pine_3-needle_bundles_close.jpg",
    author: "Dcrjsr",
    origin: "48% 54%",
  },
  Cedrus: {
    species: "Cedrus libani",
    alt: "Numerosas acículas dispuestas en rosetas alrededor de los brotes cortos del cedro.",
    file: "Cedrus_libani_needles_1_by_Line1.jpg",
    author: "Liné1",
    origin: "28% 30%",
  },
  Abies: {
    species: "Abies alba",
    alt: "Acículas individuales del abeto con sus bases separadas a lo largo de la ramita.",
    file: "Abies_alba_Zweig_Detailaufnahme.jpg",
    author: "Simon A. Eugster",
    origin: "43% 73%",
  },
};

function Shoot({ genus }: { genus: Genus }) {
  if (genus === "Pinus") {
    return (
      <>
        {[-16, 1, 18].map(angle => (
          <path key={angle} transform={`rotate(${angle})`} d="M-1 0 Q-8 -55 0 -93 Q-4 -52 1 0Z" fill={angle === 1 ? "#678237" : "#285938"} />
        ))}
        <path d="M-3 1 L-4 -15 L-1 -13 L3 -16 L3 1Z" fill="#b07c47" stroke="#744b24" strokeWidth=".8" />
        <path d="M-3 -8 L2 -11 M-3 -4 L2 -7" stroke="#f6cf92" />
      </>
    );
  }
  return (
    <>
      <path d="M-5 2 L-7 -16 L6 -16 L5 2Z" fill="#77523b" />
      <path d="M-5 -3 L5 -6 M-6 -8 L5 -11" stroke="#c19b71" strokeWidth="2" />
      {Array.from({ length: 22 }, (_, i) => (
        <path key={i} transform={`translate(0 -14) rotate(${(i * 9 % 22) * 8 - 84}) scale(1 ${1 - i * 0.016})`}
          d="M-1.1 0 Q-2 -24 0 -49 Q1 -24 1.1 0Z" fill={["#204f44", "#498472", "#749950"][i % 3]} />
      ))}
    </>
  );
}

function Twig({ genus, zoom }: { genus: Genus; zoom: boolean }) {
  const fir = genus === "Abies";
  const spacing = genus === "Pinus" ? 72 : 90;
  return (
    <svg viewBox={zoom ? "82 73 96 60" : "0 0 260 162.5"} className="w-full rounded-lg bg-[#f4f6ec]" aria-hidden="true">
      <g transform="rotate(-7 130 110)">
        <path d="M-10 117 L-10 103 Q126 107 270 106 L270 114Z" fill="#795137" />
        <path d="M-10 106 Q140 110 266 108" stroke="#b58a5c" strokeWidth="2" fill="none" />
        {fir ? Array.from({ length: 21 }, (_, i) => (
          <g key={i} transform={`translate(${10 + i * 12} ${i % 2 ? 114 : 106}) scale(1 ${i % 2 ? -.55 : 1}) rotate(23)`}>
            <path d="M-3 0 C1 -6 -8 -50 -4 -64 Q0 -68 4 -64 C7 -42 0 -6 3 0 Q0 3 -3 0" fill={i % 2 ? "#538562" : "#255c42"} />
            <path d="M0 -4 L0 -63" stroke="#90b97d" strokeWidth="1" />
          </g>
        )) : [-1, 0, 1].map(i => (
          <g key={i} transform={`translate(${130 + i * spacing} 106) rotate(${i * 6})`}>
            <Shoot genus={genus} />
          </g>
        ))}
        <circle cx="130" cy="100" r={zoom ? 13 : 17} stroke="#c26a0a" strokeWidth={zoom ? 1 : 2.5} fill="none" />
      </g>
    </svg>
  );
}

function Selector({ labels, value, onChange }: {
  labels: [string, string];
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex gap-1 rounded-full border border-gray-200 p-1">
      {labels.map((label, i) => (
        <button key={label} type="button" aria-pressed={value === (i === 1)} onClick={() => onChange(i === 1)}
          className={value === (i === 1)
            ? "rounded-full bg-emerald-800 px-3 py-2 text-sm font-semibold text-white"
            : "rounded-full px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-emerald-50"}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default function PinaceaeComparison() {
  const [zoom, setZoom] = useState(false);
  const [real, setReal] = useState(false);
  return (
    <section className="mt-6 border-y border-gray-200 py-5">
      <h4 className="text-xl font-bold text-gray-900">Cómo distinguir los tres géneros</h4>
      <p className="mt-1 text-sm text-gray-700">
        {real
          ? "Buscá la vaina en el centro del vástago de Pinus, las rosetas en Cedrus y las bases individuales en Abies."
          : "Seguí las acículas hasta el círculo naranja y contá cuántas nacen juntas."}
      </p>
      <div className="my-4 flex flex-wrap justify-between gap-2">
        <Selector labels={["Esquemas", "Fotos reales"]} value={real} onChange={setReal} />
        <Selector labels={["Vista general", "Ampliar la base"]} value={zoom} onChange={setZoom} />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        {genera.map(({ name, label, detail, note }) => {
          const photo = photos[name];
          return (
            <figure key={name}>
              <h5 className="mb-2 text-lg font-bold italic text-gray-900">{real ? photo.species : name}</h5>
              <button type="button" onClick={() => setReal(!real)}
                aria-label={(real ? "Ver esquemas" : "Ver fotos reales") + " de los tres géneros"}
                className="relative block aspect-[8/5] w-full cursor-pointer overflow-hidden rounded-lg bg-white">
                {real ? (
                  <Image
                    src={"/study/second-exam/" + photo.species.toLowerCase().replace(" ", "-") + ".webp"}
                    alt={photo.alt}
                    fill
                    unoptimized
                    className="object-cover"
                    style={{ transformOrigin: photo.origin, transform: zoom ? "scale(3)" : undefined }}
                  />
                ) : <Twig genus={name} zoom={zoom} />}
              </button>
              <figcaption className="mt-2 text-sm text-gray-700">
                <strong className="mb-1 block text-emerald-800">{zoom ? detail : label}</strong>
                {note}
                {real && <MyPlant name={photo.species} />}
                {real && (
                  <span className="mt-2 block text-xs text-gray-500">
                    <a className="underline" href={"https://commons.wikimedia.org/wiki/File:" + photo.file}
                      target="_blank" rel="noopener noreferrer">{photo.author}</a>
                    {" · "}
                    <a className="underline" href={name === "Pinus" ? "https://creativecommons.org/licenses/by/3.0/deed.es" : "https://creativecommons.org/licenses/by-sa/3.0/deed.es"}
                      target="_blank" rel="noopener noreferrer">{name === "Pinus" ? "CC BY 3.0" : "CC BY-SA 3.0"}</a>
                  </span>
                )}
              </figcaption>
            </figure>
          );
        })}
      </div>
      <p className="mt-4 border-l-4 border-amber-400 pl-3 text-sm text-gray-700">
        <strong>¿Ves acículas solitarias?</strong> En <i>Cedrus</i> también aparecen en brotes largos jóvenes. Revisá una rama más vieja en busca de rosetas antes de elegir <i>Abies</i>.
      </p>
      <p className="mt-3 text-xs text-gray-500">
        {real ? "Fotos de Wikimedia Commons adaptadas a WebP con encuadre variable." : "Esquemas sin escala."}
        {" "}Tocá cualquier imagen para cambiar las tres vistas.
      </p>
    </section>
  );
}
