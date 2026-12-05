import { money } from './engine.mjs';

const admin = document.body.hasAttribute('data-admin');
const status = document.querySelector('#history-status');
const matches = document.querySelector('#matches');
const more = document.querySelector('#more-matches');
const login = document.querySelector('#admin-login');
const signOut = document.querySelector('#sign-out');
const adminStatus = document.querySelector('#admin-status');
const dashboard = document.querySelector('#admin-dashboard');
let next = null;
let settingUp = false;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function api(path, method = 'GET', body) {
  const response = await fetch('/games/business/api/' + path, {
    method, ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? 'Match history is unavailable right now.');
  return result;
}

function renderMatch(match) {
  const article = element('article', undefined, 'panel match-card');
  const winners = match.winners.map(id => match.players[id].name).join(' and ');
  article.append(element('h2', (match.winners.length > 1 ? 'Tie: ' : 'Winner: ') + winners),
    element('p', new Date(match.finishedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })));
  const roster = element('ul', undefined, 'match-roster');
  match.players.forEach((player, id) => {
    const row = element('li');
    row.append(element('span', (id + 1) + '. ' + player.name + (player.cpu ? ' · CPU' : '')),
      element('strong', money(player.netWorth)));
    roster.append(row);
  });
  article.append(roster);
  if (!admin) return article;

  const form = element('form', undefined, 'match-edit');
  const names = match.players.map((player, id) => {
    const label = element('label', 'Player ' + (id + 1) + ' name');
    const input = element('input');
    Object.assign(input, { value: player.name, required: true, maxLength: 32 });
    label.append(input);
    form.append(label);
    return input;
  });
  const visibility = element('label', undefined, 'check-label');
  const visible = element('input');
  Object.assign(visible, { type: 'checkbox', checked: match.visible });
  visibility.append(visible, ' Show in public history');
  const save = element('button', 'Save changes', 'primary');
  const feedback = element('p');
  feedback.setAttribute('role', 'status');
  form.append(visibility, save, feedback);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    save.disabled = true;
    try {
      const updated = names.map(input => input.value.trim());
      await api('admin/matches/' + match.id, 'PATCH', { names: updated, visible: visible.checked });
      match.players.forEach((player, id) => { player.name = updated[id]; });
      match.visible = visible.checked;
      const replacement = renderMatch(match);
      replacement.querySelector('[role="status"]').textContent = 'Saved.';
      article.replaceWith(replacement);
      replacement.querySelector('button').focus();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      save.disabled = false;
    }
  });
  article.append(form);
  return article;
}

async function loadMatches() {
  more.disabled = true;
  try {
    const query = next ? '?before=' + encodeURIComponent(next) : '';
    const page = await api((admin ? 'admin/' : '') + 'matches' + query);
    matches.append(...page.matches.map(renderMatch));
    next = page.next;
    more.hidden = !next;
    status.textContent = matches.childElementCount ? '' : 'No shared matches yet.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    more.disabled = false;
  }
}
more.addEventListener('click', loadMatches);

async function loadAdmin() {
  try {
    const state = await api('admin/state');
    settingUp = state.setupRequired;
    login.hidden = state.authenticated || (settingUp && !state.setupAvailable);
    dashboard.hidden = !state.authenticated;
    adminStatus.textContent = '';
    document.querySelector('#gallery-manager').hidden = !state.authenticated;
    document.dispatchEvent(new CustomEvent('gallery-admin-state', { detail: state.authenticated }));
    if (state.authenticated) {
      await loadMatches();
      return;
    }
    document.querySelector('#setup-code').hidden = !settingUp;
    login.elements.token.required = settingUp;
    login.elements.password.autocomplete = settingUp ? 'new-password' : 'current-password';
    login.elements.password.minLength = settingUp ? 12 : 0;
    login.querySelector('button').textContent = settingUp ? 'Set password' : 'Sign in';
    adminStatus.textContent = settingUp && !state.setupAvailable ? 'Admin setup is unavailable.' :
      settingUp ? 'Enter your one-time setup code and choose a private password.' : 'Enter your admin password.';
  } catch (error) {
    adminStatus.textContent = error.message;
  }
}

if (admin) {
  login.addEventListener('submit', async event => {
    event.preventDefault();
    const button = login.querySelector('button');
    button.disabled = true;
    try {
      await api('admin/' + (settingUp ? 'setup' : 'login'), 'POST', {
        password: login.elements.password.value, token: login.elements.token.value,
      });
      login.reset();
      await loadAdmin();
    } catch (error) {
      adminStatus.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
  signOut.addEventListener('click', async () => {
    try {
      await api('admin/logout', 'POST');
      matches.replaceChildren();
      next = null;
      more.hidden = true;
      await loadAdmin();
    } catch (error) {
      adminStatus.textContent = error.message;
    }
  });
  loadAdmin();
} else {
  loadMatches();
}
