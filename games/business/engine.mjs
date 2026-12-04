const property = (name, district, price, rent) => ({ name, district, price, rent });
const service = (name, price, rent) => ({ name, price, rent, service: true });
export const board = [
  { name: 'Start', type: 'start' },
  property('Puri', 'red', 800, 100),
  property('Bhubaneswar', 'red', 900, 120),
  { name: 'Chance', type: 'chance' },
  property('Kolkata', 'red', 1000, 140),
  property('Guwahati', 'red', 1100, 160),
  property('Varanasi', 'red', 1150, 160),
  service('Metro Network', 1550, 280),
  { name: 'Income Tax', type: 'tax', fee: 350 },
  { name: 'Jail', type: 'jail' },
  property('Patna', 'gold', 1300, 170),
  property('Lucknow', 'gold', 1450, 200),
  { name: 'Community Chest', type: 'community' },
  property('Jaipur', 'gold', 1600, 230),
  property('Delhi', 'gold', 1750, 260),
  property('Amritsar', 'gold', 1850, 270),
  service('Regional Airports', 1950, 330),
  service('Highway Authority', 1600, 290),
  { name: 'Rest House', type: 'rest' },
  property('Ahmedabad', 'green', 1900, 280),
  property('Surat', 'green', 2050, 300),
  { name: 'Chance', type: 'chance' },
  property('Pune', 'green', 2200, 320),
  property('Mumbai', 'green', 2350, 350),
  property('Indore', 'green', 2400, 360),
  service('Coastal Freight', 1800, 320),
  { name: 'City Maintenance', type: 'tax', fee: 450 },
  { name: 'Club', type: 'club' },
  property('Kochi', 'blue', 2500, 380),
  property('Chennai', 'blue', 2700, 420),
  { name: 'Community Chest', type: 'community' },
  property('Hyderabad', 'blue', 2900, 460),
  property('Bengaluru', 'blue', 3100, 500),
  property('Thiruvananthapuram', 'blue', 3200, 520),
  service('Fibre Network', 1750, 310),
  service('Solar Grid', 2000, 360),
];

export const groups = {
  red: { name: 'Red', houseRent: 260, hotelRent: 1150 },
  gold: { name: 'Gold', houseRent: 180, hotelRent: 700 },
  green: { name: 'Green', houseRent: 120, hotelRent: 430 },
  blue: { name: 'Blue', houseRent: 60, hotelRent: 200 },
};
export const rounds = 20;
export const salary = 2000;
export const openingCash = 8500;
export const clubFee = 300;
const increment = 100;

export function diceEvent(type, total) {
  const even = total % 2 === 0;
  if (type === 'chance') {
    return even ? { label: 'Trade bonus', amount: total * 90 }
      : { label: 'Unexpected repairs', amount: -total * 65 };
  }
  return even ? { label: 'Community fundraiser contribution', amount: -total * 40 }
    : { label: 'Community enterprise grant', amount: total * 70 };
}

export const money = value => '₹' + value.toLocaleString('en-IN');
const report = (game, message) => {
  game.message = message;
  game.log.unshift(message);
};

export function newGame(humans) {
  const names = ['You', 'Harbor Group', 'Metro Capital', 'Summit Co.'];
  return {
    players: names.map((name, id) => ({
      name: humans === 1 || id >= humans ? name : 'Player ' + (id + 1),
      cpu: id >= humans, cash: openingCash, position: 0, out: false, skip: null,
    })),
    owners: board.map(() => null),
    levels: board.map(() => 0),
    turn: 0, round: 1, phase: 'roll', dice: [1, 1], log: [],
    message: 'Roll the dice to start your first turn.',
    auction: null, winners: [],
  };
}

export function rentAt(game, index) {
  const tile = board[index];
  if (tile.service) return tile.rent;
  const owner = game.owners[index];
  const complete = owner !== null && board.every((other, i) =>
    other.district !== tile.district || game.owners[i] === owner);
  const group = groups[tile.district];
  const level = game.levels[index];
  const bonus = level === 4 ? 3 * group.houseRent + group.hotelRent : level * group.houseRent;
  return tile.rent * (complete ? 2 : 1) + bonus;
}

export function buildingCost(index) {
  return Math.ceil(board[index].price / 100) * 50;
}

export function canBuild(game, index) {
  return game.phase === 'end' && !game.players[game.turn].out && game.owners[index] === game.turn && !board[index].service &&
    game.levels[index] < 4 && game.players[game.turn].cash >= buildingCost(index);
}

export function build(game, index) {
  if (!canBuild(game, index)) return;
  const player = game.players[game.turn];
  player.cash -= buildingCost(index);
  const level = ++game.levels[index];
  report(game, player.name + ' built a ' + (level === 4 ? 'hotel' : 'house') + ' in ' + board[index].name + '.');
}

export function netWorth(game, id) {
  return game.players[id].cash + board.reduce((total, tile, index) =>
    total + (game.owners[index] === id ? tile.price + game.levels[index] * buildingCost(index) : 0), 0);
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
    if (owner !== game.turn) return;
    game.owners[index] = creditor;
    if (creditor === null) game.levels[index] = 0;
  });
  report(game, player.name + ' could only pay ' + money(paid) + ' and went bankrupt.');
  if (game.players.filter(candidate => !candidate.out).length === 1) finish(game);
}

export function roll(game, dice) {
  if (game.phase !== 'roll') return;
  game.dice = dice;
  const player = game.players[game.turn];
  const destination = player.position + dice[0] + dice[1];
  if (destination >= board.length) {
    player.cash += salary;
    report(game, player.name + ' collected ' + money(salary) + ' at Start.');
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
  } else if (tile.type === 'tax') {
    report(game, player.name + ' owes ' + money(tile.fee) + ' for ' + tile.name + '.');
    charge(game, tile.fee);
  } else if (tile.type === 'club') {
    report(game, player.name + ' owes a Club fee of ' + money(clubFee) + '.');
    charge(game, clubFee);
  } else if (tile.type === 'chance' || tile.type === 'community') {
    const total = dice[0] + dice[1];
    const { label, amount } = diceEvent(tile.type, total);
    report(game, tile.name + ' · rolled ' + total + ' · ' + label + ' · ' +
      (amount > 0 ? '+' : '−') + money(Math.abs(amount)) + ' (' + player.name + ').');
    if (amount > 0) player.cash += amount;
    else charge(game, -amount);
  } else if (tile.type === 'jail' || tile.type === 'rest') {
    player.skip = tile.name;
    report(game, player.name + ' landed at ' + tile.name + ' and will miss the next turn.');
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
  if (game.phase !== 'end' && game.phase !== 'skip') return;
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
  const player = game.players[game.turn];
  if (player.skip) {
    game.phase = 'skip';
    report(game, player.name + ' misses this turn at ' + player.skip + '.');
    player.skip = null;
    return;
  }
  game.phase = 'roll';
  game.message = game.players[game.turn].name + ' to roll.';
}

export function computerOffer(game, id, index) {
  const player = game.players[id];
  const tile = board[index];
  const partner = !tile.service && board.some((other, i) => other.district === tile.district && game.owners[i] === id);
  return Math.min(player.cash - (partner ? 500 : 1000), Math.floor(tile.price * (partner ? 1.15 : 1)));
}

export function computerBuild(game) {
  const player = game.players[game.turn];
  const options = board.map((tile, index) => ({ index, group: groups[tile.district] }))
    .filter(({ index }) => canBuild(game, index) && player.cash - buildingCost(index) >= 1800)
    .sort((a, b) => b.group.houseRent / buildingCost(b.index) - a.group.houseRent / buildingCost(a.index));
  if (options.length) build(game, options[0].index);
}
