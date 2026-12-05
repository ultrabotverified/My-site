import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseHistory } from './supabase-history.mjs';
import { historyAPI } from './history.mjs';

const origin = 'https://niser.online';
const id = '6e2e92ea-38c9-40e6-865d-115519fd4756';
const result = { players: ['Anu', 'Bala', 'Charu', 'Dev'].map((name, id) => ({
  name, cpu: id > 1, netWorth: 4000 - id * 1000,
})), winners: [0] };

test('the Supabase adapter saves player results and reads only public matches', async () => {
  let stored;
  const operations = [];
  const store = createSupabaseHistory('https://example.supabase.co', 'sb_secret_test',
    async (url, options) => {
      operations.push(url.pathname);
      assert.equal(options.headers.apikey, 'sb_secret_test');
      assert.equal(options.headers.Authorization, undefined);
      if (url.pathname.endsWith('/city_consume_limit')) {
        assert.equal(JSON.parse(options.body).p_limit, 20);
        return Response.json(true);
      }
      assert.equal(url.pathname, '/rest/v1/city_matches');
      if (options.method === 'POST') {
        assert.match(options.headers.Prefer, /resolution=ignore-duplicates/);
        stored = JSON.parse(options.body);
        return new Response(null, { status: 201 });
      }
      if (url.searchParams.get('select') === 'id') return Response.json([]);
      assert.equal(url.searchParams.get('visible'), 'eq.true');
      assert.equal(url.searchParams.get('limit'), '21');
      return Response.json([{ ...stored, visible: true }]);
    });
  const url = origin + '/games/business/api/matches';
  const env = { HISTORY_STORE: store };
  assert.equal((await historyAPI(new Request(url, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ...result }),
  }), env, 'test-client')).status, 201);
  const response = await historyAPI(new Request(url), env);
  assert.deepEqual((await response.json()).matches[0], { id, finishedAt: stored.finished_at, ...result });
  assert.equal(operations.length, 4);
});

test('moderation and admin credentials use their dedicated server-side operations', async () => {
  const operations = [];
  const store = createSupabaseHistory('https://example.supabase.co', 'sb_secret_test',
    async (url, options) => {
      operations.push({ url, options });
      if (url.pathname.endsWith('city_matches') && options.method !== 'GET') return Response.json([{ id }]);
      return Response.json([{ id: 1 }]);
    });
  assert.equal((await store.saveCredentials('salt', 'hash')).id, 1);
  assert.deepEqual(await store.setMatchVisibility(id, false), { id });
  assert.deepEqual(await store.deleteMatch(id), { id });
  await store.listMatches(1800000000000, id, true);
  assert.equal(operations[1].options.method, 'PATCH');
  assert.deepEqual(JSON.parse(operations[1].options.body), { visible: false });
  assert.equal(operations[2].options.method, 'DELETE');
  assert.equal(operations[2].url.searchParams.get('id'), 'eq.' + id);
  assert.equal(operations[3].url.searchParams.has('visible'), false);
});
