const photoLimit = 3 * 1024 * 1024;
const photoId = /^[a-f0-9-]{36}$/i;

function reply(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function imageType(bytes) {
  if (bytes.length < 12) return null;
  const starts = (...values) => values.every((byte, index) => bytes[index] === byte);
  if (starts(255, 216, 255)) return ['image/jpeg', 'jpg'];
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return ['image/png', 'png'];
  if (starts(82, 73, 70, 70) && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80) {
    return ['image/webp', 'webp'];
  }
  return null;
}

export async function readPhoto(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > photoLimit) return null;
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > photoLimit) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

export function createGalleryAPI(store) {
  return async (request, path) => {
    if (path === 'gallery' && request.method === 'GET') {
      const offset = Number(new URL(request.url).searchParams.get('offset') ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10000) {
        return reply({ error: 'Invalid gallery page.' }, 400);
      }
      const rows = await store.listPhotos(offset);
      const photos = rows.slice(0, 24);
      const urls = photos.length ? await store.signPhotos(photos.map(photo => photo.object_path)) : new Map();
      return reply({ photos: photos.flatMap(photo => urls.has(photo.object_path)
        ? [{ id: photo.id, caption: photo.caption, url: urls.get(photo.object_path) }] : []), next: rows.length > 24 ? offset + 24 : null });
    }

    if (path === 'admin/gallery' && request.method === 'POST') {
      let caption;
      try {
        caption = decodeURIComponent(request.headers.get('X-Photo-Caption') ?? '').trim();
      } catch {
        return reply({ error: 'Enter a valid caption.' }, 400);
      }
      if (!caption || caption.length > 120 || /[\p{Cc}\p{Bidi_Control}]/u.test(caption)) {
        return reply({ error: 'Enter a caption of 1 to 120 characters.' }, 400);
      }
      const bytes = await readPhoto(request);
      if (!bytes) return reply({ error: 'Choose a photo smaller than 3 MB.' }, 413);
      const type = imageType(bytes);
      if (!type) return reply({ error: 'Choose a JPEG, PNG, or WebP photo.' }, 415);
      const id = crypto.randomUUID();
      const [mime, extension] = type;
      const objectPath = id + '.' + extension;
      await store.uploadPhoto(objectPath, mime, bytes);
      try {
        await store.savePhoto({ id, caption, object_path: objectPath });
      } catch (error) {
        await store.deletePhotoObject(objectPath).catch(() => {});
        throw error;
      }
      return reply({ id }, 201);
    }

    if (path.startsWith('admin/gallery/') && request.method === 'DELETE') {
      const id = path.slice('admin/gallery/'.length);
      if (!photoId.test(id)) return reply({ error: 'Invalid photo.' }, 400);
      const photo = await store.findPhoto(id);
      if (photo) {
        await store.deletePhotoObject(photo.object_path);
        await store.removePhoto(id);
      }
      return reply({ id });
    }

    return reply({ error: 'Gallery route unavailable.' }, 405);
  };
}
