import { imageType, readPhoto } from './gallery.mjs';

const newsId = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const pageSize = 12;
const imageLimit = 4;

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
    const suffix = path.startsWith('admin/news/') ? path.slice('admin/news/'.length).split('/') : [];
    const [id = null, resource, imageId] = suffix;
    if (id !== null && (!newsId.test(id) || suffix.length > 3 ||
        (resource !== undefined && resource !== 'images') || (imageId !== undefined && !newsId.test(imageId)))) {
      return response({ error: 'Invalid news item or photo.' }, 400);
    }
    if (resource === 'images' && request.method === 'POST' && !imageId) {
      const post = await store.findNews(id);
      if (!post) return response({ error: 'News item not found.' }, 404);
      const images = await store.listNewsImages(id);
      const slot = Array.from({ length: imageLimit }, (_, index) => index)
        .find(index => !images.some(image => image.slot === index));
      if (slot === undefined) return response({ error: 'A news item can have up to four photos.' }, 409);
      const bytes = await readPhoto(request);
      if (!bytes) return response({ error: 'Choose a photo smaller than 3 MB.' }, 413);
      const type = imageType(bytes);
      if (!type) return response({ error: 'Choose a JPEG, PNG, or WebP photo.' }, 415);
      const [mime, extension] = type;
      const image = { id: crypto.randomUUID(), news_id: id, slot };
      image.object_path = 'news/' + image.id + '.' + extension;
      await store.uploadPhoto(image.object_path, mime, bytes);
      try {
        await store.addNewsImage(image);
      } catch (error) {
        await store.deletePhotoObject(image.object_path).catch(() => {});
        throw error;
      }
      return response({ id: image.id }, 201);
    }
    if (resource === 'images' && request.method === 'DELETE' && imageId) {
      const image = (await store.listNewsImages(id)).find(photo => photo.id === imageId);
      if (image) {
        await store.deletePhotoObject(image.object_path);
        await store.deleteNewsImage(id, imageId);
      }
      return response({ id: imageId });
    }
    if (resource) return response({ error: 'News photo route unavailable.' }, 405);
    if (request.method === 'GET' && id === null) {
      const offset = Number(new URL(request.url).searchParams.get('offset') ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10000) {
        return response({ error: 'Invalid news page.' }, 400);
      }
      const rows = await store.listNews(admin, offset, pageSize + 1);
      const page = rows.slice(0, pageSize);
      const paths = page.flatMap(post => (post.images ?? []).map(image => image.object_path));
      const signed = paths.length ? await store.signPhotos(paths) : new Map();
      const posts = page.map(({ images = [], ...post }) => ({
        ...post,
        images: images.sort((a, b) => a.slot - b.slot).flatMap(image =>
          signed.has(image.object_path) ? [{ id: image.id, url: signed.get(image.object_path) }] : []),
      }));
      return response({ posts, next: rows.length > pageSize ? offset + pageSize : null });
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
      const images = await store.listNewsImages(id);
      for (const image of images) await store.deletePhotoObject(image.object_path);
      await store.deleteNews(id);
      return response({ id });
    }
    return response({ error: 'News route unavailable.' }, 405);
  };
}
