export const BET = 10;
export const INITIAL_BALANCE = 1000;
export const SECTORS = [50, 5, 125, 'free', 20, 500, 15, 75, 0, 200, 'bonus', 30, 100, 10, 60, 25, 150, 40].map(value => {
  if (typeof value === 'number') return { type: 'cash', value, label: String(value) };
  return { type: value, label: value === 'free' ? 'FreeSpins' : 'BONUS' };
});
export const CONSTRAINED_SECTORS = [10, 20].map(value => SECTORS.findIndex(sector => sector.type === 'cash' && sector.value === value));
export const CHEATS = [
  { label: 'BONUS', index: SECTORS.findIndex(sector => sector.type === 'bonus') },
  { label: 'FreeSpins', index: SECTORS.findIndex(sector => sector.type === 'free') },
  { label: '0 win', index: SECTORS.findIndex(sector => sector.type === 'cash' && sector.value === 0) },
];
export const COLLECTIONS = [
  { color: 'green', multiplier: 2, label: 'Зелена', tint: 0x25ba68 },
  { color: 'blue', multiplier: 4, label: 'Синя', tint: 0x25a8eb },
  { color: 'red', multiplier: 3, label: 'Червена', tint: 0xf04444 },
];
export const TIMING = { spin: 5000, result: 1500, announcement: 2000, summary: 3000, reveal: 450 };
