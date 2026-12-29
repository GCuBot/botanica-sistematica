const button = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs min-[360px]:px-3 min-[360px]:text-[13px] font-semibold leading-5 shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 sm:min-h-9";

export default function HeaderLinks({ dark }: { dark: boolean }) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
      <a
        href="https://matecito.co/botanicasis"
        rel="noopener noreferrer"
        target="_blank"
        className={button + (dark
          ? " border-emerald-300 bg-emerald-300 text-emerald-950 hover:bg-emerald-200"
          : " border-emerald-800 bg-emerald-800 text-white hover:bg-emerald-900")}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0"
          fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 9.5 17 3l4-1" />
          <ellipse cx="11" cy="9" rx="7" ry="2.2" />
          <path d="M5 10.4c0 2-2 3.1-2 5.5 0 3.7 3.5 6.1 8 6.1s8-2.4 8-6.1c0-2.4-2-3.5-2-5.5" />
          <path d="M6.5 15.5c0 1.4.9 2.5 2.3 3" />
        </svg>
        Convidame un matecito
      </a>
      <a
        href="https://github.com/GCuBot/botanica-sistematica"
        rel="noopener noreferrer"
        target="_blank"
        aria-label="Ver proyecto en GitHub"
        className={button + (dark
          ? " border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700"
          : " border-slate-300 bg-white text-slate-800 hover:bg-slate-50")}
      >
        <svg aria-hidden="true" viewBox="0 0 98 96" className="size-4 shrink-0 fill-current">
          <path d="M48.9 0C21.9 0 0 21.9 0 48.9c0 21.6 14 39.9 33.4 46.4 2.4.4 3.3-1.1 3.3-2.4v-8.5c-13.6 3-16.5-6.6-16.5-6.6-2.2-5.7-5.4-7.2-5.4-7.2-4.4-3 .3-3 .3-3 4.9.3 7.5 5 7.5 5 4.3 7.4 11.3 5.3 14.1 4 .4-3.1 1.7-5.3 3.1-6.5-10.9-1.2-22.3-5.4-22.3-24.2 0-5.3 1.9-9.7 5-13.1-.5-1.2-2.2-6.2.5-12.9 0 0 4.1-1.3 13.4 5a46.3 46.3 0 0 1 24.4 0c9.3-6.3 13.4-5 13.4-5 2.7 6.7 1 11.7.5 12.9 3.1 3.4 5 7.8 5 13.1 0 18.8-11.5 23-22.4 24.2 1.7 1.5 3.3 4.5 3.3 9.1v13.6c0 1.3.9 2.8 3.4 2.3 19.3-6.5 33.3-24.8 33.3-46.4C97.8 21.9 75.9 0 48.9 0Z" />
        </svg>
        GitHub
      </a>
    </div>
  );
}
