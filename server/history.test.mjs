import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { historyAPI } from './history.mjs';

const schema = await readFile(new URL('../drizzle/0000_history.sql', import.meta.url), 'utf8');
const origin = 'https://test.example';
const game = {
  id: '6e2e92ea-38c9-40e6-865d-115519fd4756',
  players: ['Anu', 'Bala', 'Charu', 'Dev'].map((name, id) => ({
    name, cpu: id > 1, netWorth: 9000 - id * 1000,
  })),
  winners: [0],
};

function setup(t) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(schema);
  t.after(() => sqlite.close());
  const DB = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        bind(...args) {
          return {
            first: async () => statement.get(...args) ?? null,
            all: async () => ({ results: statement.all(...args) }),
            run: async () => statement.run(...args),
          };
        },
        first: async () => statement.get() ?? null,
      };
    },
  };
  const env = { DB, ADMIN_SETUP_TOKEN: 'test-setup-token', ADMIN_SESSION_SECRET: 'test-session-secret' };
  return (path, { method = 'GET', data, cookie, requestOrigin = origin } = {}) => {
    const headers = { Origin: requestOrigin };
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    return historyAPI(new Request(origin + '/games/business/api/' + path, {
      method, headers, ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    }), env);
  };
}

test('public history saves a match once and validates its roster and winners', async t => {
  const request = setup(t);
  const post = data => request('matches', { method: 'POST', data });
  assert.equal((await post({ ...game, winners: [5] })).status, 400);
  assert.equal((await post(game)).status, 201);
  assert.equal((await post(game)).status, 200);
  const { matches } = await (await request('matches')).json();
  assert.equal(matches.length, 1);
  assert.deepEqual(matches[0].winners, [0]);
  assert.equal(matches[0].players[0].name, 'Anu');
});

test('admin can hide or remove matches but cannot change player names', async t => {
  const request = setup(t);
  const password = 'only-for-this-test';
  const post = (path, data) => request('admin/' + path, { method: 'POST', data });
  const edit = options => request('admin/matches/' + game.id, {
    method: 'PATCH', data: { visible: false }, ...options,
  });
  assert.equal((await request('admin/matches')).status, 401);
  assert.equal((await edit()).status, 401);
  const remove = options => request('admin/matches/' + game.id, { method: 'DELETE', ...options });
  assert.equal((await remove()).status, 401);
  assert.equal((await post('setup', { token: 'wrong', password })).status, 403);
  const setupResponse = await post('setup', { token: 'test-setup-token', password });
  assert.equal(setupResponse.status, 200);
  assert.match(setupResponse.headers.get('Set-Cookie'), /HttpOnly; SameSite=Strict;.*Secure/);
  assert.equal((await post('setup', { token: 'test-setup-token', password })).status, 409);
  assert.equal((await post('login', { password: 'incorrect' })).status, 403);
  const signIn = await post('login', { password });
  const cookie = signIn.headers.get('Set-Cookie').split(';')[0];
  await request('matches', { method: 'POST', data: game });
  assert.equal((await edit({ cookie, requestOrigin: 'https://elsewhere.example' })).status, 403);
  assert.equal((await edit({ cookie, data: { visible: false, names: ['Ananya', 'Bala', 'Charu', 'Dev'] } })).status, 400);
  assert.equal((await edit({ cookie })).status, 200);
  assert.deepEqual((await (await request('matches')).json()).matches, []);
  const result = (await (await request('admin/matches', { cookie })).json()).matches[0];
  assert.equal(result.visible, false);
  assert.equal(result.players[0].name, 'Anu');
  assert.deepEqual(result.winners, [0]);
  assert.equal((await edit({ cookie, data: { visible: true } })).status, 200);
  assert.equal((await (await request('matches')).json()).matches.length, 1);
  assert.equal((await remove({ cookie })).status, 200);
  assert.deepEqual((await (await request('admin/matches', { cookie })).json()).matches, []);
  assert.deepEqual((await (await request('matches')).json()).matches, []);
  const logout = await request('admin/logout', { method: 'POST', cookie });
  assert.match(logout.headers.get('Set-Cookie'), /Max-Age=0/);
});
