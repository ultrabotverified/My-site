import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewsAPI } from './news.mjs';
import { historyAPI } from './history.mjs';

test('only admins can create, edit, hide, and remove a news post', async () => {
  const origin = 'https://niser.online';
  let account;
  const posts = new Map();
  const env = {
    ADMIN_SETUP_TOKEN: 'test-setup',
    ADMIN_SESSION_SECRET: 'test-secret',
    HISTORY_STORE: {
      credentials: async () => account,
      consumeLimit: async () => true,
      saveCredentials: async (salt, password_hash) => (account = { salt, password_hash }),
    },
    NEWS_API: createNewsAPI({
      listNews: async admin => [...posts.values()].filter(post => admin || post.published),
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
  assert.equal((await (await call('news')).json()).posts[0].title, post.title);
  assert.equal((await call('admin/news/' + id, 'PATCH', { ...post, published: false }, cookie)).status, 200);
  assert.deepEqual((await (await call('news')).json()).posts, []);
  assert.equal((await (await call('admin/news', 'GET', undefined, cookie)).json()).posts.length, 1);
  assert.equal((await call('admin/news/' + id, 'DELETE', undefined, cookie)).status, 200);
  assert.equal(posts.size, 0);
});
