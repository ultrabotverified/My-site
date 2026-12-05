import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewsAPI } from './news.mjs';
import { historyAPI } from './history.mjs';

test('only admins can create, edit, hide, and remove a news post', async () => {
  const origin = 'https://niser.online';
  let account;
  const posts = new Map();
  const images = new Map();
  const files = new Set();
  const env = {
    ADMIN_SETUP_TOKEN: 'test-setup',
    ADMIN_SESSION_SECRET: 'test-secret',
    HISTORY_STORE: {
      credentials: async () => account,
      consumeLimit: async () => true,
      saveCredentials: async (salt, password_hash) => (account = { salt, password_hash }),
    },
    NEWS_API: createNewsAPI({
      listNews: async admin => [...posts.values()].filter(post => admin || post.published).map(post =>
        ({ ...post, images: [...images.values()].filter(image => image.news_id === post.id) })),
      findNews: async id => posts.get(id),
      listNewsImages: async id => [...images.values()].filter(image => image.news_id === id),
      uploadPhoto: async path => files.add(path),
      deletePhotoObject: async path => files.delete(path),
      addNewsImage: async image => images.set(image.id, image),
      deleteNewsImage: async (_, id) => images.delete(id),
      signPhotos: async paths => new Map(paths.map(path => [path, 'https://storage.example/' + path])),
      addNews: async post => posts.set(post.id, post),
      updateNews: async (id, post) => posts.has(id) && posts.set(id, { id, ...post }),
      deleteNews: async id => posts.delete(id),
    }),
  };
  const call = (path, method = 'GET', body, cookie) => historyAPI(new Request(
    origin + '/games/business/api/' + path, {
      method, headers: { Origin: origin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
  ), env);
  const post = { title: 'Student meetup', summary: 'Friday evening', link: '/#gallery', published: true };
  assert.equal((await call('admin/news', 'POST', post)).status, 401);
  const login = await call('admin/setup', 'POST', { token: 'test-setup', password: 'test-password-only' });
  const cookie = login.headers.get('Set-Cookie').split(';')[0];
  assert.equal((await call('admin/news', 'POST', { ...post, link: 'javascript:alert(1)' }, cookie)).status, 400);
  const created = await call('admin/news', 'POST', post, cookie);
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const upload = () => historyAPI(new Request(origin + '/games/business/api/admin/news/' + id + '/images', {
    method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'image/jpeg' },
    body: Uint8Array.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1]),
  }), env);
  const firstImage = await upload();
  assert.equal(firstImage.status, 201);
  const { id: imageId } = await firstImage.json();
  for (let i = 0; i < 3; i++) assert.equal((await upload()).status, 201);
  assert.equal((await upload()).status, 409);
  const publicPost = (await (await call('news')).json()).posts[0];
  assert.equal(publicPost.title, post.title);
  assert.equal(publicPost.images.length, 4);
  assert.equal(publicPost.images[0].id, imageId);
  assert.equal((await call('admin/news/' + id + '/images/' + imageId, 'DELETE', undefined, cookie)).status, 200);
  assert.equal(files.size, 3);
  assert.equal((await call('admin/news/' + id, 'PATCH', { ...post, published: false }, cookie)).status, 200);
  assert.deepEqual((await (await call('news')).json()).posts, []);
  assert.equal((await (await call('admin/news', 'GET', undefined, cookie)).json()).posts.length, 1);
  assert.equal((await call('admin/news/' + id, 'DELETE', undefined, cookie)).status, 200);
  assert.equal(posts.size, 0);
  assert.equal(files.size, 0);
});
