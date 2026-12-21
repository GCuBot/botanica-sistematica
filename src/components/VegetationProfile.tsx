// Perfiles de fisonomía vegetal según Ecorregiones2025 completa, láminas 3–6
// y las fichas de cada ambiente. Las alturas son relativas dentro del perfil.
type Plant = "tree" | "pine" | "palm" | "bush" | "grass" | "reed" | "cactus" | "cushion";
type Scene = {
  title: string;
  ground: "dry" | "green" | "water" | "rock" | "ice";
  layers: Partial<Record<Plant, number[]>>;
};

const meadow = [4, 13, 20, 27, 33, 42, 49, 56, 62, 71, 78, 85, 93, 101, 108, 116, 123, 130, 138, 146, 154, 160];
const scenes: Record<string, Scene> = {
  "chaco-humedo": { title: "Bosque, sabana y humedales", ground: "water",
    layers: { tree: [12, 31, 51], palm: [86, 102], grass: [5, 21, 40, 50, 59, 70, 76, 90, 98], reed: [115, 148, 156] } },
  "chaco-seco": { title: "Bosque seco con dos estratos arbóreos", ground: "dry",
    layers: { tree: [9, 28, 52, 77, 107, 125, 149], bush: [4, 32, 42, 89, 119, 153], cactus: [66, 135] } },
  espinal: { title: "Bosque abierto y sabana", ground: "green",
    layers: { tree: [20, 78, 136], bush: [42, 114], grass: meadow } },
  monte: { title: "Estepa arbustiva de jarillas", ground: "dry",
    layers: { bush: [9, 33, 66, 88, 123, 148], grass: [47, 105] } },
  pampa: { title: "Pradera de gramíneas y juncales", ground: "green",
    layers: { grass: meadow, reed: [119, 125, 132] } },
  yungas: { title: "Selva y bosque de montaña", ground: "green",
    layers: { tree: [6, 24, 41, 54, 72, 93, 108, 129, 149], pine: [115, 142], bush: [12, 38, 47, 68, 94, 117, 150] } },
  "selva-paranaense": { title: "Selva de dosel cerrado y varios estratos", ground: "green",
    layers: { tree: [3, 13, 23, 37, 51, 66, 82, 98, 111, 125, 138, 153], palm: [33, 78, 131], bush: [5, 23, 44, 59, 69, 89, 107, 126, 144, 155], grass: meadow } },
  "delta-islas-parana": { title: "Selva ribereña y pajonales", ground: "water",
    layers: { tree: [5, 20, 33, 46, 58, 75], bush: [12, 31, 48, 67], reed: [80, 86, 91, 100, 106, 110, 148, 153] } },
  "esteros-ibera": { title: "Plantas flotantes y vegetación palustre", ground: "water",
    layers: { reed: [3, 9, 14, 21, 25, 115, 120, 128, 132, 152, 159] } },
  "campos-malezales": { title: "Pastizal alto de gramíneas tropicales", ground: "green",
    layers: { grass: meadow } },
  "bosques-patagonicos": { title: "Bosque templado frío con coníferas", ground: "green",
    layers: { tree: [10, 31, 58, 88, 100, 132, 154], pine: [20, 45, 71, 78, 114, 141], bush: [34, 62, 88, 127] } },
  puna: { title: "Estepa de tolas y pastos de altura", ground: "dry",
    layers: { bush: [24, 77, 111, 148], grass: [7, 42, 51, 88, 129] } },
  prepuna: { title: "Cardonal y matorral sobre roca", ground: "dry",
    layers: { cactus: [14, 39, 83, 124, 150], bush: [26, 54, 99, 134], grass: [66, 110] } },
  "altos-andes": { title: "Cojines y rosetas entre rocas", ground: "rock",
    layers: { cushion: [23, 73, 131], grass: [52, 115] } },
  "estepa-patagonica": { title: "Estepa de coirones y arbustos bajos", ground: "dry",
    layers: { cushion: [19, 93, 138], grass: [4, 34, 46, 72, 112, 122, 154] } },
  "islas-malvinas": { title: "Pastizales de tussock y turberas", ground: "green",
    layers: { cushion: [15, 29, 70, 89, 108, 125, 153], grass: [3, 9, 42, 51, 61, 100, 108, 136, 143] } },
  antartida: { title: "Musgos, líquenes y pastos muy dispersos", ground: "ice",
    layers: { cushion: [31, 39, 129], grass: [89] } },
};

const silhouettes = {
  tree: <><path d="M-1.6 0L-1 -24H1L1.6 0M0 -10L-7 -22L0 -14L8 -22Z" fill="#695e42" />
    <path d="M-10 -16C-20 -17 -17 -30 -10 -30C-8 -41 8 -40 10 -31C22 -27 15 -13 6 -16Q0 -12 -10 -16" /></>,
  pine: <path d="M-1 0V-6H-12L-5 -17H-10L-3 -29H-6L0 -45L7 -28H4L11 -16H6L13 -6H1V0Z" />,
  palm: <path d="M-1 0L0 -27Q-8 -27 -12 -19Q-12 -27 -5 -29L-14 -28Q-11 -33 -3 -31L-7 -36Q0 -35 1 -31Q8 -36 12 -32L5 -30Q13 -30 14 -23Q9 -27 2 -27L2 0Z" />,
  bush: <path d="M-8 0Q-16 -9 -7 -9Q-6 -16 1 -12Q9 -14 8 -7Q15 -5 8 0Z" />,
  grass: <path d="M-3 0Q-4 -7 -8 -10Q-3 -8 -2 -4L-4 -14L0 -5L2 -16L2 -5Q5 -11 8 -10L3 0Z" />,
  reed: <path d="M-2 0L-7 -17L-2 -8L-3 -24L0 -8L3 -26L2 -7L7 -18L3 0Z" />,
  cactus: <path d="M0 -1V-33M0 -10Q-8 -10 -8 -15V-22M0 -16Q7 -16 7 -20V-26" stroke="currentColor" strokeWidth="4" strokeLinecap="round" fill="none" />,
  cushion: <path d="M-10 0Q-9 -6 -4 -5Q0 -9 5 -5Q10 -5 11 0Z" />,
};

export default function VegetationProfile({ id }: { id: string }) {
  const { title, ground, layers } = scenes[id];
  const cold = ground === "ice" || ground === "rock";
  const pond = id === "esteros-ibera";
  const soil = { dry: "#d9b47e", green: "#91a965", water: "#71b9c2", rock: "#a9a29b", ice: "#bed7e2" }[ground];
  return (
    <span className="block w-full">
      <svg viewBox="0 0 160 62" aria-hidden="true" className="block w-full rounded-md">
        <rect width="160" height="62" fill={cold ? "#e2eff5" : ground === "dry" ? "#fcf0d7" : "#e4f2ec"} />
        {cold && <path fill="#b6c8d0" d="M0 45L33 17L48 28L83 4L121 35L146 20L160 36V53H0Z" />}
        {cold && <path fill="white" d="M60 20L83 4L104 21L87 15L81 20L76 15Z" />}
        <path d="M0 51H160V62H0Z" fill={soil} />
        {ground === "water" && <>
          {!pond && <path fill="#8da664" d="M0 49H89L118 57H0Z" />}
          <path stroke="white" d="M119 55h18m-9 4h14m-113 -2h27" />
          {pond && <path stroke="#43825f" strokeWidth="3" strokeLinecap="round" d="M36 52h13m9 3h11m8 -4h12m-5 6h9" />}
        </>}
        {cold && <path fill="#788690" d="M0 54L10 42L23 54M51 54L57 47L69 54M94 53L109 42L125 53M141 54L154 46L160 54" />}
        {(Object.keys(layers) as Plant[]).map(plant => layers[plant]?.map((x, i) => {
          const tallGrass = id === "campos-malezales" || id === "islas-malvinas";
          const height = cold ? 0.46 : plant === "grass" && tallGrass ? 1.8 : id === "espinal" && plant === "tree" ? 0.7 : 1;
          const color = plant === "grass" ? ["#768736", "#a79742", "#486d39"] :
            ground === "dry" ? ["#667544", "#898449", "#495f3b"] : ["#376d47", "#55905a", "#1a5747"];
          return <g key={plant+x} color={color[i % 3]} fill="currentColor"
            transform={`translate(${x} ${51 + i%3}) scale(1 ${height * (0.72 + (x%7) * 0.075)})`}>
            {silhouettes[plant]}
          </g>;
        }))}
      </svg>
      <span className="mt-1 block text-sm font-semibold leading-snug text-gray-800">{title}</span>
    </span>
  );
}
