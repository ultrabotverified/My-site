const newsId = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const pageSize = 12;

function response(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

function parsePost(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const summary = typeof body?.summary === 'string' ? body.summary.trim() : '';
  const link = typeof body?.link === 'string' ? body.link.trim() : '';
  if (!title || title.length > 100 || !summary || summary.length > 600 ||
      typeof body.published !== 'boolean' || link.length > 300 || /[\x00-\x20\\]/.test(link)) return null;
  if (link && !link.startsWith('#') && !/^\/(?!\/)/.test(link)) {
    try {
      const url = new URL(link);
      if (url.protocol !== 'https:' || url.username || url.password) return null;
    } catch {
      return null;
    }
  }
  return { title, summary, link: link || null, published: body.published };
}

export function createNewsAPI(store) {
  return async (request, path, readJSON) => {
    const admin = path.startsWith('admin/');
    const id = path.startsWith('admin/news/') ? path.slice('admin/news/'.length) : null;
    if (id !== null && !newsId.test(id)) return response({ error: 'Invalid news item.' }, 400);
    if (request.method === 'GET' && id === null) {
      const offset = Number(new URL(request.url).searchParams.get('offset') ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10000) {
        return response({ error: 'Invalid news page.' }, 400);
      }
      const rows = await store.listNews(admin, offset, pageSize + 1);
      return response({ posts: rows.slice(0, pageSize), next: rows.length > pageSize ? offset + pageSize : null });
    }
    if (admin && ((request.method === 'POST' && id === null) || (request.method === 'PATCH' && id !== null))) {
      const post = parsePost(await readJSON(request));
      if (!post) return response({ error: 'Enter a title, a summary, and a valid link if needed.' }, 400);
      if (id === null) {
        const created = crypto.randomUUID();
        await store.addNews({ id: created, ...post });
        return response({ id: created }, 201);
      }
      const updated = await store.updateNews(id, post);
      return updated ? response({ id }) : response({ error: 'News item not found.' }, 404);
    }
    if (admin && request.method === 'DELETE' && id !== null) {
      await store.deleteNews(id);
      return response({ id });
    }
    return response({ error: 'News route unavailable.' }, 405);
  };
}
