import {
  board, rounds, money, newGame, rentAt, roll, buy, startAuction,
  minimumBid, auctionAction, endTurn, computerOffer, clubFee, salary, netWorth,
  buildingCost, canBuild, build, computerBuild, groups, eventTables, taxes, taxDue,
  loanPlans, canBorrow, borrow, repayLoan, saleAssets, auctionAsset, settleDebt, defaultDebt, computerFinance, bail, payBail, playerNameLimit,
} from './engine.mjs';
import { cityArt } from './city-art.mjs';

const $ = id => document.getElementById(id);
const colors = ['#69e1bd', '#ffae76', '#c3a6ff', '#7ab8ff'];
const diceFaces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const symbols = { start: '◆', chance: '✦', community: '▣', jail: '▥', rest: '✿', club: '♣', income: '▤', wealth: '▤' };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const setup = $('setup');
const rules = $('rules');
let game = newGame(1);
let rolling = false;
let rollTimer;
let animation;
let computerTimer;
let inspected = null;
let movingTo = null;
let shareMatch = false;
let matchPublication = null;

async function publishMatch() {
  const current = matchPublication;
  if (!current || current.state === 'saving' || current.state === 'saved') return;
  current.state = 'saving';
  renderActions();
  try {
    const response = await fetch('./api/matches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(current.result),
    });
    if (!response.ok) throw new Error('Unable to save match.');
    current.state = 'saved';
  } catch {
    current.state = 'failed';
  }
  if (matchPublication === current) renderActions();
}

function node(tag, className, content) {
  const element = document.createElement(tag);
  element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function coordinates(index) {
  const edge = board.length / 4;
  const side = Math.floor(index / edge);
  const offset = index % edge;
  return [[1, 1 + offset], [1 + offset, edge + 1],
    [edge + 1, edge + 1 - offset], [edge + 1 - offset, 1]][side];
}

const tiles = board.map((tile, index) => {
  const button = node('button', 'tile ' + (tile.district ?? (tile.service ? 'service' : tile.type)));
  button.type = 'button';
  button.title = tile.name;
  [button.style.gridRow, button.style.gridColumn] = coordinates(index);
  const title = node('span', 'tile-name');
  for (const [index, word] of tile.name.split(' ').entries()) {
    if (index > 0) title.append(' ');
    title.append(node('span', 'tile-word', word));
  }
  const meta = node('span', 'tile-meta', tile.price ? money(tile.price) : symbols[tile.type]);
  const tokens = node('span', 'tokens');
  const buildings = node('span', 'buildings');
  buildings.setAttribute('aria-hidden', 'true');
  button.append(title);
  if (tile.price) button.append(cityArt(tile));
  button.append(meta, tokens, buildings);
  button.addEventListener('click', () => {
    inspected = index;
    describeTile();
  });
  $('board').append(button);
  return { button, title, meta, tokens, buildings };
});

// Keep complete words inside the available tile width at every board size.
const fitTileNames = () => {
  for (const { title } of tiles) {
    const available = title.clientWidth - 2;
    for (const word of title.children) {
      word.style.setProperty('--word-scale', Math.min(1, available / word.offsetWidth));
    }
  }
};
new ResizeObserver(fitTileNames).observe($('board'));

function describeTile() {
  if (inspected === null) {
    $('tile-detail').textContent = 'Select a space to see its property details.';
    return;
  }
  const tile = board[inspected];
  const owner = game.owners[inspected];
  const effects = {
    start: 'Collect ' + money(salary) + ' when you pass or land here.',
    chance: 'Find your landing total in the Chance list inside the board.',
    community: 'Find your landing total in the Community Chest list inside the board.',
    jail: 'After your first lap, landing here sends you to Jail. On a later turn, pay ' + money(bail) + ' or roll doubles to leave.', rest: 'Take a break and miss your next turn.',
    club: 'Pay a ' + money(clubFee) + ' entry fee.',
    income: 'Pay ' + money(taxes.deed) + ' for each owned city or service.',
    wealth: 'Pay ' + money(taxes.house) + ' per house and ' + money(taxes.hotel) + ' per hotel.',
  };
  const detail = $('tile-detail');
  const level = game.levels[inspected];
  const group = groups[tile.district];
  const text = tile.name + ' · ' + (tile.price
    ? (owner === null ? 'Unowned · ' + money(tile.price) : 'Owned by ' + game.players[owner].name) +
      ' · ' + money(rentAt(game, inspected)) + ' rent' +
      (tile.service ? ' · Service' :
        (level === 4 ? ' · Hotel' : ' · ' + level + (level === 1 ? ' house' : ' houses')) +
        ' · ' + group.name + ' group')
    : effects[tile.type] + (tile.type === 'income' || tile.type === 'wealth'
      ? ' Current player owes ' + money(taxDue(game, tile.type, game.turn)) + ' here.' : ''));
  detail.replaceChildren();
  if (tile.price) detail.append(cityArt(tile));
  const summary = node('div', 'deed-summary');
  summary.append(node('span', '', text));
  if (group) summary.append(node('small', '', 'Build for ' + money(buildingCost(inspected)) +
    ' per step · Each house adds ' + money(group.houseRent) + ' rent · Hotel adds another ' +
    money(group.hotelRent)));
  detail.append(summary);
}

function renderBoard() {
  board.forEach((tile, index) => {
    const { button, meta, tokens, buildings } = tiles[index];
    const owner = game.owners[index];
    const positionOf = (player, id) => id === game.turn && movingTo !== null ? movingTo : player.position;
    const present = game.players.flatMap((player, id) => positionOf(player, id) === index && !player.out ? [id] : []);
    button.classList.toggle('current', positionOf(game.players[game.turn], game.turn) === index && game.phase !== 'finished');
    button.style.setProperty('--owner', owner === null ? 'transparent' : colors[owner]);
    const level = game.levels[index];
    if (tile.price) meta.textContent = owner === null ? money(tile.price) : money(rentAt(game, index));
    buildings.replaceChildren();
    if (level && owner !== null) {
      buildings.style.setProperty('--building-color', colors[owner]);
      for (let count = 0; count < (level === 4 ? 1 : level); count++) {
        buildings.append(node('span', level === 4 ? 'hotel-marker' : 'house-marker', level === 4 ? 'H' : ''));
      }
      buildings.append(node('span', 'building-owner', String(owner + 1)));
    }
    tokens.replaceChildren(...present.map(id => {
      const token = node('span', 'token', String(id + 1));
      token.style.background = colors[id];
      token.dataset.player = id;
      token.setAttribute('aria-hidden', 'true');
      return token;
    }));
    button.setAttribute('aria-label', [tile.name,
      tile.price && (owner === null ? money(tile.price) : 'owned by ' + game.players[owner].name),
      level ? (level === 4 ? 'hotel' : level + (level === 1 ? ' house' : ' houses')) : '',
      present.length && present.map(id => game.players[id].name).join(', '),
    ].filter(Boolean).join(', '));
  });
  describeTile();
}

function renderPlayers() {
  $('players').replaceChildren(...game.players.map((player, id) => {
    const row = node('li', 'player');
    if (game.phase !== 'finished' && actingId() === id) row.classList.add('active');
    const token = node('span', 'player-token', String(id + 1));
    token.style.background = colors[id];
    const details = node('div', 'player-details');
    const properties = game.owners.filter(owner => owner === id).length;
    details.append(node('strong', '', player.name), node('small', '', player.out ? 'Bankrupt' :
      (player.cpu ? 'CPU' : 'Local') + ' · ' + properties + (properties === 1 ? ' property' : ' properties')));
    if (!player.out && (!player.completedLap || player.jailed)) {
      details.append(node('small', '', player.jailed ? 'In Jail' : 'First lap'));
    }
    if (player.loan) details.append(node('small', '', 'Owes ' + money(player.loan.repayment) + ' in round ' + player.loan.due));
    row.append(token, details, node('strong', 'balance', money(game.phase === 'finished' ? netWorth(game, id) : player.cash)));
    return row;
  }));
}

function actingId() {
  return game.phase === 'auction' ? game.auction.bidder : game.turn;
}

function control(label, style, handler, disabled = false) {
  const button = node('button', style, label);
  button.type = 'button';
  button.disabled = disabled;
  button.addEventListener('click', () => {
    handler();
    render();
    if (!rolling) $('actions').querySelector('button:not(:disabled), input:not(:disabled)')?.focus({ preventScroll: true });
  });
  return button;
}

function renderActions() {
  const actions = $('actions');
  actions.replaceChildren();
  const player = game.players[actingId()];
  if (game.phase === 'finished') {
    actions.append(control('Play again', 'primary', openSetup));
    if (matchPublication?.state === 'saved') {
      const link = node('a', 'outline page-link', 'View match history');
      link.href = './history/';
      actions.append(link);
    } else if (matchPublication?.state === 'saving') {
      actions.append(node('p', 'waiting', 'Saving match…'));
    } else if (matchPublication) {
      if (matchPublication.state === 'failed') actions.append(node('p', 'waiting', 'Could not save the match.'));
      actions.append(control(matchPublication.state === 'failed' ? 'Retry saving' : 'Share match', 'outline', publishMatch));
    }
  } else if (rolling || player.cpu) {
    actions.append(node('p', 'waiting', rolling ? (movingTo === null ? 'Rolling dice…' : 'Moving around the board…') : player.name + ' is taking its turn…'));
  } else if (game.phase === 'roll') {
    actions.append(control('Roll dice', 'primary', animateRoll));
  } else if (game.phase === 'jail') {
    actions.append(
      control('Pay ' + money(bail) + ' bail', 'primary', () => payBail(game), player.cash < bail),
      control('Roll for doubles', 'outline', animateRoll),
    );
  } else if (game.phase === 'property') {
    const price = board[player.position].price;
    actions.append(
      control('Buy for ' + money(price), 'primary', () => buy(game), player.cash < price),
      control('Start auction', 'outline', () => startAuction(game)),
    );
  } else if (game.phase === 'debt') {
    actions.append(control(game.debt.repayment ? 'Repay bank' : 'Settle payment', 'primary',
      () => settleDebt(game), player.cash < game.debt.amount));
  } else if (game.phase === 'auction') {
    const min = minimumBid(game);
    const auction = game.auction;
    const form = node('form', 'bid-form');
    const label = node('label', '', 'Your bid (₹)');
    label.htmlFor = 'bid';
    const input = node('input', '');
    Object.assign(input, { id: 'bid', type: 'number', min, max: player.cash, required: true,
      value: min, disabled: player.cash < min });
    const submit = node('button', 'primary', 'Bid');
    submit.disabled = input.disabled;
    form.append(label, input, submit);
    form.addEventListener('submit', event => {
      event.preventDefault();
      auctionAction(game, input.valueAsNumber);
      render();
      $('actions').querySelector('input:not(:disabled), button:not(:disabled)')?.focus({ preventScroll: true });
    });
    actions.append(node('p', 'auction-summary', auction.leader === null ? 'Opening bid ' + money(min) :
      game.players[auction.leader].name + ' leads at ' + money(auction.high) + ' · minimum ' + money(min)),
    form, control('Pass', 'outline', () => auctionAction(game, null)));
  } else {
    const buildable = board.flatMap((tile, index) => canBuild(game, index) ? [index] : []);
    if (buildable.length) {
      const form = node('form', 'build-form');
      const picker = node('select', '');
      picker.setAttribute('aria-label', 'City to develop');
      for (const index of buildable) {
        const level = game.levels[index];
        for (let target = level + 1; canBuild(game, index, target); target++) {
          const option = node('option', '', board[index].name + ' · ' +
            (target === 4 ? 'Hotel' : target + (target === 1 ? ' house' : ' houses')) +
            ' · ' + money((target - level) * buildingCost(index)));
          option.value = index + ':' + target;
          picker.append(option);
        }
      }
      if (buildable.includes(inspected)) picker.value = inspected + ':' + (game.levels[inspected] + 1);
      form.append(picker, control('Build', 'outline', () => {
        const [index, target] = picker.value.split(':').map(Number);
        inspected = index;
        build(game, index, target);
      }));
      actions.append(form);
    }
    actions.append(control('End turn', 'primary', () => endTurn(game)));
  }
}

function renderBank() {
  const actions = $('bank-actions');
  actions.replaceChildren();
  const player = game.players[game.turn];
  if (game.phase === 'finished') return;
  const available = !rolling && !player.cpu && game.phase !== 'auction' && !player.out;
  const loan = player.loan;
  if (loan) {
    actions.append(node('p', '', player.name + ' owes ' + money(loan.repayment) + ' in round ' + loan.due + '.'));
    if (available && game.phase !== 'debt') {
      actions.append(control('Repay early', 'outline', () => repayLoan(game), player.cash < loan.repayment));
    }
  }
  if (game.phase === 'debt') {
    actions.append(node('p', 'bank-due', 'Due now ' + money(game.debt.amount) + ' · Cash ' + money(player.cash)));
  }
  if (!available) return;
  if (canBorrow(game)) {
    const choices = node('div', 'bank-form');
    const picker = node('select', '');
    picker.setAttribute('aria-label', 'Loan amount and term');
    for (const plan of loanPlans) {
      const option = node('option', '', money(plan.cash) + ' · ' + plan.rounds +
        (plan.rounds === 1 ? ' round' : ' rounds') + ' · repay ' + money(plan.repayment));
      option.value = plan.cash;
      picker.append(option);
    }
    choices.append(picker, control('Borrow', 'outline', () => borrow(game, Number(picker.value))));
    actions.append(choices);
  }
  const assets = saleAssets(game);
  if (assets.length) {
    const choices = node('div', 'bank-form');
    const picker = node('select', '');
    picker.setAttribute('aria-label', 'Asset to auction');
    for (const index of assets) {
      const option = node('option', '', board[index].name);
      option.value = index;
      picker.append(option);
    }
    choices.append(picker, control('Auction asset', 'outline', () => auctionAsset(game, Number(picker.value))));
    actions.append(choices);
  }
  if (game.phase === 'debt' && player.cash < game.debt.amount) {
    actions.append(control('Declare bankruptcy', 'quiet', () => defaultDebt(game)));
  }
}

function render() {
  if (game.phase === 'finished' && !matchPublication) {
    matchPublication = {
      state: 'ready',
      result: {
        id: crypto.randomUUID(),
        players: game.players.map((player, id) => ({ name: player.name, cpu: player.cpu, netWorth: netWorth(game, id) })),
        winners: game.winners,
      },
    };
    if (shareMatch) publishMatch();
  }
  $('round').textContent = 'Round ' + game.round + ' / ' + rounds;
  const player = game.players[actingId()];
  $('turn-title').textContent = game.phase === 'finished' ? 'Final standings' :
    game.phase === 'auction' ? 'Auction · ' + player.name : player.name + ' · Turn';
  $('message').textContent = game.phase === 'auction'
    ? board[game.auction.index].name + (game.auction.seller === null ? '' :
      ' · Seller ' + game.players[game.auction.seller].name) + ' · ' + money(player.cash) + ' available'
    : game.message;
  renderBoard();
  renderPlayers();
  renderActions();
  renderBank();
  const events = game.log.length ? game.log.slice(0, 7) : ['Your game activity will appear here.'];
  $('activity').replaceChildren(...events.map(event => node('li', '', event)));
  scheduleComputer();
}

const randomDice = () => Array.from({ length: 2 }, () => 1 + Math.floor(Math.random() * 6));

function showDice(dice) {
  Array.from($('dice').children).forEach((face, index) => {
    face.textContent = diceFaces[dice[index] - 1];
  });
}

function animateRoll() {
  if (rolling || !['roll', 'jail'].includes(game.phase)) return;
  const result = randomDice();
  const human = !game.players[game.turn].cpu;
  rolling = true;
  const total = result[0] + result[1];
  const finishRoll = () => {
    movingTo = null;
    rolling = false;
    roll(game, result);
    inspected = game.players[game.turn].position;
    render();
    if (human && !document.querySelector('dialog[open]')) {
      $('actions').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    }
  };
  if (!reducedMotion.matches) {
    $('dice').classList.add('rolling');
    showDice(randomDice());
    animation = setInterval(() => showDice(randomDice()), 85);
  }
  rollTimer = setTimeout(() => {
    clearInterval(animation);
    $('dice').classList.remove('rolling');
    showDice(result);
    $('dice').setAttribute('aria-label', 'Dice showing ' + result.join(' and '));
    $('roll-total').textContent = 'Rolled ' + total;
    if (reducedMotion.matches || (game.phase === 'jail' && result[0] !== result[1])) {
      finishRoll();
      return;
    }
    const start = game.players[game.turn].position;
    let step = 0;
    const move = () => {
      const selector = '#board .token[data-player="' + game.turn + '"]';
      const previous = document.querySelector(selector)?.getBoundingClientRect();
      movingTo = (start + ++step) % board.length;
      renderBoard();
      const token = document.querySelector(selector);
      if (previous && token) {
        const next = token.getBoundingClientRect();
        token.animate([
          { transform: 'translate(' + (previous.x - next.x) + 'px, ' + (previous.y - next.y) + 'px)' },
          { transform: 'translate(0, 0)' },
        ], { duration: 112, easing: 'ease-out' });
      }
      if (step === 1) renderActions();
      rollTimer = setTimeout(step === total ? finishRoll : move, 125);
    };
    move();
  }, reducedMotion.matches ? 0 : 620);
}

function scheduleComputer() {
  clearTimeout(computerTimer);
  const id = actingId();
  if (rolling || game.phase === 'finished' || !game.players[id].cpu || document.querySelector('dialog[open]')) return;
  computerTimer = setTimeout(() => {
    if (game.phase === 'roll') animateRoll();
    else if (game.phase === 'jail') {
      if (game.players[id].cash >= bail + 1200) payBail(game);
      else animateRoll();
    } else if (game.phase === 'property') {
      const index = game.players[id].position;
      if (board[index].price <= computerOffer(game, id, index)) buy(game);
      else startAuction(game);
    } else if (game.phase === 'auction') {
      const bid = minimumBid(game);
      auctionAction(game, bid <= computerOffer(game, id, game.auction.index) ? bid : null);
    } else if (game.phase === 'debt') computerFinance(game);
    else {
      if (game.phase === 'end') computerBuild(game);
      endTurn(game);
    }
    render();
  }, reducedMotion.matches ? 150 : 550);
}

const humanCount = $('humans');
let setupChoices = { humans: 1, names: [] };
const nameFields = game.players.map((_, id) => {
  const wrapper = node('div', 'player-name-field');
  const input = node('input', '');
  input.id = 'human-name-' + id;
  input.type = 'text';
  input.maxLength = playerNameLimit;
  const label = node('label', '', 'Player ' + (id + 1) + ' name');
  label.htmlFor = input.id;
  wrapper.append(label, input);
  $('player-name-fields').append(wrapper);
  return { wrapper, input };
});

function updateNameFields() {
  const count = Number(humanCount.value);
  nameFields.forEach(({ wrapper, input }, id) => {
    wrapper.hidden = id >= count;
    input.disabled = wrapper.hidden;
    input.placeholder = count === 1 ? 'You' : 'Player ' + (id + 1);
  });
}

humanCount.addEventListener('change', updateNameFields);

function openSetup() {
  humanCount.value = setupChoices.humans;
  $('share-match').checked = shareMatch;
  nameFields.forEach(({ input }, id) => { input.value = setupChoices.names[id] ?? ''; });
  updateNameFields();
  setup.showModal();
  scheduleComputer();
}

$('new-button').addEventListener('click', openSetup);
$('rules-button').addEventListener('click', () => {
  rules.showModal();
  scheduleComputer();
});
for (const [parity, remainder] of [['even', 0], ['odd', 1]]) {
  const panel = $(parity + '-events');
  for (const [type, events] of Object.entries(eventTables)) {
    const name = type === 'chance' ? 'Chance' : 'Community Chest';
    const group = node('div', 'board-event-group');
    group.append(node('h3', '', name));
    const list = node('ul', '');
    list.tabIndex = 0;
    list.setAttribute('aria-label', name + ' outcomes for ' + parity + ' sums');
    events.forEach(({ label, amount, action }, index) => {
      const total = index + 2;
      if (total % 2 !== remainder) return;
      const effect = action
        ? (action === 'start' ? 'Start +' + money(salary) :
          board.find(tile => tile.type === action).name + (action === 'jail' ? ' · Detained' : ' · Skip turn'))
        : (amount > 0 ? '+' : '−') + money(Math.abs(amount));
      const row = node('li', '');
      row.append(node('strong', '', total), node('span', 'event-name', label), node('b', '', effect));
      list.append(row);
    });
    group.append(list);
    panel.append(group);
  }
}

for (const [type, events] of Object.entries(eventTables)) {
  const outcomes = events.map(({ label, amount, action }, index) => {
    const destination = action && board.find(tile => tile.type === action).name;
    const effect = action
      ? (action === 'start' ? 'Advance to Start and collect ' + money(salary) : 'Go to ' + destination + (action === 'jail' ? ', then pay bail or roll doubles on a later turn' : ' and miss a turn'))
      : (amount > 0 ? 'Collect ' : 'Pay ') + money(Math.abs(amount));
    return node('li', '', (index + 2) + ' · ' + label + ' · ' + effect);
  });
  $(type + '-outcomes').append(...outcomes);
}

for (const dialog of [setup, rules]) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', scheduleComputer);
}
$('setup-form').addEventListener('submit', event => {
  event.preventDefault();
  clearTimeout(rollTimer);
  clearInterval(animation);
  rolling = false;
  movingTo = null;
  inspected = null;
  const humans = Number(humanCount.value);
  const names = nameFields.slice(0, humans).map(({ input }) => input.value.trim());
  setupChoices = { humans, names };
  shareMatch = $('share-match').checked;
  matchPublication = null;
  game = newGame(humans, names);
  $('dice').classList.remove('rolling');
  showDice(game.dice);
  $('dice').setAttribute('aria-label', 'Dice showing 1 and 1');
  $('roll-total').textContent = 'Ready to roll';
  setup.close();
  render();
  $('actions').querySelector('button').focus({ preventScroll: true });
});

render();
