import { COLLECTIONS, SECTORS, CONSTRAINED_SECTORS } from './config.js';

export function pick(items, random = Math.random) {
  return items[Math.floor(random() * items.length)];
}

export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export const constrained = index => CONSTRAINED_SECTORS.includes(index);

export function createPaidBlock(previous, random = Math.random) {
  const arrangements = [];
  function visit(positions, next) {
    if (positions.length === 5) {
      arrangements.push(positions);
      return;
    }
    for (let index = next; index < 10; index++) {
      visit([...positions, index], index + 2);
    }
  }
  visit([], constrained(previous) ? 1 : 0);
  const positions = pick(arrangements, random);
  const [first, second] = CONSTRAINED_SECTORS;
  const required = shuffle([first, first, first, second, second], random);
  const remaining = SECTORS.map((_, index) => index).filter(index => !constrained(index));
  const block = Array.from({ length: 10 }, () => pick(remaining, random));
  positions.forEach((position, index) => { block[position] = required[index]; });
  return block;
}

export function createBonus(random = Math.random) {
  return { tiles: shuffle(COLLECTIONS.flatMap((_, index) => [index, index, index]), random), revealed: [], counts: [0, 0, 0], winner: null };
}

export function revealBonus(board, random = Math.random) {
  if (board.winner !== null) return null;
  const available = board.tiles.map((_, index) => index).filter(index => !board.revealed.includes(index));
  const index = pick(available, random);
  const collection = board.tiles[index];
  board.revealed.push(index);
  board.counts[collection]++;
  if (board.counts[collection] === 3) board.winner = collection;
  return { index, collection };
}

// Positive rotation is clockwise in Pixi's screen coordinates.
export function landingRotation(current, index, turns = 6) {
  const circle = Math.PI * 2;
  const target = ((-index * circle / SECTORS.length) % circle + circle) % circle;
  const normalized = ((current % circle) + circle) % circle;
  return current + turns * circle + ((target - normalized + circle) % circle);
}
