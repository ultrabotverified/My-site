import test from 'node:test';
import assert from 'node:assert/strict';
import {
  board, newGame, roll, buy, rentAt, startAuction, auctionAction,
  minimumBid, endTurn, computerOffer, computerBuild, rounds,
  openingCash, clubFee, salary, build, buildingCost, netWorth, diceEvent, taxDue,
  borrow, settleDebt, defaultDebt, auctionAsset, computerFinance, loanPlans, bail, payBail,
} from './engine.mjs';

function afterFirstLap(humans) {
  const game = newGame(humans);
  for (const player of game.players) player.completedLap = true;
  return game;
}

test('a local player buys a property and collects double rent for a complete district', () => {
  const game = afterFirstLap(4);
  assert.ok(game.players.every(player => !player.cpu));
  roll(game, [1, 1]);
  buy(game);
  assert.equal(game.owners[2], 0);
  assert.equal(game.players[0].cash, openingCash - 900);
  for (const index of [1, 4, 5, 6]) game.owners[index] = 0;
  endTurn(game);
  roll(game, [1, 1]);
  assert.equal(rentAt(game, 2), 240);
  assert.equal(game.players[1].cash, openingCash - 240);
  assert.equal(game.players[0].cash, openingCash - 900 + 240);
});

test('auction enforces cash and minimums, rotates bidders and awards the final bid', () => {
  const game = afterFirstLap(2);
  roll(game, [1, 1]);
  startAuction(game);
  auctionAction(game, 99);
  auctionAction(game, openingCash + 1);
  assert.equal(game.auction.bidder, 0);
  auctionAction(game, 900);
  assert.equal(minimumBid(game), 1000);
  assert.equal(game.auction.bidder, 1);
  auctionAction(game, 1000);
  auctionAction(game, null);
  auctionAction(game, null);
  assert.equal(game.auction.bidder, 0);
  auctionAction(game, null);
  assert.equal(game.owners[2], 1);
  assert.equal(game.players[1].cash, openingCash - 1000);
  assert.equal(game.phase, 'end');
  assert.equal(game.turn, 0);
});

test('a passed auction leaves the property available and disallows an unaffordable purchase', () => {
  const game = afterFirstLap(1);
  game.players[0].cash = 5;
  roll(game, [1, 1]);
  buy(game);
  assert.equal(game.phase, 'property');
  startAuction(game);
  for (const player of game.players) auctionAction(game, null);
  assert.equal(game.owners[2], null);
  assert.equal(game.phase, 'end');
});

test('passing Start pays income and an odd Chance roll can bankrupt a player', () => {
  const game = afterFirstLap(1);
  game.players[0].position = board.length - 2;
  roll(game, [1, 1]);
  assert.equal(game.players[0].position, 0);
  assert.equal(game.players[0].cash, openingCash + salary);
  endTurn(game);
  game.players[1].cash = 10;
  game.owners[2] = 1;
  roll(game, [1, 2]);
  defaultDebt(game);
  assert.equal(game.players[1].out, true);
  assert.equal(game.owners[2], null);
});

test('bankruptcy transfers property and can end the game immediately', () => {
  const game = afterFirstLap(1);
  game.players[0].cash = 5;
  game.players[2].out = game.players[3].out = true;
  game.owners[2] = 1;
  game.owners[1] = 0;
  roll(game, [1, 1]);
  defaultDebt(game);
  assert.equal(game.owners[1], 1);
  assert.equal(game.players[1].cash, openingCash + 5);
  assert.deepEqual(game.winners, [1]);
});

test('round limit scores cash plus holdings and allows ties', () => {
  const game = afterFirstLap(4);
  game.round = rounds;
  game.turn = 3;
  game.phase = 'end';
  game.owners[2] = 1;
  game.players[2].cash += board[2].price;
  endTurn(game);
  assert.equal(game.phase, 'finished');
  assert.deepEqual(game.winners, [1, 2]);
});

test('computer players complete 100 matches with consistent ownership and balances', () => {
  for (let seed = 1; seed <= 100; seed++) {
    let state = seed;
    const random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const game = newGame(1);
    for (let step = 0; step < 3000 && game.phase !== 'finished'; step++) {
      if (game.phase === 'roll' || game.phase === 'jail') roll(game, [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)]);
      else if (game.phase === 'property') {
        const index = game.players[game.turn].position;
        if (board[index].price <= computerOffer(game, game.turn, index)) buy(game);
        else startAuction(game);
      } else if (game.phase === 'auction') {
        const { bidder, index } = game.auction;
        const bid = minimumBid(game);
        auctionAction(game, bid <= computerOffer(game, bidder, index) ? bid : null);
      } else if (game.phase === 'debt') computerFinance(game);
      else {
        if (game.phase === 'end') computerBuild(game);
        endTurn(game);
      }
      assert.ok(game.players.every(player => player.cash >= 0));
      assert.ok(game.owners.every(owner => owner === null || !game.players[owner].out));
    }
    assert.equal(game.phase, 'finished');
    assert.ok(game.winners.length);
  }
});

test('the four corner spaces have distinct movement and payment effects', () => {
  const game = afterFirstLap(4);
  roll(game, [4, 5]);
  assert.equal(game.players[0].jailed, true);
  endTurn(game);
  game.players[1].position = 6;
  roll(game, [6, 6]);
  assert.equal(game.players[1].skip, 'Rest House');
  endTurn(game);
  game.players[2].position = 21;
  roll(game, [3, 3]);
  assert.equal(game.players[2].cash, openingCash - clubFee);
  endTurn(game);
  roll(game, [1, 1]);
  startAuction(game);
  for (const player of game.players) auctionAction(game, null);
  endTurn(game);
  assert.equal(game.phase, 'jail');
  roll(game, [1, 2]);
  assert.equal(game.phase, 'skip');
  endTurn(game);
  assert.equal(game.phase, 'skip');
  assert.equal(game.players[1].skip, null);
});

test('Chance and Community Chest each resolve all eleven original landing totals', () => {
  for (const type of ['chance', 'community']) {
    const outcomes = Array.from({ length: 11 }, (_, index) => diceEvent(type, index + 2));
    assert.equal(new Set(outcomes.map(outcome => outcome.label)).size, 11);
    assert.ok(outcomes.some(outcome => outcome.amount > 0));
    assert.ok(outcomes.some(outcome => outcome.amount < 0));
    assert.ok(outcomes.some(outcome => outcome.action));
  }
  const game = afterFirstLap(1);
  game.players[0].position = 3;
  roll(game, [4, 5]);
  assert.equal(game.players[0].cash, openingCash + diceEvent('community', 9).amount);
});

test('event relocations collect Start income or schedule a skipped turn', () => {
  for (const [type, dice, destination, income] of [
    ['chance', [1, 1], 'Jail', 0],
    ['community', [6, 6], 'Rest House', 0],
    ['chance', [4, 6], 'Start', salary],
  ]) {
    const game = afterFirstLap(1);
    const event = board.findIndex(tile => tile.type === type && (destination !== 'Start' || board.indexOf(tile) > 10));
    game.players[0].position = event - dice[0] - dice[1];
    roll(game, dice);
    assert.equal(board[game.players[0].position].name, destination);
    assert.equal(game.players[0].cash, openingCash + income);
    assert.equal(game.players[0].jailed, destination === 'Jail');
    assert.equal(game.players[0].skip, destination === 'Rest House' ? destination : null);
  }
});

test('income tax counts owned deeds and wealth tax charges for houses and hotels', () => {
  for (const [type, expected] of [['income', 300], ['wealth', 200]]) {
    const game = afterFirstLap(1);
    const railways = board.findIndex(tile => tile.name === 'Railways');
    game.owners[1] = game.owners[2] = game.owners[railways] = 0;
    game.levels[1] = 2;
    game.levels[2] = 4;
    assert.equal(taxDue(game, type, 1), 0);
    assert.equal(taxDue(game, type, 0), expected);
    game.players[0].position = board.findIndex(tile => tile.type === type) - 2;
    roll(game, [1, 1]);
    assert.equal(game.players[0].cash, openingCash - expected);
  }
});

test('red cities cost less and gain more developed rent than blue cities', () => {
  const game = afterFirstLap(1);
  const red = 1;
  const blue = board.findIndex(tile => tile.name === 'Bengaluru');
  game.phase = 'end';
  game.owners[red] = game.owners[blue] = 0;
  assert.ok(board[red].price < board[blue].price);
  assert.ok(rentAt(game, red) < rentAt(game, blue));
  const before = netWorth(game, 0);
  for (let i = 0; i < 4; i++) {
    build(game, red);
    build(game, blue);
    assert.ok(rentAt(game, red) - board[red].rent > rentAt(game, blue) - board[blue].rent);
  }
  assert.ok(rentAt(game, red) > rentAt(game, blue));
  assert.equal(game.players[0].cash, openingCash - 4 * (buildingCost(red) + buildingCost(blue)));
  assert.equal(netWorth(game, 0), before);
  build(game, red);
  assert.equal(game.levels[red], 4);
});

test('the expanded board has twenty cities, six services, and four evenly spaced corners', () => {
  assert.equal(board.length, 36);
  assert.equal(board.filter(tile => tile.district).length, 20);
  assert.equal(board.filter(tile => tile.service).length, 6);
  assert.deepEqual([0, 9, 18, 27].map(index => board[index].type), ['start', 'jail', 'rest', 'club']);
  const game = afterFirstLap(1);
  const metro = board.findIndex(tile => tile.name === 'Railways');
  game.players[0].position = metro - 2;
  roll(game, [1, 1]);
  buy(game);
  build(game, metro);
  assert.equal(game.levels[metro], 0);
  assert.equal(rentAt(game, metro), board[metro].rent);
});

test('loans mature after one, two, or three rounds and are deducted from net worth', () => {
  for (const plan of loanPlans) {
    const game = afterFirstLap(4);
    borrow(game, plan.cash);
    assert.equal(netWorth(game, 0), openingCash + plan.cash - plan.repayment);
    borrow(game, 1000);
    assert.equal(game.players[0].cash, openingCash + plan.cash);
    game.round = plan.rounds;
    game.turn = 3;
    game.phase = 'end';
    endTurn(game);
    assert.equal(game.phase, 'debt');
    assert.equal(game.debt.amount, plan.repayment);
    settleDebt(game);
    assert.equal(game.phase, 'roll');
    assert.equal(game.players[0].loan, null);
  }
});

test('a player can auction a developed city and repay a loan when short of cash', () => {
  const game = afterFirstLap(4);
  borrow(game, 1000);
  game.owners[1] = 0;
  game.levels[1] = 3;
  game.players[0].cash = 100;
  game.turn = 3;
  game.phase = 'end';
  endTurn(game);
  auctionAsset(game, 1);
  assert.equal(game.auction.bidder, 1);
  auctionAction(game, 1050);
  auctionAction(game, null);
  auctionAction(game, null);
  assert.equal(game.phase, 'debt');
  assert.equal(game.owners[1], 1);
  assert.equal(game.levels[1], 3);
  assert.equal(game.players[0].cash, 1150);
  settleDebt(game);
  assert.equal(game.players[0].cash, 50);
  assert.equal(game.phase, 'roll');
});

test('borrowing covers immediate rent and a failed asset auction keeps the property', () => {
  const game = afterFirstLap(4);
  game.players[0].cash = 5;
  game.owners[2] = 1;
  game.owners[1] = 0;
  roll(game, [1, 1]);
  auctionAsset(game, 1);
  for (let id = 1; id <= 3; id++) {
    assert.equal(game.auction.bidder, id);
    auctionAction(game, null);
  }
  assert.equal(game.owners[1], 0);
  borrow(game, 1000);
  settleDebt(game);
  assert.equal(game.players[0].cash, 885);
  assert.equal(game.players[1].cash, openingCash + 120);
  assert.equal(game.phase, 'end');
});

test('players can choose a target development and pay for each intermediate step', () => {
  const game = afterFirstLap(4);
  roll(game, [1, 1]);
  buy(game);
  const cash = game.players[0].cash;
  build(game, 2, 3);
  assert.equal(game.levels[2], 3);
  assert.equal(game.players[0].cash, cash - 3 * buildingCost(2));
  build(game, 2, 4);
  build(game, 2, 2);
  assert.equal(game.levels[2], 4);
  assert.equal(game.players[0].cash, cash - 4 * buildingCost(2));
});

test('each player unlocks purchases, events, and Jail only after reaching Start again', () => {
  for (const name of ['Bhubaneswar', 'Chance', 'Community Chest', 'Jail']) {
    const game = newGame(4);
    const landing = board.findIndex(tile => tile.name === name);
    game.players[0].position = landing - 2;
    roll(game, [1, 1]);
    assert.equal(game.players[0].cash, openingCash);
    assert.equal(game.players[0].jailed, false);
    assert.equal(game.players[0].position, landing);
    assert.equal(game.phase, 'end');
  }
  const exact = newGame(4);
  exact.players[0].position = board.length - 2;
  roll(exact, [1, 1]);
  assert.equal(exact.players[0].position, 0);
  assert.equal(exact.players[0].completedLap, true);
  assert.equal(exact.players[1].completedLap, false);

  const crossing = newGame(4);
  crossing.players[0].position = board.length - 1;
  roll(crossing, [1, 2]);
  assert.equal(crossing.phase, 'property');
  assert.equal(crossing.players[0].cash, openingCash + salary);
  startAuction(crossing);
  auctionAction(crossing, 100);
  assert.equal(crossing.owners[2], 0);
});

test('Jail persists after a failed roll and either doubles or bail releases the player', () => {
  for (const paid of [true, false]) {
    const game = afterFirstLap(4);
    roll(game, [4, 5]);
    assert.equal(game.players[0].jailed, true);
    assert.equal(game.phase, 'end');
    payBail(game);
    assert.equal(game.players[0].cash, openingCash);
    game.turn = 3;
    endTurn(game);
    assert.equal(game.phase, 'jail');
    roll(game, [1, 2]);
    assert.equal(game.players[0].position, 9);
    assert.equal(game.players[0].jailed, true);
    assert.equal(game.phase, 'skip');
    game.turn = 3;
    endTurn(game);
    if (paid) payBail(game);
    roll(game, paid ? [1, 3] : [2, 2]);
    assert.equal(game.players[0].position, 13);
    assert.equal(game.players[0].jailed, false);
    assert.equal(game.players[0].cash, openingCash - (paid ? bail : 0));
  }
});
