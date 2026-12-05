import { preparePhoto } from './photo-upload.mjs';

const api = '/games/business/api/';
const list = document.querySelector('#news-posts');
const status = document.querySelector('#news-status');
const more = document.querySelector('#news-more');
const form = document.querySelector('#news-form');
let next = null;
let editing = null;
let existingPhotos = 0;
let generation = 0;

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  if (className) node.className = className;
  return node;
}

async function request(path, method = 'GET', data) {
  const response = await fetch(api + path, {
    method,
    ...(data ? { body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? 'News is unavailable right now.');
  return result;
}

function resetForm() {
  editing = null;
  existingPhotos = 0;
  form.reset();
  document.querySelector('#cancel-news-edit').hidden = true;
  form.querySelector('[type=submit]').textContent = 'Save news';
}

function renderPost(post) {
  const article = element('article', '', form ? 'panel' : 'news-card');
  const date = new Date(post.created_at);
  const timestamp = element('time', date.toLocaleDateString(undefined, { dateStyle: 'long' }));
  timestamp.dateTime = date.toISOString();
  article.append(timestamp, element('h3', post.title), element('p', post.summary));
  if (post.link) {
    const url = new URL(post.link, location.origin);
    if (url.protocol === 'https:' || url.origin === location.origin) {
      const link = element('a', 'Read more');
      link.href = url.href;
      article.append(link);
    }
  }
  if (post.images?.length) {
    const gallery = element('div', '', 'news-images');
    for (const [index, image] of post.images.entries()) {
      const card = element('div', '', 'news-photo');
      const link = element('a');
      link.href = image.url;
      link.target = '_blank';
      link.rel = 'noopener';
      const thumbnail = element('img');
      thumbnail.src = image.url;
      thumbnail.alt = post.title + ' · Photo ' + (index + 1);
      thumbnail.loading = 'lazy';
      link.append(thumbnail);
      card.append(link);
      if (form) {
        const removePhoto = element('button', 'Remove photo', 'outline');
        removePhoto.addEventListener('click', async () => {
          if (!confirm('Remove this photo from the news item?')) return;
          removePhoto.disabled = true;
          try {
            await request('admin/news/' + post.id + '/images/' + image.id, 'DELETE');
            if (editing === post.id) existingPhotos--;
            await loadNews(true);
            status.textContent = 'Photo removed.';
          } catch (error) {
            status.textContent = error.message;
          } finally {
            removePhoto.disabled = false;
          }
        });
        card.append(removePhoto);
      }
      gallery.append(card);
    }
    article.append(gallery);
  }
  if (!form) return article;

  article.append(element('p', post.published ? 'Published' : 'Hidden'));
  const controls = element('div', '', 'match-actions');
  const edit = element('button', 'Edit', 'outline');
  const remove = element('button', 'Remove news', 'outline');
  controls.append(edit, remove);
  article.append(controls);
  edit.addEventListener('click', () => {
    editing = post.id;
    existingPhotos = post.images?.length ?? 0;
    form.elements.photos.value = '';
    form.elements.title.value = post.title;
    form.elements.summary.value = post.summary;
    form.elements.link.value = post.link ?? '';
    form.elements.published.checked = post.published;
    document.querySelector('#cancel-news-edit').hidden = false;
    form.querySelector('[type=submit]').textContent = 'Save changes';
    form.elements.title.focus();
  });
  remove.addEventListener('click', async () => {
    if (!confirm('Permanently remove this news item?')) return;
    remove.disabled = true;
    try {
      await request('admin/news/' + post.id, 'DELETE');
      if (editing === post.id) resetForm();
      await loadNews(true);
      status.textContent = 'News removed.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      remove.disabled = false;
    }
  });
  return article;
}

async function loadNews(reset = false) {
  if (reset) {
    generation++;
    list.replaceChildren();
    next = null;
  }
  const current = generation;
  more.disabled = true;
  try {
    const page = await request((form ? 'admin/' : '') + 'news' + (next === null ? '' : '?offset=' + next));
    if (current !== generation) return;
    list.append(...page.posts.map(renderPost));
    next = page.next;
    more.hidden = next === null;
    status.textContent = list.childElementCount ? '' : 'No news has been published yet.';
  } catch (error) {
    if (current === generation) status.textContent = error.message;
  } finally {
    if (current === generation) more.disabled = false;
  }
}

more.addEventListener('click', () => loadNews());
if (!form) loadNews();
else {
  if (!document.querySelector('#admin-dashboard').hidden) loadNews();
  document.addEventListener('site-admin-state', event => {
    if (event.detail) loadNews(true);
    else {
      generation++;
      list.replaceChildren();
      next = null;
      more.hidden = true;
      status.textContent = '';
      resetForm();
    }
  });
  document.querySelector('#cancel-news-edit').addEventListener('click', resetForm);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    const files = Array.from(form.elements.photos.files);
    if (files.length + existingPhotos > 4) {
      status.textContent = 'Choose up to four photos in total.';
      return;
    }
    const post = {
      title: form.elements.title.value, summary: form.elements.summary.value,
      link: form.elements.link.value, published: form.elements.published.checked,
    };
    button.disabled = true;
    list.inert = true;
    let saved = false;
    let attached = 0;
    try {
      const photos = [];
      for (const file of files) photos.push(await preparePhoto(file));
      const newPost = editing === null;
      const result = await request(editing ? 'admin/news/' + editing : 'admin/news', editing ? 'PATCH' : 'POST',
        newPost && photos.length ? { ...post, published: false } : post);
      saved = true;
      editing = result.id;
      for (const photo of photos) {
        const response = await fetch(api + 'admin/news/' + editing + '/images', {
          method: 'POST', headers: { 'Content-Type': photo.type }, body: photo,
        });
        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.error ?? 'Could not upload a photo.');
        }
        attached++;
      }
      if (newPost && photos.length && post.published) await request('admin/news/' + editing, 'PATCH', post);
      resetForm();
      await loadNews(true);
      status.textContent = 'News saved.';
    } catch (error) {
      if (saved) {
        existingPhotos += attached;
        form.elements.photos.value = '';
        document.querySelector('#cancel-news-edit').hidden = false;
        button.textContent = 'Save changes';
        await loadNews(true);
        status.textContent = 'The news item was saved. ' + error.message +
          ' Check the attached photos below before choosing any remaining photos.';
      } else {
        status.textContent = error.message;
      }
    } finally {
      list.inert = false;
      button.disabled = false;
    }
  });
}
