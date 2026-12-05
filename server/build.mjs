import { readFile, mkdir, writeFile, cp, readdir } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';

const output = process.argv[2] ?? 'dist';
const business = 'games/business/';
const files = [
  'index.html', 'gallery.mjs', 'news.mjs', 'photo-upload.mjs', 'city-exchange-cover.webp',
  ...['index.html', 'game.mjs', 'engine.mjs', 'city-art.mjs', 'history.mjs', 'styles.css',
    'history/index.html', 'admin/index.html'].map(path => business + path),
  '17890213551368829242833236637660.jpg',
];
const assets = {};
const types = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
for (const file of files) {
  const suffix = extname(file);
  const route = '/' + (basename(file) === 'index.html' ? file.slice(0, -10) : file);
  const binary = suffix === '.jpg' || suffix === '.webp';
  assets[route] = {
    type: types[suffix], body: await readFile(file, binary ? 'base64' : 'utf8'),
    binary,
  };
}
assets['/admin/'] = assets['/games/business/admin/'];
const photos = (await readdir('.')).filter(file => /\.(jpg|heic)$/i.test(file));
const manifest = JSON.parse(await readFile('.openai/hosting.json', 'utf8'));
const history = (await readFile('server/history.mjs', 'utf8')).replace('export async function historyAPI', 'async function historyAPI');
const worker = await readFile('server/worker.mjs', 'utf8');
await mkdir(join(output, 'server'), { recursive: true });
await mkdir(join(output, '.openai'), { recursive: true });
await writeFile(join(output, '.openai/hosting.json'), JSON.stringify(manifest, null, 2) + '\n');
await cp('drizzle', join(output, 'drizzle'), { recursive: true });
await writeFile(join(output, 'server/index.js'), 'const assets = ' + JSON.stringify(assets) +
  ';\nconst photos = new Set(' + JSON.stringify(photos) + ');\n' + history + '\n' + worker);
