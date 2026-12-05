import test from 'node:test';
import assert from 'node:assert/strict';
import { createGalleryAPI } from './gallery.mjs';
import { historyAPI } from './history.mjs';

test('the gallery accepts an admin upload, serves it publicly with a signed URL, and removes it', async () => {
  let record;
  const images = new Map();
  let account;
  const origin = 'https://niser.online';
  const env = {
    ADMIN_SETUP_TOKEN: 'test-setup',
    ADMIN_SESSION_SECRET: 'test-session',
    HISTORY_STORE: {
      credentials: async () => account,
      consumeLimit: async () => true,
      saveCredentials: async (salt, password_hash) => (account = { salt, password_hash }),
    },
    GALLERY_API: createGalleryAPI({
      listPhotos: async () => record ? [record] : [],
      signPhotos: async paths => new Map(paths.map(path => [path, 'https://storage.example/' + path])),
      uploadPhoto: async (path, type, data) => images.set(path, { type, data }),
      savePhoto: async photo => { record = photo; },
      findPhoto: async id => record?.id === id ? record : null,
      deletePhotoObject: async path => images.delete(path),
      removePhoto: async () => { record = null; },
    }),
  };
  const call = (path, options) => historyAPI(new Request(origin + '/games/business/api/' + path, options), env);
  const setup = await call('admin/setup', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: 'test-setup', password: 'test-password-only' }),
  });
  assert.equal(setup.status, 200);
  const cookie = setup.headers.get('Set-Cookie').split(';')[0];
  const body = Uint8Array.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1]);
  const headers = { Origin: origin, 'X-Photo-Caption': encodeURIComponent('Hostel meetup') };
  assert.equal((await call('admin/gallery', { method: 'POST', headers, body })).status, 401);
  assert.equal((await call('admin/gallery', {
    method: 'POST', headers: { ...headers, Cookie: cookie }, body: '<svg>invalid</svg>',
  })).status, 415);
  const uploaded = await call('admin/gallery', { method: 'POST', headers: { ...headers, Cookie: cookie }, body });
  assert.equal(uploaded.status, 201);
  const { id } = await uploaded.json();
  assert.equal(images.get(id + '.jpg').type, 'image/jpeg');
  const listing = await (await call('gallery')).json();
  assert.deepEqual(listing.photos, [{ id, caption: 'Hostel meetup', url: 'https://storage.example/' + id + '.jpg' }]);
  assert.equal((await call('admin/gallery/' + id, {
    method: 'DELETE', headers: { Origin: origin, Cookie: cookie },
  })).status, 200);
  assert.equal(images.size, 0);
  assert.deepEqual((await (await call('gallery')).json()).photos, []);
});
