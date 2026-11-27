import test from 'node:test';
import assert from 'node:assert/strict';
import { createEvents } from '../src/events.js';
import { Game } from '../src/game.js';
import { SECTORS } from '../src/config.js';
import { constrained, createPaidBlock, createBonus, revealBonus, landingRotation } from '../src/rules.js';

const cashIndex = value => SECTORS.findIndex(sector => sector.type === 'cash' && sector.value === value);
const zeroIndex = cashIndex(0);
const freeIndex = SECTORS.findIndex(sector => sector.type === 'free');
const bonusIndex = SECTORS.findIndex(sector => sector.type === 'bonus');

function seededRandom(seed = 42) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function setup(outcomes = []) {
  const events = createEvents();
  const game = new Game(events, seededRandom());
  events.emit('ready');
  game.forced = [...outcomes];
  return { game, events };
}

test('paid blocks contain exactly 3 A and 2 B outcomes, separated across boundaries', () => {
  const random = seededRandom();
  let previous = null;
  for (let run = 0; run < 2000; run++) {
    const block = createPaidBlock(previous, random);
    assert.equal(block.length, 10);
    assert.equal(block.filter(index => SECTORS[index].value === 10).length, 3);
    assert.equal(block.filter(index => SECTORS[index].value === 20).length, 2);
    for (const index of block) {
      assert.ok(index >= 0 && index < 18);
      assert.ok(!(constrained(previous) && constrained(index)));
      previous = index;
    }
  }
});

test('start charges once, ignores repeated clicks, and settles the award once', () => {
  const { game, events } = setup([cashIndex(30)]);
  assert.equal(game.balance, 1000);
  events.emit('startRequested');
  events.emit('startRequested');
  assert.equal(game.balance, 990);
  assert.equal(game.paidSpins, 1);
  events.emit('messageCompleted');
  assert.equal(game.state, 'spinning');
  events.emit('spinCompleted');
  events.emit('spinCompleted');
  assert.equal(game.balance, 1020);
  events.emit('messageCompleted');
  assert.equal(game.state, 'idle');
});

test('insufficient balance cannot start or consume an outcome', () => {
  const { game, events } = setup([zeroIndex]);
  game.balance = 9;
  events.emit('startRequested');
  assert.equal(game.state, 'idle');
  assert.equal(game.balance, 9);
  assert.equal(game.paidSpins, 0);
  assert.deepEqual(game.forced, [zeroIndex]);
});

test('zero award still charges the paid bet', () => {
  const { game, events } = setup([zeroIndex]);
  events.emit('startRequested');
  events.emit('spinCompleted');
  assert.equal(game.balance, 990);
});

for (const [index, state] of [[bonusIndex, 'bonus'], [freeIndex, 'announcingFreeSpins'], [zeroIndex, 'showingResult']]) {
  test(`cheat ${index} starts a paid spin and reaches ${state}`, () => {
    const { game, events } = setup();
    events.emit('cheatRequested', index);
    assert.equal(game.state, 'spinning');
    assert.equal(game.outcome, index);
    assert.equal(game.balance, 990);
    assert.equal(game.paidSpins, 1);
    assert.equal(game.paidBlock.length, 9);
    events.emit('cheatRequested', zeroIndex);
    assert.equal(game.outcome, index);
    assert.equal(game.balance, 990);
    events.emit('spinCompleted');
    assert.equal(game.state, state);
    events.emit('cheatRequested', bonusIndex);
    assert.equal(game.state, state);
    assert.equal(game.balance, 990);
  });
}

test('cheats reject unsupported outcomes and insufficient funds', () => {
  const { game, events } = setup();
  for (const index of [1, -1, 18, '17', null, undefined]) events.emit('cheatRequested', index);
  assert.equal(game.state, 'idle');
  assert.equal(game.balance, 1000);
  game.balance = 9;
  events.emit('cheatRequested', bonusIndex);
  assert.equal(game.state, 'idle');
  assert.equal(game.balance, 9);
  assert.equal(game.paidSpins, 0);
});

test('three free spins run automatically, only award cash, and leave the paid schedule alone', () => {
  const { game, events } = setup([freeIndex]);
  const messages = [];
  events.on('message', message => messages.push(message));
  events.emit('startRequested');
  const schedule = [...game.paidBlock];
  events.emit('spinCompleted');
  assert.equal(game.state, 'announcingFreeSpins');
  events.emit('startRequested');
  events.emit('messageCompleted');
  let total = 0;
  for (let spin = 0; spin < 3; spin++) {
    assert.equal(game.state, 'spinning');
    assert.equal(SECTORS[game.outcome].type, 'cash');
    total += SECTORS[game.outcome].value;
    events.emit('spinCompleted');
    events.emit('messageCompleted');
  }
  assert.equal(game.state, 'showingResult');
  assert.equal(game.freeTotal, total);
  assert.equal(game.balance, 990 + total);
  assert.equal(game.paidSpins, 1);
  assert.deepEqual(game.paidBlock, schedule);
  assert.equal(messages.at(-1).title, `Обща печалба: ${total}`);
  assert.equal(messages.at(-1).duration, 3000);
  events.emit('messageCompleted');
  assert.equal(game.state, 'idle');
  assert.equal(game.isFree, false);
});

test('bonus boards have three of each color, unique reveals, and end at the first full collection', () => {
  const random = seededRandom();
  for (let run = 0; run < 500; run++) {
    const board = createBonus(random);
    for (let color = 0; color < 3; color++) assert.equal(board.tiles.filter(value => value === color).length, 3);
    while (board.winner === null) {
      revealBonus(board, random);
      assert.equal(new Set(board.revealed).size, board.revealed.length);
      assert.ok(board.revealed.length <= 7);
    }
    assert.equal(board.counts[board.winner], 3);
    assert.equal(board.counts.filter(count => count === 3).length, 1);
    assert.equal(revealBonus(board, random), null);
  }
});

for (const [color, multiplier] of [[0, 2], [1, 4], [2, 3]]) {
  test(`bonus collection ${color} pays bet × ${multiplier}, once`, () => {
    const { game, events } = setup([bonusIndex]);
    events.emit('startRequested');
    events.emit('spinCompleted');
    assert.equal(game.state, 'bonus');
    game.board.tiles = [color, color, color, ...game.board.tiles.filter(value => value !== color)];
    game.random = () => 0;
    for (let reveal = 0; reveal < 3; reveal++) {
      events.emit('revealRequested');
      events.emit('revealRequested');
      assert.equal(game.board.revealed.length, reveal + 1);
      events.emit('revealCompleted');
      events.emit('revealCompleted');
    }
    assert.equal(game.state, 'showingResult');
    assert.equal(game.balance, 990 + 10 * multiplier);
    events.emit('revealRequested');
    assert.equal(game.board.revealed.length, 3);
    events.emit('messageCompleted');
    assert.equal(game.state, 'idle');
    assert.equal(game.board, null);
  });
}

test('landing angles rotate clockwise at least six times and center every sector under the arrow', () => {
  const circle = Math.PI * 2;
  for (const current of [0, 1, 18, 243.5]) {
    for (let index = 0; index < 18; index++) {
      const end = landingRotation(current, index);
      assert.ok(end >= current + circle * 6 - 1e-10);
      const offset = (end + index * circle / 18) / circle;
      assert.ok(Math.abs(offset - Math.round(offset)) < 1e-10);
    }
  }
});

test('mixed layout keeps all prizes exactly once and separates the special sectors', () => {
  const values = SECTORS.filter(sector => sector.type === 'cash').map(sector => sector.value);
  assert.deepEqual([...values].sort((a, b) => a - b), [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 500]);
  assert.notDeepEqual(values, [...values].sort((a, b) => a - b));
  assert.equal(SECTORS.filter(sector => sector.type === 'free').length, 1);
  assert.equal(SECTORS.filter(sector => sector.type === 'bonus').length, 1);
  assert.ok(Math.abs(freeIndex - bonusIndex) > 1);
});

