import { cp, mkdir, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const output = process.argv[2] ?? 'dist/netlify';
const business = 'games/business/';
const assets = (await readdir('.')).filter(name => /\.(jpg|heic)$/i.test(name));
const files = [
  'index.html', 'gallery.mjs', 'news.mjs', 'photo-upload.mjs', 'city-exchange-cover.webp', ...assets,
  ...['index.html', 'game.mjs', 'engine.mjs', 'city-art.mjs', 'history.mjs', 'styles.css',
    'history/index.html', 'admin/index.html'].map(path => business + path),
];

for (const path of files) {
  const target = join(output, path);
  await mkdir(dirname(target), { recursive: true });
  await cp(path, target);
}

await mkdir(join(output, 'admin'), { recursive: true });
await cp(business + 'admin/index.html', join(output, 'admin/index.html'));
