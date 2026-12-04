const property = (name, district, price, rent) => ({ name, district, price, rent });
export const board = [
  { name: 'City Hall', type: 'start' },
  property('Foundry Row', 'industrial', 90, 20),
  property('Canal Works', 'industrial', 110, 25),
  { name: 'Market News', type: 'news' },
  property('Juniper Lane', 'garden', 120, 30),
  property('Botanic Walk', 'garden', 140, 35),
  { name: 'Central Park', type: 'park' },
  property('Lantern Market', 'market', 150, 40),
  property('Exchange Square', 'market', 170, 45),
  { name: 'City Levy', type: 'levy' },
  property('Marina Point', 'waterfront', 180, 50),
  property('Harbor Quay', 'waterfront', 200, 55),
  { name: 'Union Station', type: 'park' },
  property('Gallery Lane', 'arts', 190, 50),
  property('Opera Terrace', 'arts', 220, 60),
  { name: 'Market News', type: 'news' },
  property('Circuit Avenue', 'tech', 230, 65),
  property('Innovation Park', 'tech', 250, 70),
  { name: 'Riverside Park', type: 'park' },
  property('Civic Plaza', 'civic', 250, 70),
  property('Embassy Row', 'civic', 270, 75),
  { name: 'Market News', type: 'news' },
  property('Summit Tower', 'skyline', 290, 80),
  property('Crown Boulevard', 'skyline', 320, 90),
];

export const rounds = 12;
export const salary = 120;
export const openingCash = 700;
export const levy = 65;
const increment = 10;
const news = [
  ['An infrastructure grant pays you', 90],
  ['Emergency repairs cost you', -70],
  ['A business rebate pays you', 55],
  ['A permit renewal costs you', -40],
];
export const money = value => '$' + value.toLocaleString('en-US');
const report = (game, message) => {
  game.message = message;
  game.log.unshift(message);
};

export function newGame(humans) {
  const names = ['You', 'Harbor Group', 'Metro Capital', 'Summit Co.'];
  return {
    players: names.map((name, id) => ({
      name: humans === 1 || id >= humans ? name : 'Player ' + (id + 1),
      cpu: id >= humans, cash: openingCash, position: 0, out: false,
    })),
    owners: board.map(() => null),
    turn: 0, round: 1, phase: 'roll', dice: [1, 1], log: [],
    message: 'Roll the dice to start your first turn.',
    auction: null, winners: [],
  };
}

export function rentAt(game, index) {
  const tile = board[index];
  const owner = game.owners[index];
  const complete = owner !== null && board.every((other, i) =>
    other.district !== tile.district || game.owners[i] === owner);
  return tile.rent * (complete ? 2 : 1);
}

export function netWorth(game, id) {
  return game.players[id].cash + board.reduce((total, tile, index) =>
    total + (game.owners[index] === id ? tile.price : 0), 0);
}

function finish(game) {
  const active = game.players.map((player, id) => ({ player, id })).filter(({ player }) => !player.out);
  const top = Math.max(...active.map(({ id }) => netWorth(game, id)));
  game.winners = active.filter(({ id }) => netWorth(game, id) === top).map(({ id }) => id);
  game.phase = 'finished';
  const names = game.winners.map(id => game.players[id].name);
  report(game, names.length === 1
    ? names[0] + ' wins with ' + money(top) + ' in net worth.'
    : names.join(' and ') + ' tie with ' + money(top) + ' each.');
}

function charge(game, amount, creditor = null) {
  const player = game.players[game.turn];
  const paid = Math.min(player.cash, amount);
  player.cash -= paid;
  if (creditor !== null) game.players[creditor].cash += paid;
  if (paid === amount) return;
  player.out = true;
  game.owners.forEach((owner, index) => {
    if (owner === game.turn) game.owners[index] = creditor;
  });
  report(game, player.name + ' could only pay ' + money(paid) + ' and went bankrupt.');
  if (game.players.filter(candidate => !candidate.out).length === 1) finish(game);
}

export function roll(game, dice, random = Math.random) {
  if (game.phase !== 'roll') return;
  game.dice = dice;
  const player = game.players[game.turn];
  const destination = player.position + dice[0] + dice[1];
  if (destination >= board.length) {
    player.cash += salary;
    report(game, player.name + ' collected ' + money(salary) + ' at City Hall.');
  }
  player.position = destination % board.length;
  const tile = board[player.position];
  const owner = game.owners[player.position];
  game.phase = 'end';
  if (tile.price && owner === null) {
    game.phase = 'property';
    report(game, player.name + ' can buy ' + tile.name + ' for ' + money(tile.price) + ' or send it to auction.');
  } else if (tile.price && owner !== game.turn) {
    const rent = rentAt(game, player.position);
    report(game, player.name + ' paid ' + money(rent) + ' in rent to ' + game.players[owner].name + ' at ' + tile.name + '.');
    charge(game, rent, owner);
  } else if (tile.type === 'levy') {
    report(game, player.name + ' owes a city levy of ' + money(levy) + '.');
    charge(game, levy);
  } else if (tile.type === 'news') {
    const [headline, amount] = news[Math.floor(random() * news.length)];
    report(game, headline + ' ' + money(Math.abs(amount)) + ' (' + player.name + ').');
    if (amount > 0) player.cash += amount;
    else charge(game, -amount);
  } else {
    report(game, player.name + ' landed on ' + tile.name + '.');
  }
}

function acquire(game, id, index, price) {
  const player = game.players[id];
  player.cash -= price;
  game.owners[index] = id;
  game.phase = 'end';
  report(game, player.name + ' bought ' + board[index].name + ' for ' + money(price) + '.');
}

export function buy(game) {
  const { position, cash } = game.players[game.turn];
  if (game.phase === 'property' && cash >= board[position].price) {
    acquire(game, game.turn, position, board[position].price);
  }
}

export function startAuction(game) {
  if (game.phase !== 'property') return;
  game.phase = 'auction';
  game.auction = {
    index: game.players[game.turn].position, bidder: game.turn,
    leader: null, high: 0, passed: [],
  };
  report(game, board[game.auction.index].name + ' is up for auction.');
}

export function minimumBid(game) {
  return game.auction.high + increment;
}

export function auctionAction(game, amount) {
  if (game.phase !== 'auction') return;
  const auction = game.auction;
  if (amount === null) {
    auction.passed.push(auction.bidder);
    report(game, game.players[auction.bidder].name + ' passed.');
  } else {
    if (!Number.isSafeInteger(amount) || amount < minimumBid(game) || amount > game.players[auction.bidder].cash) return;
    auction.high = amount;
    auction.leader = auction.bidder;
    report(game, game.players[auction.bidder].name + ' bid ' + money(amount) + '.');
  }
  for (let offset = 1; offset <= game.players.length; offset++) {
    const id = (auction.bidder + offset) % game.players.length;
    if (!game.players[id].out && !auction.passed.includes(id) && id !== auction.leader) {
      auction.bidder = id;
      return;
    }
  }
  if (auction.leader === null) {
    game.phase = 'end';
    report(game, board[auction.index].name + ' received no bids.');
  } else {
    acquire(game, auction.leader, auction.index, auction.high);
  }
  game.auction = null;
}

export function endTurn(game) {
  if (game.phase !== 'end') return;
  do {
    game.turn++;
    if (game.turn === game.players.length) {
      game.turn = 0;
      game.round++;
    }
    if (game.round > rounds) {
      game.round = rounds;
      finish(game);
      return;
    }
  } while (game.players[game.turn].out);
  game.phase = 'roll';
  game.message = game.players[game.turn].name + ' to roll.';
}

export function computerOffer(game, id, index) {
  const player = game.players[id];
  const tile = board[index];
  const partner = board.some((other, i) => other.district === tile.district && game.owners[i] === id);
  return Math.min(player.cash - (partner ? 45 : 90), Math.floor(tile.price * (partner ? 1.2 : 1)));
}
