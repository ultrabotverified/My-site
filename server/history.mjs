const encoder = new TextEncoder();
const sessionSeconds = 3600;
const maxBody = 4096;
const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const hex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');

function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

const error = (message, status) => json({ error: message }, status);

async function readJSON(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0;
  let text = '';
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      size += value.byteLength;
      if (size > maxBody) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  }
}

function cleanName(name) {
  if (typeof name !== 'string') return null;
  const clean = name.trim();
  return clean.length >= 1 && clean.length <= 32 && !/[\p{Cc}\p{Bidi_Control}]/u.test(clean) ? clean : null;
}

function parseMatch(body) {
  if (!body || typeof body.id !== 'string' || !idPattern.test(body.id) ||
      !Array.isArray(body.players) || body.players.length !== 4 ||
      !Array.isArray(body.winners) || !body.winners.length || body.winners.length > 4 ||
      new Set(body.winners).size !== body.winners.length ||
      !body.winners.every(id => Number.isInteger(id) && id >= 0 && id < 4)) return null;
  const players = body.players.map(player => ({
    name: cleanName(player?.name), cpu: player?.cpu, netWorth: player?.netWorth,
  }));
  if (players.every(player => player.cpu) ||
      players.some(player => !player.name || typeof player.cpu !== 'boolean' ||
        !Number.isSafeInteger(player.netWorth) || Math.abs(player.netWorth) > 1_000_000)) return null;
  return { players, winners: body.winners };
}

async function rateLimit(store, identity, action, limit, seconds) {
  const now = Math.floor(Date.now() / 1000);
  const period = Math.floor(now / seconds);
  const bucket = hex(await crypto.subtle.digest('SHA-256', encoder.encode(action + ':' + period + ':' + identity)));
  return store.consumeLimit(bucket, (period + 1) * seconds, limit, now);
}

function d1Store(db) {
  return {
    async consumeLimit(bucket, expiry, limit, now) {
      const row = await db.prepare(
        'INSERT INTO request_limits(bucket, count, expires_at) VALUES (?, 1, ?) ' +
        'ON CONFLICT(bucket) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count'
      ).bind(bucket, expiry, limit).first();
      if (row?.count === 1) await db.prepare('DELETE FROM request_limits WHERE expires_at < ?').bind(now).run();
      return Boolean(row);
    },
    credentials: () => db.prepare('SELECT salt, password_hash FROM admin_credentials WHERE id = 1').first(),
    saveCredentials: (salt, hash) => db.prepare(
      'INSERT INTO admin_credentials(id, salt, password_hash) VALUES (1, ?, ?) ON CONFLICT(id) DO NOTHING RETURNING id'
    ).bind(salt, hash).first(),
    async setMatchVisibility(id, visible) {
      return db.prepare('UPDATE matches SET visible = ? WHERE id = ? RETURNING id')
        .bind(Number(visible), id).first();
    },
    deleteMatch: id => db.prepare('DELETE FROM matches WHERE id = ? RETURNING id').bind(id).first(),
    async listMatches(time, id, includeHidden) {
      const rows = await db.prepare(
        'SELECT id, finished_at, result, visible FROM matches WHERE ' +
        (includeHidden ? '' : 'visible = 1 AND ') +
        '(finished_at, id) < (?, ?) ORDER BY finished_at DESC, id DESC LIMIT 21'
      ).bind(time, id).all();
      return rows.results.map(row => ({ ...row, result: JSON.parse(row.result) }));
    },
    findMatch: id => db.prepare('SELECT id FROM matches WHERE id = ?').bind(id).first(),
    saveMatch: (id, time, result) => db.prepare(
      'INSERT INTO matches(id, finished_at, result) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING'
    ).bind(id, time, JSON.stringify(result)).run(),
  };
}

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 100000,
  }, key, 256));
}

async function signature(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

async function matchesSecret(expected, input) {
  const probe = 'city-exchange-admin';
  const [left, right] = await Promise.all([signature(probe, expected), signature(probe, input)]);
  let difference = 0;
  for (let index = 0; index < left.length; index++) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

const cookieName = 'city_admin';
const cookie = (request, value, age) =>
  cookieName + '=' + value + '; HttpOnly; SameSite=Strict; Path=/games/business/; Max-Age=' + age +
  (new URL(request.url).protocol === 'https:' ? '; Secure' : '');

async function authorized(request, account, secret) {
  if (!account || !secret) return false;
  const raw = request.headers.get('Cookie')?.split('; ').find(part => part.startsWith(cookieName + '='));
  const [expiry, sig] = raw?.slice(cookieName.length + 1).split('.') ?? [];
  if (!/^\d{10}$/.test(expiry ?? '') || !/^[a-f0-9]{64}$/.test(sig ?? '') ||
      Number(expiry) <= Math.floor(Date.now() / 1000)) return false;
  return matchesSecret(await signature(secret, expiry + ':' + account.password_hash), sig);
}

async function admin(request, env, store, identity, name, url) {
  const { ADMIN_SETUP_TOKEN, ADMIN_SESSION_SECRET } = env;
  const account = await store.credentials();
  const authenticated = await authorized(request, account, ADMIN_SESSION_SECRET);
  if (request.method === 'GET' && name === 'state') {
    return json({ authenticated, setupRequired: !account, setupAvailable: Boolean(ADMIN_SETUP_TOKEN && ADMIN_SESSION_SECRET) });
  }
  if (request.method === 'POST' && (name === 'setup' || name === 'login')) {
    if (!ADMIN_SESSION_SECRET) return error('Admin sign-in has not been configured.', 503);
    if (!await rateLimit(store, identity, 'admin', 8, 900)) return error('Too many attempts. Try again in 15 minutes.', 429);
    const payload = await readJSON(request);
    const password = payload?.password;
    if (typeof password !== 'string' || password.length > 128 || !password.length) return error('Enter a valid password.', 400);
    if (name === 'setup') {
      if (account) return error('Admin setup is already complete.', 409);
      if (!ADMIN_SETUP_TOKEN || typeof payload.token !== 'string' ||
          !await matchesSecret(ADMIN_SETUP_TOKEN, payload.token)) return error('Invalid setup code.', 403);
      if (password.length < 12) return error('Use at least 12 characters.', 400);
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await hashPassword(password, salt);
      const saved = await store.saveCredentials(salt, hash);
      if (!saved) return error('Admin setup is already complete.', 409);
      return signedIn(request, ADMIN_SESSION_SECRET, hash);
    }
    if (!account || !await matchesSecret(account.password_hash, await hashPassword(password, account.salt))) {
      return error('Incorrect password.', 403);
    }
    return signedIn(request, ADMIN_SESSION_SECRET, account.password_hash);
  }
  if (!authenticated) return error('Sign in to continue.', 401);
  if (env.NEWS_API && (name === 'news' || name.startsWith('news/'))) {
    return env.NEWS_API(request, 'admin/' + name, readJSON);
  }
  if (env.GALLERY_API && (name === 'gallery' || name.startsWith('gallery/'))) {
    return env.GALLERY_API(request, 'admin/' + name);
  }
  if (request.method === 'POST' && name === 'logout') {
    return json({}, 200, { 'Set-Cookie': cookie(request, '', 0) });
  }
  if (request.method === 'GET' && name === 'matches') return listMatches(store, url, true);
  if (name.startsWith('matches/')) {
    const id = name.slice('matches/'.length);
    if (!idPattern.test(id)) return error('Invalid match.', 400);
    if (request.method === 'DELETE') {
      const removed = await store.deleteMatch(id);
      return removed ? json({ id }) : error('Match not found.', 404);
    }
    if (request.method === 'PATCH') {
      const body = await readJSON(request);
      if (typeof body?.visible !== 'boolean' || Object.keys(body).length !== 1) {
        return error('Only match visibility can be changed.', 400);
      }
      const row = await store.setMatchVisibility(id, body.visible);
      return row ? json({ id }) : error('Match not found.', 404);
    }
  }
  return error('Not found.', 404);
}

async function signedIn(request, secret, hash) {
  const expiry = Math.floor(Date.now() / 1000) + sessionSeconds;
  const sig = await signature(secret, expiry + ':' + hash);
  return json({ authenticated: true }, 200, { 'Set-Cookie': cookie(request, expiry + '.' + sig, sessionSeconds) });
}

async function listMatches(store, url, includeHidden = false) {
  const cursor = url.searchParams.get('before');
  const valid = cursor?.match(/^(\d{13}):([0-9a-f-]{36})$/i);
  if (cursor && (!valid || !idPattern.test(valid[2]))) return error('Invalid page cursor.', 400);
  const time = valid ? Number(valid[1]) : Date.now() + 1;
  const id = valid ? valid[2] : '00000000-0000-0000-0000-000000000000';
  const rows = await store.listMatches(time, id, includeHidden);
  const page = rows.slice(0, 20);
  const last = page.at(-1);
  return json({
    matches: page.map(row => ({
      id: row.id, finishedAt: row.finished_at, ...row.result,
      ...(includeHidden ? { visible: Boolean(row.visible) } : {}),
    })),
    next: rows.length > page.length ? last.finished_at + ':' + last.id : null,
  });
}

export async function historyAPI(request, env, identity = request.headers.get('CF-Connecting-IP') ?? 'local') {
  const url = new URL(request.url);
  const name = url.pathname.slice('/games/business/api/'.length);
  const store = env.HISTORY_STORE ?? (env.DB && d1Store(env.DB));
  if (!store) return error('Match history is unavailable.', 503);
  if (!['GET', 'HEAD'].includes(request.method)) {
    if (request.headers.get('Origin') !== url.origin) return error('Request origin denied.', 403);
  }
  if (name === 'news' && env.NEWS_API) return env.NEWS_API(request, name, readJSON);
  if (name === 'gallery' && env.GALLERY_API) return env.GALLERY_API(request, name);
  if (name.startsWith('admin/')) return admin(request, env, store, identity, name.slice('admin/'.length), url);
  if (name !== 'matches') return error('Not found.', 404);
  if (request.method === 'GET') return listMatches(store, url);
  if (request.method !== 'POST') return error('Method not allowed.', 405);
  const payload = await readJSON(request);
  const result = parseMatch(payload);
  if (!result) return error('Invalid match result.', 400);
  const existing = await store.findMatch(payload.id);
  if (existing) return json({ id: existing.id });
  if (!await rateLimit(store, identity, 'matches', 20, 3600)) return error('Too many submissions. Try again later.', 429);
  await store.saveMatch(payload.id, Date.now(), result);
  return json({ id: payload.id }, 201);
}
