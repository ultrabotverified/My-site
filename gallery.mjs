const api = '/games/business/api/';
const manager = document.querySelector('#gallery-manager');
const grid = document.querySelector('#gallery-photos');
const status = document.querySelector('#gallery-status');
const more = document.querySelector('#gallery-more');
const dialog = document.querySelector('.photo-dialog');
let next = null;
let generation = 0;

async function request(path, options) {
  const response = await fetch(api + path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'The gallery is unavailable right now.');
  return data;
}

function renderPhoto(photo) {
  const figure = document.createElement('figure');
  figure.className = 'gallery-card';
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Enlarge ' + photo.caption);
  const image = document.createElement('img');
  image.src = photo.url;
  image.alt = photo.caption;
  image.loading = 'lazy';
  button.append(image);
  const caption = document.createElement('figcaption');
  caption.textContent = photo.caption;
  figure.append(button, caption);
  if (manager) {
    button.disabled = true;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'outline';
    remove.textContent = 'Remove photo';
    remove.addEventListener('click', async () => {
      if (!confirm('Remove this photo from the public gallery?')) return;
      remove.disabled = true;
      try {
        await request('admin/gallery/' + photo.id, { method: 'DELETE' });
        await loadPhotos(true);
        status.textContent = 'Photo removed.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        remove.disabled = false;
      }
    });
    figure.append(remove);
  } else {
    button.addEventListener('click', () => {
      const full = dialog.querySelector('img');
      full.src = photo.url;
      full.alt = photo.caption;
      dialog.querySelector('figcaption').textContent = photo.caption;
      dialog.showModal();
    });
  }
  return figure;
}

async function loadPhotos(reset = false) {
  if (reset) {
    generation++;
    grid.replaceChildren();
    next = null;
  }
  const current = generation;
  more.disabled = true;
  status.textContent = 'Loading photos…';
  try {
    const result = await request('gallery' + (next === null ? '' : '?offset=' + next));
    if (generation !== current) return;
    grid.append(...result.photos.map(renderPhoto));
    next = result.next;
    more.hidden = next === null;
    status.textContent = grid.childElementCount ? '' : 'No photos have been published yet.';
  } catch (error) {
    if (generation === current) status.textContent = error.message;
  } finally {
    if (generation === current) more.disabled = false;
  }
}

async function preparePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .84));
    if (!blob || blob.size > 3 * 1024 * 1024) throw new Error('Choose a smaller photo.');
    return blob;
  } catch {
    throw new Error('Could not open or resize this image. Try a JPEG, PNG, or WebP photo.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

if (grid) {
  more.addEventListener('click', () => loadPhotos());
  if (!manager) loadPhotos();
  else {
    if (!manager.hidden) loadPhotos();
    document.addEventListener('gallery-admin-state', event => {
      if (event.detail) loadPhotos(true);
      else {
        generation++;
        grid.replaceChildren();
        more.hidden = true;
        status.textContent = '';
      }
    });
    const form = document.querySelector('#photo-upload');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const submit = form.querySelector('button');
      submit.disabled = true;
      status.textContent = 'Preparing photo…';
      try {
        const photo = await preparePhoto(form.elements.photo.files[0]);
        await request('admin/gallery', {
          method: 'POST',
          headers: { 'Content-Type': photo.type, 'X-Photo-Caption': encodeURIComponent(form.elements.caption.value) },
          body: photo,
        });
        form.reset();
        await loadPhotos(true);
        status.textContent = 'Photo published.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
  }
}
