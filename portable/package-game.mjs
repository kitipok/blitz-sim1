// Builds two genuine stand-alone offline clients (no iframe, fetch, or remote assets):
//   1. BlitzSim-training.html   — small training client (4 tanks, quick download)
//   2. BlitzSim-FULL-GAME.html  — FULL offline game: hangar with ALL tanks + battles
// Run from the project root: node portable/package-game.mjs
import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';

const cwd = process.cwd();
const out = path.join(cwd, 'public/downloads');
const fullDir = path.join(cwd, 'FULL-GAME-BlitzSim');
await fs.mkdir(out, { recursive: true });
await fs.mkdir('game-build', { recursive: true });
await fs.mkdir(fullDir, { recursive: true });

// ---------- 1. bundle both clients ----------
const [training, full] = await Promise.all([
  build({
    entryPoints: ['portable/OfflinePractice.tsx'],
    bundle: true, write: false, format: 'iife', platform: 'browser',
    target: 'es2020', legalComments: 'inline', jsx: 'automatic', minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  }),
  build({
    entryPoints: ['portable/FullGameOffline.tsx'],
    bundle: true, write: false, format: 'iife', platform: 'browser',
    target: 'es2020', legalComments: 'inline', jsx: 'automatic', minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  }),
]);

// ---------- 2. shared tailwind for the battle HUD ----------
const style = await postcss([tailwind({ base: cwd, optimize: true })]).process(
  '@import "tailwindcss" source(none);\n@source "../src/components/BotBattle3D.tsx";\n@source "./OfflinePractice.tsx";\n@source "./FullGameOffline.tsx";',
  { from: path.join(cwd, 'portable/practice.css') }
);
const readoutCss = await fs.readFile('src/app/combat.css', 'utf8');

// ---------- 3. training art (4 tanks, tiny file) ----------
const art = {};
for (const id of ['t-34-85-rudy', 'tiger-2', 'kv-2', 'stb-1']) {
  art[id] =
    'data:image/webp;base64,' +
    (await sharp('public/tanks/' + id + '.png').webp({ quality: 85 }).toBuffer()).toString('base64');
}
art.hangar =
  'data:image/jpeg;base64,' +
  (await sharp('public/images/hangar-bg.jpg').resize(1280).jpeg({ quality: 76 }).toBuffer()).toString('base64');

const uiCss = `:root{--g-font:Arial,sans-serif;--g-mono:monospace}body{margin:0;background:#0e151b;color:#eceee7;font-family:system-ui,sans-serif}button,select{cursor:pointer}.practice-screen{min-height:100dvh;background-size:cover;background-position:center;display:grid;place-items:center;padding:24px}.practice-shell{width:min(860px,100%)}.practice-eyebrow{font:bold 11px monospace;letter-spacing:2.4px;color:#e9b768;display:flex;align-items:center;gap:12px}.practice-eyebrow i{width:30px;height:1px;background:currentColor}.practice-shell h1{font-size:clamp(28px,4.5vw,57px);font-weight:800;line-height:1.08;margin:18px 0 10px}.practice-shell>p,.practice-note,.practice-shell footer{font-size:13px;color:#b0bcbc}.practice-vehicles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:27px 0 14px}.practice-vehicles button{background:#1c252cce;border:1px solid #4a5356;padding:10px;text-align:left}.practice-vehicles button.selected{border-color:#e9b768;background:#34302ad9}.practice-vehicles span{display:block;font:11px monospace;color:#bcc5c6}.practice-vehicles b{font-size:14px}.practice-vehicles img{width:100%;height:100px;object-fit:contain}.practice-stats{display:flex;flex-wrap:wrap;gap:15px;margin-bottom:22px;font-size:12px;color:#9da9b1}.practice-stats b{color:#e7dfcb}.practice-form{display:flex;flex-wrap:wrap;gap:10px;align-items:end}.practice-form label{display:flex;flex-direction:column;gap:5px;font-size:11px;color:#9ca8b1}.practice-form select{background:#20272b;padding:10px;border:1px solid #495259;color:#fff}.practice-form>button{background:#eeb25e;color:#211b13;padding:11px 28px;font-weight:800}.practice-note{margin-top:16px}.practice-shell footer{border-top:1px solid #ffffff21;padding-top:12px;font-size:11px;margin-top:18px}@media(max-width:580px){.practice-vehicles{grid-template-columns:repeat(2,1fr)}.practice-vehicles img{height:65px}}`;

const trainingHtml = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blitz Sim · Автономная тренировка</title><style>${style.css}\n${uiCss}\n${readoutCss}</style></head><body><div id="root"></div><script>window.__PRACTICE_ART__=${JSON.stringify(art)};<\/script><script>${training.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}<\/script></body></html>`;

// ---------- 4. FULL art: every tank in public/tanks ----------
const tankFiles = (await fs.readdir('public/tanks')).filter((f) => f.endsWith('.png')).sort();
const fullArt = {};
for (const file of tankFiles) {
  const id = file.replace(/\.png$/, '');
  fullArt[id] =
    'data:image/webp;base64,' +
    (await sharp('public/tanks/' + file).resize({ width: 420, withoutEnlargement: true }).webp({ quality: 70 }).toBuffer()).toString('base64');
}
fullArt.__hangar =
  'data:image/jpeg;base64,' +
  (await sharp('public/images/hangar-bg.jpg').resize(1280).jpeg({ quality: 72 }).toBuffer()).toString('base64');

const fullCss = `body{margin:0;background:#0a0d12;color:#eceee7;font-family:system-ui,sans-serif}button,select,input{font-family:inherit}button,select{cursor:pointer}.full-screen{min-height:100dvh;background-size:cover;background-position:center}.full-shell{max-width:1280px;margin:0 auto;padding:22px}.full-top{display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:flex-end}.full-eyebrow{font:bold 11px monospace;letter-spacing:2.4px;color:#e9b768;display:flex;align-items:center;gap:12px}.full-eyebrow i{width:30px;height:1px;background:currentColor}.full-top h1{font-size:clamp(26px,4vw,44px);font-weight:800;margin:10px 0 6px}.full-top p{font-size:13px;color:#b0bcbc;margin:0}.full-battlebox{display:flex;gap:10px;align-items:end;flex-wrap:wrap}.full-battlebox label{display:flex;flex-direction:column;gap:5px;font-size:11px;color:#9ca8b1}.full-battlebox select{background:#20272b;padding:10px;border:1px solid #495259;color:#fff;min-width:150px}.full-go{background:#eeb25e;color:#211b13;padding:11px 26px;font-weight:800;border:0}.full-main{display:grid;grid-template-columns:1fr 340px;gap:16px;margin-top:18px}@media(max-width:900px){.full-main{grid-template-columns:1fr}}.full-filters{display:flex;flex-direction:column;gap:8px;margin-bottom:10px}.full-filters input{background:#141b21;border:1px solid #3a454d;color:#fff;padding:9px 10px}.full-filter-row{display:flex;gap:8px}.full-filter-row select{flex:1;background:#141b21;border:1px solid #3a454d;color:#fff;padding:8px}.full-count{font-size:11px;color:#8b979e}.full-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;max-height:62dvh;overflow-y:auto;padding-right:4px}.tank-card{background:#141b21ee;border:1px solid #333d44;padding:8px;text-align:left;color:#eceee7}.tank-card.selected{border-color:#e9b768;background:#2b251bee}.tank-tier{display:block;font:11px monospace;color:#e9b768}.tank-card img{width:100%;height:84px;object-fit:contain}.tank-card b{display:block;font-size:13px}.tank-card small{font-size:10px;color:#8b979e}.full-empty{grid-column:1/-1;text-align:center;color:#8b979e;padding:20px}.full-detail{background:#10151bee;border:1px solid #333d44;padding:14px;align-self:start;position:sticky;top:0}.full-hero{width:100%;height:170px;object-fit:contain;background:#00000055}.full-detail h2{font-size:20px;margin:10px 0 4px}.full-tags{display:flex;gap:8px;font-size:11px;color:#9fb0b8;flex-wrap:wrap}.full-desc{font-size:12px;color:#aeb9bf;line-height:1.5}.full-stats{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;font-size:11px;color:#8b979e;margin:10px 0}.full-stats b{color:#e7dfcb}.full-go-big{width:100%}.full-history{margin-top:12px;border-top:1px solid #ffffff22;padding-top:8px}.full-history h3{font-size:12px;margin:0 0 6px;color:#e9b768}.full-history p{font-size:11px;color:#8b979e}.full-history-row{display:flex;gap:8px;font-size:11px;padding:3px 0;color:#c4cdd2}.full-history-row .win{color:#7ee2a8;font-weight:700}.full-history-row .loss{color:#e28a8a;font-weight:700}.full-foot{margin-top:14px;font-size:11px;color:#8b979e}`;

const fullHtml = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blitz Sim · Полная офлайн-игра (ангар + все танки)</title><style>${style.css}\n${fullCss}\n${readoutCss}</style></head><body><div id="root"></div><script>window.__FULL_ART__=${JSON.stringify(fullArt)};<\/script><script>${full.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}<\/script></body></html>`;

// ---------- 5. write everywhere (all copies are identical) ----------
await fs.writeFile(path.join(out, 'BlitzSim-training.html'), trainingHtml);
await fs.writeFile(path.join(out, 'BlitzSim-FULL-GAME.html'), fullHtml);
await fs.writeFile(path.join('game-build', 'BlitzSim-training.html'), trainingHtml);
await fs.writeFile(path.join('game-build', 'BlitzSim-FULL-GAME.html'), fullHtml);
await fs.writeFile(path.join(fullDir, 'BlitzSim-training.html'), trainingHtml);
await fs.writeFile(path.join(fullDir, 'BlitzSim-FULL-GAME.html'), fullHtml);
await fs.writeFile(path.join(cwd, 'BlitzSim-training.html'), trainingHtml);
await fs.writeFile(path.join(cwd, 'BlitzSim-FULL-GAME.html'), fullHtml);
await fs.writeFile(
  path.join(fullDir, 'README.md'),
  `# FULL-GAME-BlitzSim — полная офлайн-игра\n\nЭта папка — самая заметная точка входа. Здесь лежит именно игра, а не исходники.\n\n- **BlitzSim-FULL-GAME.html** — ПОЛНАЯ версия: ангар со ВСЕМИ ${tankFiles.length} танками, характеристики, 7 карт, бои с ботами, история боёв. Откройте двойным кликом, интернет не нужен.\n- **BlitzSim-training.html** — маленькая тренировка (4 танка) для слабых устройств.\n\nПрогресс хранится в вашем браузере (localStorage). Онлайн-ангар с магазином и донатом живёт только на сервере (папка \`src/\`, запуск через Docker — см. \`BlitzSim-local.zip\`).\n`
);

// ---------- 6. full source archive (allow-list; no .env, secrets, logs) ----------
const zip = path.join(out, 'BlitzSim-local.zip');
await fs.rm(zip, { force: true });
execFileSync(
  'python3',
  [
    '-c',
    `import zipfile,pathlib,sys
root=pathlib.Path.cwd(); dest=pathlib.Path(sys.argv[1]); fixed=['package.json','package-lock.json','tsconfig.json','next-env.d.ts','next.config.ts','postcss.config.mjs','drizzle.config.ts','eslint.config.mjs','YOOKASSA_SETUP.md','Dockerfile','compose.yaml','LOCAL_GAME.md','start-local.cmd','start-local.sh','.dockerignore']
with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as archive:
 for name in fixed:
  file=root/name
  if file.is_file(): archive.write(file,'BlitzSim/'+name)
 for name in ['src','public','portable','tests','FULL-GAME-BlitzSim','game-build']:
  for file in sorted((root/name).rglob('*')):
   if file.is_symlink() or not file.is_file() or file.resolve()==dest.resolve() or file.name.startswith('.') or file.suffix in ('.zip','.html'):continue
   archive.write(file,'BlitzSim/'+file.relative_to(root).as_posix())
`,
    zip,
  ]
);
await fs.copyFile(zip, path.join(cwd, 'game-build', 'BlitzSim-local.zip'));

console.log(
  `Training ${(Buffer.byteLength(trainingHtml) / 1048576).toFixed(1)} MB; FULL game ${(Buffer.byteLength(fullHtml) / 1048576).toFixed(1)} MB (${tankFiles.length} tanks); source archive ${((await fs.stat(zip)).size / 1048576).toFixed(1)} MB.`
);
