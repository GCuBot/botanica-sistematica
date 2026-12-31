"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, Eye, RotateCcw, Shuffle, Star, Brain } from "lucide-react";
import { drawTopics, modes, plantTopics, syllabus, type Mode, type Question } from "@/lib/oralExam";
import { useStudySpecies } from "./StudyPlants";

import { assess, insertRetry, practiceLists, restore, type History } from "@/lib/practice";

const grades = ["No la sabía", "La sabía parcialmente", "La sabía"];
const colors = ["bg-red-700", "bg-amber-300 text-gray-950", "bg-emerald-800"];
const lists = { errors: "Solo errores", doubts: "Solo dudas", saved: "Guardadas" } as const;
const button = "rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-emerald-50";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-800 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50";

function readProgress(key: string): History {
  try { return restore(localStorage.getItem(key)); }
  catch { return {}; }
}

function Answer({ question, response }: { question: Question; response: string }) {
  return (
    <div className="space-y-3 break-words">
      <div className="rounded-lg bg-gray-50 p-4">
        <h4 className="mb-1 text-sm font-semibold text-gray-700">Tu respuesta</h4>
        <p className="whitespace-pre-wrap">{response || "Sin responder"}</p>
      </div>
      <div className="rounded-lg border-l-4 border-emerald-500 bg-emerald-50 p-4 text-gray-800">
        <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-800">
          <BookOpen size={17} /> Respuesta orientativa
        </h4>
        <p className="whitespace-pre-line leading-relaxed">{question.answer}</p>
        <p className="mt-3 text-xs text-gray-600">{question.source}</p>
      </div>
    </div>
  );
}

export default function OralExam({ userId }: { userId: string }) {
  const key = "botanica:oral:v1:" + userId;
  const plants = useStudySpecies();
  const personal = useMemo(() => plantTopics(plants), [plants]);
  const [progress, setProgress] = useState(() => readProgress(key));
  const [saveFailed, setSaveFailed] = useState(false);
  const [mode, setMode] = useState<Mode>("mixed");
  const [count, setCount] = useState(3);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [results, setResults] = useState<{ score: number; response: string }[]>([]);
  const [draft, setDraft] = useState("");
  const scores = results.map(result => result.score);
  const [revealed, setRevealed] = useState(false);
  const [review, setReview] = useState(false);
  const [finished, setFinished] = useState(false);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setProgress(readProgress(key));
    };
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    window.addEventListener("storage", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", refresh);
    };
  }, [key]);
  const bank = useMemo(() => [...syllabus.first, ...syllabus.second, ...syllabus.regions, ...personal].flat(), [personal]);
  const pool = useMemo(() => practiceLists(bank, progress, now), [bank, progress, now]);
  const current = questions[scores.length];
  const missed = [...new Map(questions.slice(0, scores.length).map(q => [q.id, q])).values()]
    .filter(q => (progress[q.id]?.grade ?? 2) < 2);
  const [smart, setSmart] = useState(false);
  const size = mode === "plants" ? Math.min(count, personal.length) : count;

  function start(items: Question[], retry = false, adaptive = false) {
    setSmart(adaptive);
    setNow(Date.now());
    setQuestions(items);
    setReview(retry);
    setResults([]);
    setDraft("");
    setRevealed(false);
    setFinished(false);
  }

  function update(id: string, change: (mark: History[string]) => History[string]) {
    const next = { ...progress, [id]: change(progress[id] ?? {}) };
    setProgress(next);
    try {
      localStorage.setItem(key, JSON.stringify({ version: 2, marks: next }));
      setSaveFailed(false);
    } catch { setSaveFailed(true); }
  }

  function startSmart() {
    const due = pool.smart;
    const fresh = drawTopics("mixed", 10, personal, new Set()).filter(q => progress[q.id]?.grade === undefined);
    const items: Question[] = [];
    const used = new Set<string>();
    for (const q of [...due, ...fresh, ...bank]) {
      if (items.length === 10) break;
      if (used.has(q.prompt) || (progress[q.id]?.due ?? 0) > now) continue;
      used.add(q.prompt);
      items.push(q);
    }
    start(items, true, true);
  }

  function star(q: Question) {
    const active = Boolean(progress[q.id]?.saved);
    return (
      <button type="button" aria-pressed={active} aria-label="Guardar pregunta"
        onClick={() => update(q.id, mark => ({ ...mark, saved: !mark.saved }))}
        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold">
        <Star size={17} className={active ? "fill-amber-400 text-amber-600" : ""} />
        {active ? "Guardada" : "Guardar"}
      </button>
    );
  }

  function grade(score: number) {
    update(current.id, mark => assess(mark, score));
    if (smart) setQuestions(insertRetry(questions, scores.length, score));
    setResults([...results, { score, response: draft.trim() }]);
    setDraft("");
    setRevealed(false);
    if (scores.length + 1 === questions.length) setFinished(true);
  }

  return (
    <section className="mx-auto max-w-3xl text-gray-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold">Test escrito</h2>
        {questions.length > 0 && (
          <button type="button" className="text-sm font-semibold text-emerald-800 underline underline-offset-4"
            onClick={() => finished || !scores.length ? start([]) : setFinished(true)}>
            {finished || !scores.length ? "Volver al inicio" : "Terminar ronda"}
          </button>
        )}
      </div>
      {saveFailed && <p role="alert">El navegador no pudo guardar el avance en este dispositivo.</p>}
      {!questions.length ? (
        <>
          <p className="mb-5 text-gray-700">Escribí tu respuesta y comparala con la guía para evaluarte. En la práctica aleatoria cada tema tiene una pregunta y dos repreguntas.</p>
          <section className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
            <h3 className="flex items-center gap-2 font-bold text-emerald-800"><Brain size={20} /> Repaso inteligente</h3>
            <p className="my-3 text-sm">Hasta 10 preguntas, primero las que te costaron y después nuevas. Algunas pueden volver en la misma ronda. Si las sabés, se espacian los repasos.</p>
            <button type="button" className={primary + " w-full"} onClick={startSmart}
              disabled={!pool.smart.length && !bank.some(q => progress[q.id]?.grade === undefined)}>
              Empezar repaso inteligente
            </button>
            <div className="mt-3 flex flex-wrap gap-2">
              {(Object.keys(lists) as Array<keyof typeof lists>).map(name => (
                <button key={name} type="button" className={button + " grow bg-white disabled:opacity-50"}
                  disabled={!pool[name].length} onClick={() => start(pool[name], true)}>
                  {lists[name]} ({pool[name].length})
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-600">Tus marcas se guardan para tu cuenta en este navegador. El texto de tus respuestas se conserva solo durante la ronda.</p>
          </section>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <fieldset>
              <legend className="mb-3 font-semibold">Práctica aleatoria por temas</legend>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(modes) as Mode[]).map(value => (
                  <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-3 text-left text-sm font-semibold ${value === "mixed" ? "col-span-2" : ""} ${mode === value ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-gray-200 text-gray-700 hover:bg-emerald-50"}`}>
                    <span>{modes[value]}
                      {value === "mixed" && <span className="block text-xs font-normal">Ambos parciales y ecorregiones</span>}
                    </span>
                    {mode === value && <Check size={18} className="shrink-0" />}
                  </button>
                ))}
              </div>
            </fieldset>
            {mode === "plants" && <p className="mt-3 text-sm text-gray-600">
              {personal.length ? "Especies disponibles en tu herbario · " + personal.length : "Para practicar necesitás al menos un registro identificado a nivel de especie en Mis plantas."}
            </p>}
            <fieldset className="mt-6">
              <legend className="mb-3 font-semibold">Duración de la ronda</legend>
              <div className="flex flex-wrap gap-2">
                {[1, 3, 5].map(n => (
                  <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}
                    className={count === n ? "rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white" : button}>
                    {n === 1 ? "1 tema" : n + " temas"}
                  </button>
                ))}
              </div>
            </fieldset>
            <button type="button" className={primary + " mt-6 w-full"} disabled={!size}
              onClick={() => start(drawTopics(mode, size, personal, new Set()))}>
              <Shuffle size={18} /> Empezar{size > 0 && " · " + size * 3 + " preguntas"}
            </button>
          </div>
        </>
      ) : finished ? (
        <div className="rounded-xl border border-gray-200 bg-white p-5 sm:p-7">
          <h3 className="text-xl font-bold">Resultado de la ronda</h3>
          <p className="mt-1 text-sm text-gray-600">Revisaste {scores.length} de {questions.length} preguntas.</p>
          <div className="my-5 grid gap-2 sm:grid-cols-3">
            {grades.map((label, i) => (
              <div key={label} className="rounded-lg bg-gray-50 p-3 text-center text-sm">
                <strong className="block text-2xl">{scores.filter(s => s === i).length}</strong>{label}
              </div>
            ))}
          </div>
          <div className="mb-5 flex flex-wrap gap-2">
            {missed.length > 0 && <button type="button" className={primary} onClick={() => start(missed, true)}>
              <RotateCcw size={16} /> Repetir dudas y errores ({missed.length})
            </button>}
            <button type="button" className={button} onClick={() => start([])}>Nueva ronda</button>
          </div>
          {questions.slice(0, scores.length).map((q, i) => (
            <details key={q.id + i} className="border-t border-gray-200 py-3">
              <summary className="cursor-pointer text-sm"><strong>{grades[scores[i]]}</strong> · {q.prompt}</summary>
              <div className="mt-2 space-y-2">{star(q)}<Answer question={q} response={results[i].response} /></div>
            </details>
          ))}
        </div>
      ) : (
        <article className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex justify-between gap-2 text-sm text-gray-600">
            <span>{review ? "Repaso" : "Tema " + (Math.floor(scores.length / 3) + 1) + " de " + questions.length / 3} · {modes[current.area]}</span>
            <span>{scores.length + 1} / {questions.length}</span>
          </div>
          <progress className="my-4 h-2 w-full accent-emerald-700" aria-label="Preguntas respondidas" value={scores.length} max={questions.length} />
          <div aria-live="polite">
            <div className="flex items-center justify-between"><p className="text-sm font-semibold text-emerald-800">{review || !current.step ? "Pregunta" : "Repregunta " + current.step}</p>{star(current)}</div>
            <h3 className="mb-6 mt-2 whitespace-pre-line text-xl font-semibold leading-snug sm:text-2xl">{current.prompt}</h3>
            {revealed && <Answer question={current} response={draft.trim()} />}
          </div>
          {revealed ? (
            <div className="mt-5">
              <p className="mb-2 text-sm font-semibold">¿Cómo te fue?</p>
              <div className="flex flex-wrap gap-2">
                {grades.map((label, i) => (
                  <button key={label} type="button" className={"grow rounded-lg px-3 py-3 text-sm font-semibold hover:brightness-95 " + colors[i] + (i === 1 ? "" : " text-white")} onClick={() => grade(i)}>{label}</button>
                ))}
              </div>
            </div>
          ) : (
            <form onSubmit={event => {
              event.preventDefault();
              if (draft.trim()) setRevealed(true);
            }}>
              <label htmlFor="written-answer" className="block text-sm font-semibold">Tu respuesta</label>
              <textarea id="written-answer" rows={4} value={draft} onChange={event => setDraft(event.target.value)}
                placeholder="Escribí acá lo que responderías en el examen…"
                className="mt-2 block w-full resize-y rounded-lg border border-gray-300 p-3 text-base focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-300" />
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="submit" className={primary} disabled={!draft.trim()}>
                  <Eye size={18} /> Comparar respuesta
                </button>
                {!draft.trim() && (
                  <button type="button" className={button} onClick={() => setRevealed(true)}>No sé</button>
                )}
              </div>
            </form>
          )}
        </article>
      )}
    </section>
  );
}
