import Link from "next/link";

export const dynamic = "force-dynamic";

const items = [
  {
    title: "Blitz Sim — ПОЛНАЯ офлайн-игра (ангар + все танки)",
    size: "≈8 МБ",
    file: "BlitzSim-FULL-GAME.html",
    href: "/api/download/full",
    inline: "/api/download/full?inline=1",
    text: "Один файл: ангар со всеми танками, характеристики, 7 карт, бои с ботами и история. Откройте двойным кликом — интернет и сервер не нужны.",
  },
  {
    title: "Blitz Sim — тренировка с ботами",
    size: "1,1 МБ",
    file: "BlitzSim-training.html",
    href: "/api/download/training",
    inline: "/api/download/training?inline=1",
    text: "Один файл: 4 машины, 7 карт и боевой прицел. Откройте двойным кликом — интернет и сервер не нужны.",
  },
  {
    title: "Blitz Sim — полная версия (архив)",
    size: "16,6 МБ",
    file: "BlitzSim-local.zip",
    href: "/api/download/local",
    inline: null,
    text: "Исходники, ангар, магазин, бои и Docker-конфигурация. Разверните локально по LOCAL_GAME.md из архива.",
  },
];

export default function DownloadPage() {
  return (
    <main className="min-h-dvh bg-[#12161b] px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-3xl">
        <div className="font-mono text-[11px] tracking-[0.2em] text-amber-300">BLITZ SIM / ФАЙЛЫ</div>
        <h1 className="mt-2 text-3xl font-bold">Скачать игру</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Если кнопка внутри Arena ничего не делает, откройте файл по прямой ссылке в обычной вкладке браузера — предпросмотр Arena
          блокирует автоматические загрузки.
        </p>

        <div className="mt-6 space-y-4">
          {items.map((item) => (
            <section key={item.file} className="rounded-xl border border-white/15 bg-black/20 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-bold">{item.title}</h2>
                <span className="font-mono text-[11px] text-slate-500">{item.file} · {item.size}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.text}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                <a href={item.href} download={item.file} className="rounded bg-[#edb363] px-4 py-2 text-[#1d1914]">Скачать</a>
                {item.inline && <a href={item.inline} target="_blank" rel="noreferrer" className="rounded border border-white/20 px-4 py-2 text-slate-200">Открыть в новой вкладке</a>}
                <a href={item.href} target="_blank" rel="noreferrer" className="rounded border border-white/20 px-4 py-2 text-slate-200">Прямая ссылка</a>
              </div>
            </section>
          ))}
        </div>

        <section className="mt-6 rounded-xl border border-sky-400/25 bg-sky-400/[0.06] p-5 text-xs leading-relaxed text-slate-300">
          <h2 className="text-sm font-bold text-sky-100">Если скачивание всё равно недоступно</h2>
          <p className="mt-1">
            Скачайте ZIP проекта Arena и распакуйте его: игра уже лежит внутри в папке <b>FULL-GAME-BlitzSim/</b>
            (<b>BlitzSim-FULL-GAME.html</b> — полная версия, <b>BlitzSim-training.html</b> — лёгкая). Та же полная версия
            есть в <b>public/downloads/</b>. Полный архив содержит все исходники,
            включая <b>src/</b>, <b>public/</b>, <b>portable/</b> и <b>tests/</b>.
          </p>
          <p className="mt-2">Пересобрать файлы после правок: <code className="rounded bg-black/30 px-1">node portable/package-game.mjs</code></p>
        </section>

        <Link href="/" className="mt-8 inline-block text-xs font-bold text-amber-300">← Вернуться в игру</Link>
      </div>
    </main>
  );
}
