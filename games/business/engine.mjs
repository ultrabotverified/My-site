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
  service('Railways', 1550, 280),
  { name: 'Income Tax', type: 'income' },
  { name: 'Jail', type: 'jail' },
  property('Patna', 'gold', 1300, 170),
  property('Lucknow', 'gold', 1450, 200),
  { name: 'Community Chest', type: 'community' },
  property('Jaipur', 'gold', 1600, 230),
  property('Delhi', 'gold', 1750, 260),
  property('Amritsar', 'gold', 1850, 270),
  service('Airport', 1950, 330),
  service('Roadways', 1600, 290),
  { name: 'Rest House', type: 'rest' },
  property('Ahmedabad', 'green', 1900, 280),
  property('Surat', 'green', 2050, 300),
  { name: 'Chance', type: 'chance' },
  property('Pune', 'green', 2200, 320),
  property('Mumbai', 'green', 2350, 350),
  property('Indore', 'green', 2400, 360),
  service('Waterways', 1800, 320),
  { name: 'Wealth Tax', type: 'wealth' },
  { name: 'Club', type: 'club' },
  property('Kochi', 'blue', 2500, 380),
  property('Chennai', 'blue', 2700, 420),
  { name: 'Community Chest', type: 'community' },
  property('Hyderabad', 'blue', 2900, 460),
  property('Bengaluru', 'blue', 3100, 500),
  property('Thiruvananthapuram', 'blue', 3200, 520),
  service('Internet', 1750, 310),
  service('Electricity', 2000, 360),
];

export const groups = {
  red: { name: 'Red', houseRent: 260, hotelRent: 1150 },
  gold: { name: 'Gold', houseRent: 180, hotelRent: 700 },
  green: { name: 'Green', houseRent: 120, hotelRent: 430 },
  blue: { name: 'Blue', houseRent: 60, hotelRent: 200 },
};
export const rounds = 20;
export const salary = 2000;
export const loanPlans = [{ cash: 1000, rounds: 1 }, { cash: 2500, rounds: 2 }, { cash: 4000, rounds: 3 }]
  .map(plan => ({ ...plan, repayment: Math.round(plan.cash * 1.1) }));
export const openingCash = 8500;
export const clubFee = 300;
export const bail = 300;
const increment = 100;

export const taxes = { deed: 100, house: 50, hotel: 100 };

export const eventTables = {
  chance: [
    { label: 'Permit hearing', action: 'jail' },
    { label: 'Emergency repairs', amount: -200 },
    { label: 'Wholesale contract', amount: 350 },
    { label: 'Delivery cancellation', amount: -375 },
    { label: 'Trade exhibition bonus', amount: 550 },
    { label: 'Equipment replacement', amount: -450 },
    { label: 'Export incentive', amount: 700 },
    { label: 'Freight surcharge', amount: -600 },
    { label: 'New branch opening', action: 'start' },
    { label: 'Contract dispute', amount: -800 },
    { label: 'Record sales weekend', amount: 1000 },
  ],
  community: [
    { label: 'Neighborhood development grant', amount: 450 },
    { label: 'Public library contribution', amount: -150 },
    { label: 'Community festival sponsorship', amount: -220 },
    { label: 'Local enterprise award', amount: 360 },
    { label: 'Road repair contribution', amount: -320 },
    { label: 'Cooperative dividend', amount: 500 },
    { label: 'Emergency relief contribution', amount: -400 },
    { label: 'Skills training grant', amount: 650 },
    { label: 'Heritage restoration contribution', amount: -550 },
    { label: 'Clean energy rebate', amount: 780 },
    { label: 'Civic holiday', action: 'rest' },
  ],
};

export function diceEvent(type, total) {
  return eventTables[type][total - 2];
}

export function taxDue(game, type, id) {
  return game.owners.reduce((total, owner, index) => {
    if (owner !== id) return total;
    const level = game.levels[index];
    return total + (type === 'income' ? taxes.deed :
      level === 4 ? taxes.hotel : level * taxes.house);
  }, 0);
}

export const money = value => '₹' + value.toLocaleString('en-IN');
const report = (game, message) => {
  game.message = message;
  game.log.unshift(message);
};

export const playerNameLimit = 32;

export function newGame(humans, playerNames = []) {
  const names = ['You', 'Harbor Group', 'Metro Capital', 'Summit Co.'];
  return {
    players: names.map((name, id) => ({
      name: id >= humans ? name :
        (playerNames[id]?.trim().slice(0, playerNameLimit) || (humans === 1 ? name : 'Player ' + (id + 1))),
      cpu: id >= humans, cash: openingCash, position: 0, out: false, skip: null, loan: null, completedLap: false, jailed: false,
    })),
    owners: board.map(() => null),
    levels: board.map(() => 0),
    turn: 0, round: 1, phase: 'roll', dice: [1, 1], log: [],
    message: 'Roll the dice to start your first turn.',
    auction: null, debt: null, winners: [],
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

export function canBuild(game, index, target = game.levels[index] + 1) {
  const level = game.levels[index];
  return game.phase === 'end' && !game.players[game.turn].out && game.owners[index] === game.turn &&
    !board[index].service && Number.isInteger(target) && target > level && target <= 4 &&
    game.players[game.turn].cash >= (target - level) * buildingCost(index);
}

export function build(game, index, target = game.levels[index] + 1) {
  if (!canBuild(game, index, target)) return;
  const player = game.players[game.turn];
  player.cash -= (target - game.levels[index]) * buildingCost(index);
  game.levels[index] = target;
  report(game, player.name + ' developed ' + board[index].name + ' to ' +
    (target === 4 ? 'a hotel' : target + (target === 1 ? ' house' : ' houses')) + '.');
}

export function netWorth(game, id) {
  return game.players[id].cash - (game.players[id].loan?.repayment ?? 0) + board.reduce((total, tile, index) =>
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

export function canBorrow(game) {
  const player = game.players[game.turn];
  return !player.out && !player.loan && ['roll', 'jail', 'property', 'end', 'debt'].includes(game.phase);
}

export function borrow(game, principal) {
  const plan = loanPlans.find(option => option.cash === principal);
  if (!plan || !canBorrow(game)) return;
  const player = game.players[game.turn];
  player.loan = { repayment: plan.repayment, due: game.round + plan.rounds };
  player.cash += plan.cash;
  report(game, player.name + ' borrowed ' + money(plan.cash) +
    ' and owes ' + money(plan.repayment) + ' in round ' + player.loan.due + '.');
}

export function repayLoan(game) {
  const player = game.players[game.turn];
  if (!player.loan || ['auction', 'finished'].includes(game.phase) ||
      (game.debt && !game.debt.repayment) || player.cash < player.loan.repayment) return;
  player.cash -= player.loan.repayment;
  const paid = player.loan.repayment;
  player.loan = null;
  if (game.debt?.repayment) {
    game.debt = null;
    beginTurn(game);
  }
  report(game, player.name + ' repaid ' + money(paid) + ' to the bank.');
}

function charge(game, amount, creditor = null) {
  const player = game.players[game.turn];
  if (player.cash < amount) {
    game.debt = { amount, creditor, repayment: false, auctions: [] };
    game.phase = 'debt';
    report(game, player.name + ' must raise ' + money(amount - player.cash) + ' to cover the payment.');
    return;
  }
  player.cash -= amount;
  if (creditor !== null) game.players[creditor].cash += amount;
}

export function settleDebt(game) {
  if (game.phase !== 'debt') return;
  const { amount, creditor, repayment } = game.debt;
  if (game.players[game.turn].cash < amount) return;
  if (repayment) {
    repayLoan(game);
    return;
  }
  game.debt = null;
  game.phase = 'end';
  charge(game, amount, creditor);
  report(game, game.players[game.turn].name + ' settled the ' + money(amount) + ' payment.');
}

export function defaultDebt(game) {
  if (game.phase !== 'debt') return;
  const { amount, creditor } = game.debt;
  const player = game.players[game.turn];
  if (player.cash >= amount) {
    settleDebt(game);
    return;
  }
  game.debt = null;
  game.phase = 'end';
  player.loan = null;
  const paid = Math.min(player.cash, amount);
  player.cash -= paid;
  if (creditor !== null) game.players[creditor].cash += paid;
  player.out = true;
  game.owners.forEach((owner, index) => {
    if (owner !== game.turn) return;
    game.owners[index] = creditor;
    if (creditor === null) game.levels[index] = 0;
  });
  report(game, player.name + ' could only pay ' + money(paid) + ' and went bankrupt.');
  if (game.players.filter(candidate => !candidate.out).length === 1) finish(game);
}

export function payBail(game) {
  const player = game.players[game.turn];
  if (game.phase !== 'jail' || player.cash < bail) return;
  player.cash -= bail;
  player.jailed = false;
  game.phase = 'roll';
  report(game, player.name + ' paid ' + money(bail) + ' and can roll to leave Jail.');
}

export function roll(game, dice) {
  if (game.phase !== 'roll' && game.phase !== 'jail') return;
  game.dice = dice;
  const player = game.players[game.turn];
  if (game.phase === 'jail') {
    if (dice[0] !== dice[1]) {
      game.phase = 'skip';
      report(game, player.name + ' did not roll doubles and stays in Jail until their next turn.');
      return;
    }
    player.jailed = false;
    report(game, player.name + ' rolled doubles and left Jail.');
  }
  const destination = player.position + dice[0] + dice[1];
  if (destination >= board.length) {
    player.cash += salary;
    report(game, player.name + ' collected ' + money(salary) + ' at Start.' +
      (player.completedLap ? '' : ' First lap complete.'));
    player.completedLap = true;
  }
  player.position = destination % board.length;
  const tile = board[player.position];
  const owner = game.owners[player.position];
  game.phase = 'end';
  const startsAfterFirstLap = (tile.price && owner === null) ||
    ['chance', 'community', 'jail'].includes(tile.type);
  if (!player.completedLap && startsAfterFirstLap) {
    report(game, player.name + ' landed on ' + tile.name + ' during their first lap. ' +
      'Pass Start to unlock purchases, Chance, Community Chest, and Jail.');
  } else if (tile.price && owner === null) {
    game.phase = 'property';
    report(game, player.name + ' can buy ' + tile.name + ' for ' + money(tile.price) + ' or send it to auction.');
  } else if (tile.price && owner !== game.turn) {
    const rent = rentAt(game, player.position);
    report(game, player.name + ' paid ' + money(rent) + ' in rent to ' + game.players[owner].name + ' at ' + tile.name + '.');
    charge(game, rent, owner);
  } else if (tile.type === 'income' || tile.type === 'wealth') {
    const amount = taxDue(game, tile.type, game.turn);
    report(game, player.name + ' owes ' + money(amount) + ' for ' + tile.name + '.');
    charge(game, amount);
  } else if (tile.type === 'club') {
    report(game, player.name + ' owes a Club fee of ' + money(clubFee) + '.');
    charge(game, clubFee);
  } else if (tile.type === 'chance' || tile.type === 'community') {
    const total = dice[0] + dice[1];
    const { label, amount, action } = diceEvent(tile.type, total);
    const heading = tile.name + ' · rolled ' + total + ' · ' + label + ' · ';
    if (action) {
      player.position = board.findIndex(space => space.type === action);
      if (action === 'start') {
        player.cash += salary;
        report(game, heading + player.name + ' advances to Start and collects ' + money(salary) + '.');
      } else {
        if (action === 'jail') {
          player.jailed = true;
          report(game, heading + player.name + ' goes to Jail. Pay ' + money(bail) + ' or roll doubles next turn.');
        } else {
          player.skip = board[player.position].name;
          report(game, heading + player.name + ' goes to ' + player.skip + ' and misses the next turn.');
        }
      }
    } else {
      report(game, heading + (amount > 0 ? '+' : '−') + money(Math.abs(amount)) + ' (' + player.name + ').');
      if (amount > 0) player.cash += amount;
      else charge(game, -amount);
    }
  } else if (tile.type === 'jail') {
    player.jailed = true;
    report(game, player.name + ' entered Jail. Pay ' + money(bail) + ' or roll doubles next turn.');
  } else if (tile.type === 'rest') {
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
  openAuction(game, game.players[game.turn].position, null, 'end');
}

export function saleAssets(game) {
  const player = game.players[game.turn];
  if (player.out || !['roll', 'jail', 'property', 'end', 'debt'].includes(game.phase) ||
      !game.players.some((_, id) => id !== game.turn && canBid(game, id))) return [];
  return board.flatMap((tile, index) => game.owners[index] === game.turn &&
    !game.debt?.auctions.includes(index) ? [index] : []);
}

export function auctionAsset(game, index) {
  if (!saleAssets(game).includes(index)) return;
  game.debt?.auctions.push(index);
  openAuction(game, index, game.turn, game.phase);
}

function canBid(game, id) {
  return !game.players[id].out && game.players[id].completedLap;
}

function openAuction(game, index, seller, resume) {
  const bidder = game.players.findIndex((_, id) => canBid(game, id) && id > game.turn);
  game.auction = {
    index, bidder: seller === null ? game.turn : (bidder >= 0 ? bidder :
      game.players.findIndex((_, id) => id !== seller && canBid(game, id))),
    leader: null, high: 0, passed: [], seller, resume,
  };
  game.phase = 'auction';
  report(game, board[index].name + ' is up for auction.');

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
    if (id !== auction.seller && canBid(game, id) && !auction.passed.includes(id) && id !== auction.leader) {
      auction.bidder = id;
      return;
    }
  }
  game.phase = auction.resume;
  if (auction.leader === null) {
    report(game, board[auction.index].name + ' received no bids.');
  } else if (auction.seller === null) {
    acquire(game, auction.leader, auction.index, auction.high);
  } else {
    game.players[auction.leader].cash -= auction.high;
    game.players[auction.seller].cash += auction.high;
    game.owners[auction.index] = auction.leader;
    report(game, game.players[auction.leader].name + ' bought ' + board[auction.index].name +
      ' from ' + game.players[auction.seller].name + ' for ' + money(auction.high) + '.');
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
  if (player.loan?.due <= game.round) {
    game.debt = { amount: player.loan.repayment, creditor: null, repayment: true, auctions: [] };
    game.phase = 'debt';
    report(game, player.name + ' owes the bank ' + money(player.loan.repayment) + ' before playing this round.');
    return;
  }
  beginTurn(game);
}

function beginTurn(game) {
  const player = game.players[game.turn];
  if (player.skip) {
    game.phase = 'skip';
    report(game, player.name + ' misses this turn at ' + player.skip + '.');
    player.skip = null;
    return;
  }
  if (player.jailed) {
    game.phase = 'jail';
    game.message = player.name + ' can pay ' + money(bail) + ' or roll for doubles to leave Jail.';
  } else {
    game.phase = 'roll';
    game.message = player.name + ' to roll.';
  }
}

export function computerOffer(game, id, index) {
  const player = game.players[id];
  const tile = board[index];
  const partner = !tile.service && board.some((other, i) => other.district === tile.district && game.owners[i] === id);
  const improvements = game.levels[index] * buildingCost(index);
  return Math.min(player.cash - (partner ? 500 : 1000), Math.floor((tile.price + improvements) * (partner ? 1.15 : 1)));
}

export function computerBuild(game) {
  const player = game.players[game.turn];
  const options = board.map((tile, index) => ({ index, group: groups[tile.district] }))
    .filter(({ index }) => canBuild(game, index) && player.cash - buildingCost(index) >= 1800)
    .sort((a, b) => b.group.houseRent / buildingCost(b.index) - a.group.houseRent / buildingCost(a.index));
  if (options.length) build(game, options[0].index);
}

export function computerFinance(game) {
  const player = game.players[game.turn];
  const shortage = game.debt.amount - player.cash;
  const loan = loanPlans.find(plan => plan.cash >= shortage) ?? loanPlans.at(-1);
  const [asset] = saleAssets(game);
  if (shortage <= 0) settleDebt(game);
  else if (canBorrow(game) && loan.cash >= shortage) borrow(game, loan.cash);
  else if (asset !== undefined) auctionAsset(game, asset);
  else defaultDebt(game);
}
