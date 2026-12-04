import test from 'node:test';
import assert from 'node:assert/strict';
import {
  board, newGame, roll, buy, rentAt, startAuction, auctionAction,
  minimumBid, endTurn, computerOffer, rounds,
} from './engine.mjs';

test('a local player buys a property and collects double rent for a complete district', () => {
  const game = newGame(4);
  assert.ok(game.players.every(player => !player.cpu));
  roll(game, [1, 1]);
  buy(game);
  assert.equal(game.owners[2], 0);
  assert.equal(game.players[0].cash, 590);
  game.owners[1] = 0;
  endTurn(game);
  roll(game, [1, 1]);
  assert.equal(rentAt(game, 2), 50);
  assert.equal(game.players[1].cash, 650);
  assert.equal(game.players[0].cash, 640);
});

test('auction enforces cash and minimums, rotates bidders and awards the final bid', () => {
  const game = newGame(2);
  roll(game, [1, 1]);
  startAuction(game);
  auctionAction(game, 9);
  auctionAction(game, 701);
  assert.equal(game.auction.bidder, 0);
  auctionAction(game, 90);
  assert.equal(minimumBid(game), 100);
  assert.equal(game.auction.bidder, 1);
  auctionAction(game, 100);
  auctionAction(game, null);
  auctionAction(game, null);
  assert.equal(game.auction.bidder, 0);
  auctionAction(game, null);
  assert.equal(game.owners[2], 1);
  assert.equal(game.players[1].cash, 600);
  assert.equal(game.phase, 'end');
  assert.equal(game.turn, 0);
});

test('a passed auction leaves the property available and disallows an unaffordable purchase', () => {
  const game = newGame(1);
  game.players[0].cash = 5;
  roll(game, [1, 1]);
  buy(game);
  assert.equal(game.phase, 'property');
  startAuction(game);
  for (const player of game.players) auctionAction(game, null);
  assert.equal(game.owners[2], null);
  assert.equal(game.phase, 'end');
});

test('passing City Hall pays income and a market loss can bankrupt a player', () => {
  const game = newGame(1);
  game.players[0].position = 22;
  roll(game, [1, 1]);
  assert.equal(game.players[0].position, 0);
  assert.equal(game.players[0].cash, 820);
  endTurn(game);
  game.players[1].cash = 10;
  game.owners[2] = 1;
  roll(game, [1, 2], () => .25);
  assert.equal(game.players[1].out, true);
  assert.equal(game.owners[2], null);
});

test('bankruptcy transfers property and can end the game immediately', () => {
  const game = newGame(1);
  game.players[0].cash = 5;
  game.players[2].out = game.players[3].out = true;
  game.owners[2] = 1;
  game.owners[1] = 0;
  roll(game, [1, 1]);
  assert.equal(game.owners[1], 1);
  assert.equal(game.players[1].cash, 705);
  assert.deepEqual(game.winners, [1]);
});

test('round limit scores cash plus holdings and allows ties', () => {
  const game = newGame(4);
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
      if (game.phase === 'roll') roll(game, [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)], random);
      else if (game.phase === 'property') {
        const index = game.players[game.turn].position;
        if (board[index].price <= computerOffer(game, game.turn, index)) buy(game);
        else startAuction(game);
      } else if (game.phase === 'auction') {
        const { bidder, index } = game.auction;
        const bid = minimumBid(game);
        auctionAction(game, bid <= computerOffer(game, bidder, index) ? bid : null);
      } else endTurn(game);
      assert.ok(game.players.every(player => player.cash >= 0));
      assert.ok(game.owners.every(owner => owner === null || !game.players[owner].out));
    }
    assert.equal(game.phase, 'finished');
    assert.ok(game.winners.length);
  }
});
