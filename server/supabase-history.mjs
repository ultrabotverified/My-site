export function createSupabaseHistory(projectUrl, secret, send = fetch) {
  if (!projectUrl || !secret) return null;
  const root = new URL('/rest/v1/', projectUrl);
  if (root.protocol !== 'https:') throw new Error('SUPABASE_URL must use HTTPS.');

  async function query(resource, { method = 'GET', parameters, data, prefer } = {}) {
    const url = new URL(resource, root);
    if (parameters) url.search = new URLSearchParams(parameters).toString();
    const response = await send(url, {
      method,
      headers: {
        apikey: secret,
        ...(secret.startsWith('sb_secret_') ? {} : { Authorization: 'Bearer ' + secret }),
        ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(prefer ? { Prefer: prefer } : {}),
      },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Supabase history operation failed (HTTP ' + response.status + ').');
    return response.status === 204 || prefer?.endsWith('return=minimal') ? null : response.json();
  }

  async function first(table, parameters) {
    return (await query(table, { parameters: { limit: 1, ...parameters } }))[0] ?? null;
  }

  async function insert(table, data, returning = false) {
    return query(table, {
      method: 'POST', parameters: { on_conflict: 'id' }, data,
      prefer: 'resolution=ignore-duplicates,return=' + (returning ? 'representation' : 'minimal'),
    });
  }

  return {
    consumeLimit: (bucket, expiry, limit, now) => query('rpc/city_consume_limit', {
      method: 'POST', data: { p_bucket: bucket, p_expiry: expiry, p_limit: limit, p_now: now },
    }),
    credentials: () => first('city_admin_credentials', { id: 'eq.1', select: 'salt,password_hash' }),
    async saveCredentials(salt, password_hash) {
      return (await insert('city_admin_credentials', { id: 1, salt, password_hash }, true))[0] ?? null;
    },
    updateMatch: (id, names, visible) => query('rpc/city_update_match', {
      method: 'POST', data: { p_id: id, p_names: names, p_visible: visible },
    }),
    listMatches: (time, id, includeHidden) => query('city_matches', {
      parameters: {
        select: 'id,finished_at,result,visible', order: 'finished_at.desc,id.desc', limit: 21,
        or: '(finished_at.lt.' + time + ',and(finished_at.eq.' + time + ',id.lt.' + id + '))',
        ...(includeHidden ? {} : { visible: 'eq.true' }),
      },
    }),
    findMatch: id => first('city_matches', { id: 'eq.' + id, select: 'id' }),
    saveMatch: (id, finished_at, result) => insert('city_matches', { id, finished_at, result }),
  };
}
