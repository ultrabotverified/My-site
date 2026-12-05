export function createSupabaseHistory(projectUrl, secret, send = fetch) {
  if (!projectUrl || !secret) return null;
  const root = new URL('/rest/v1/', projectUrl);
  const bucket = 'city-gallery';
  if (root.protocol !== 'https:') throw new Error('SUPABASE_URL must use HTTPS.');

  async function query(resource, { method = 'GET', parameters, data, raw, contentType, prefer } = {}) {
    const url = new URL(resource, root);
    if (parameters) url.search = new URLSearchParams(parameters).toString();
    const response = await send(url, {
      method,
      headers: {
        apikey: secret,
        ...(secret.startsWith('sb_secret_') ? {} : { Authorization: 'Bearer ' + secret }),
        ...(raw ? { 'Content-Type': contentType } : data === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(prefer ? { Prefer: prefer } : {}),
      },
      ...(raw ? { body: raw } : data === undefined ? {} : { body: JSON.stringify(data) }),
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
    async setMatchVisibility(id, visible) {
      const rows = await query('city_matches', {
        method: 'PATCH', parameters: { id: 'eq.' + id, select: 'id' },
        data: { visible }, prefer: 'return=representation',
      });
      return rows[0] ?? null;
    },
    async deleteMatch(id) {
      const rows = await query('city_matches', {
        method: 'DELETE', parameters: { id: 'eq.' + id, select: 'id' }, prefer: 'return=representation',
      });
      return rows[0] ?? null;
    },
    listMatches: (time, id, includeHidden) => query('city_matches', {
      parameters: {
        select: 'id,finished_at,result,visible', order: 'finished_at.desc,id.desc', limit: 21,
        or: '(finished_at.lt.' + time + ',and(finished_at.eq.' + time + ',id.lt.' + id + '))',
        ...(includeHidden ? {} : { visible: 'eq.true' }),
      },
    }),
    listNews: (admin, offset, limit) => query('city_news', {
      parameters: {
        select: 'id,title,summary,link,published,created_at,images:city_news_images(id,object_path,slot)', order: 'created_at.desc,id.desc', offset, limit,
        ...(admin ? {} : { published: 'eq.true' }),
      },
    }),
    findNews: id => first('city_news', { id: 'eq.' + id, select: 'id' }),
    listNewsImages: id => query('city_news_images', {
      parameters: { news_id: 'eq.' + id, select: 'id,object_path,slot' },
    }),
    addNewsImage: image => insert('city_news_images', image),
    deleteNewsImage: (postId, id) => query('city_news_images', {
      method: 'DELETE', parameters: { news_id: 'eq.' + postId, id: 'eq.' + id }, prefer: 'return=minimal',
    }),
    addNews: post => insert('city_news', post),
    async updateNews(id, post) {
      const rows = await query('city_news', {
        method: 'PATCH', parameters: { id: 'eq.' + id, select: 'id' }, data: post, prefer: 'return=representation',
      });
      return rows[0] ?? null;
    },
    deleteNews: id => query('city_news', {
      method: 'DELETE', parameters: { id: 'eq.' + id }, prefer: 'return=minimal',
    }),
    listPhotos: offset => query('city_gallery', {
      parameters: { select: 'id,caption,object_path', order: 'created_at.desc,id.desc', limit: 25, offset },
    }),
    async signPhotos(paths) {
      const signed = await query('/storage/v1/object/sign/' + bucket, {
        method: 'POST', data: { expiresIn: 3600, paths },
      });
      return new Map(signed.flatMap(({ path, signedURL }) => {
        if (!signedURL?.startsWith('/object/sign/')) return [];
        return [[path, new URL('/storage/v1' + signedURL, root).href]];
      }));
    },
    uploadPhoto: (path, contentType, raw) => query('/storage/v1/object/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/'), {
      method: 'POST', contentType, raw,
    }),
    savePhoto: photo => insert('city_gallery', photo),
    findPhoto: id => first('city_gallery', { id: 'eq.' + id, select: 'object_path' }),
    removePhoto: id => query('city_gallery', {
      method: 'DELETE', parameters: { id: 'eq.' + id }, prefer: 'return=minimal',
    }),
    deletePhotoObject: path => query('/storage/v1/object/' + bucket, {
      method: 'DELETE', data: { prefixes: [path] },
    }),
    findMatch: id => first('city_matches', { id: 'eq.' + id, select: 'id' }),
    saveMatch: (id, finished_at, result) => insert('city_matches', { id, finished_at, result }),
  };
}
