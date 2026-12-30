export const GRID_SIZE = 4;
export const WIN_TARGET = 2048;
export const ANIMATION_TIME = 120; // ms
export const MAX_UNDO_HISTORY = 20;
export const SPAWN_FOUR_PROBABILITY = 0.1;

export const NUMBER_COLORS: Record<number, string> = {
  2: '#eee4da',
  4: '#ede0c8',
  8: '#f2b179',
  16: '#f59563',
  32: '#f67c5f',
  64: '#f65e3b',
  128: '#edcf72',
  256: '#edcc61',
  512: '#edc850',
  1024: '#edc53f',
  2048: '#edc22e',
  4096: '#3c3a32',
  8192: '#2e2c26',
};

export const DEFAULT_TILE_BG = '#3c3a32';
export const LIGHT_TILE_TEXT = '#f9f6f2';
export const DARK_TILE_TEXT = '#776e65';

export const getTileBackgroundColor = (value: number): string => {
  return NUMBER_COLORS[value] ?? DEFAULT_TILE_BG;
};

export const getTileTextColor = (value: number): string => {
  return value <= 4 ? DARK_TILE_TEXT : LIGHT_TILE_TEXT;
};
