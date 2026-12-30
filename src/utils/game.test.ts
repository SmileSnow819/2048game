import { describe, expect, it, vi } from 'vitest';
import type { Grid } from '../types/game';
import {
  createTilesFromGrid,
  hasReachedTarget,
  isGameOver,
  isValidGrid,
  loadGameState,
  loadHighestScore,
  moveGrid,
  moveTiles,
  saveGameState,
  saveHighestScore,
  slideLine,
  spawnTileValue,
} from './game';

const createMockStorage = () => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
};

describe('slideLine & moveGrid', () => {
  it('merges [2, 2, 2, 2] into [4, 4, null, null] without chaining', () => {
    const result = slideLine([2, 2, 2, 2], false);
    expect(result.line).toEqual([4, 4, null, null]);
    expect(result.points).toBe(8);
    expect(result.moved).toBe(true);
  });

  it('does not double-merge [null, 2, 2, 4] in a single move', () => {
    const result = slideLine([null, 2, 2, 4], false);
    expect(result.line).toEqual([4, 4, null, null]);
    expect(result.points).toBe(4);
    expect(result.moved).toBe(true);
  });

  it('slides right correctly', () => {
    const result = slideLine([2, 2, 4, null], true);
    expect(result.line).toEqual([null, null, 4, 4]);
    expect(result.points).toBe(4);
    expect(result.moved).toBe(true);
  });

  it('reports moved=false when line cannot move', () => {
    const result = slideLine([2, 4, 8, 16], false);
    expect(result.line).toEqual([2, 4, 8, 16]);
    expect(result.points).toBe(0);
    expect(result.moved).toBe(false);
  });

  it('moves grid vertically up and down accurately', () => {
    const grid: Grid = [
      [2, null, 4, null],
      [2, 4, null, null],
      [4, 4, 4, null],
      [null, null, null, 2],
    ];

    const up = moveGrid(grid, 'up');
    expect(up.moved).toBe(true);
    expect(up.points).toBe(4 + 8 + 8);
    expect(up.grid).toEqual([
      [4, 8, 8, 2],
      [4, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ]);

    const down = moveGrid(grid, 'down');
    expect(down.grid).toEqual([
      [null, null, null, null],
      [null, null, null, null],
      [4, null, null, null],
      [4, 8, 8, 2],
    ]);
  });
});

describe('moveTiles', () => {
  it('preserves tile id on slide and records mergedFrom only for merged tiles', () => {
    const initialGrid: Grid = [
      [null, 2, 2, 4],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ];
    const tiles = createTilesFromGrid(initialGrid);
    const tile2A = tiles.find((t) => t.col === 1)!;
    const tile2B = tiles.find((t) => t.col === 2)!;
    const tile4 = tiles.find((t) => t.col === 3)!;

    const result = moveTiles(tiles, 'left');
    expect(result.moved).toBe(true);
    expect(result.points).toBe(4);
    expect(result.grid[0]).toEqual([4, 4, null, null]);

    const merged = result.tiles.find((t) => t.col === 0)!;
    expect(merged.value).toBe(4);
    expect(merged.isMerged).toBe(true);
    expect(merged.mergedFrom?.map((t) => t.id)).toEqual([tile2A.id, tile2B.id]);
    expect(merged.mergedFrom?.every((t) => t.row === 0 && t.col === 0)).toBe(
      true
    );

    const slid = result.tiles.find((t) => t.col === 1)!;
    expect(slid.id).toBe(tile4.id);
    expect(slid.isMerged).toBeUndefined();
  });
});

describe('rules & state validation', () => {
  it('spawns 4 with 10% probability and 2 with 90% probability', () => {
    expect(spawnTileValue(() => 0.05)).toBe(4);
    expect(spawnTileValue(() => 0.1)).toBe(2);
    expect(spawnTileValue(() => 0.99)).toBe(2);
  });

  it('detects game over and target win accurately', () => {
    const playableFull: Grid = [
      [2, 4, 8, 16],
      [16, 8, 4, 2],
      [2, 4, 8, 16],
      [16, 8, 4, 4],
    ];
    expect(isGameOver(playableFull)).toBe(false);

    const stuck: Grid = [
      [2, 4, 8, 16],
      [16, 8, 4, 2],
      [2, 4, 8, 16],
      [16, 8, 4, 2],
    ];
    expect(isGameOver(stuck)).toBe(true);

    const won: Grid = [
      [2048, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ];
    expect(hasReachedTarget(won)).toBe(true);
    expect(hasReachedTarget(stuck)).toBe(false);
  });

  it('validates grid dimensions and power-of-two values', () => {
    expect(isValidGrid([[2, null]])).toBe(false);
    expect(
      isValidGrid([
        [3, null, null, null],
        [null, null, null, null],
        [null, null, null, null],
        [null, null, null, null],
      ])
    ).toBe(false);
  });

  it('safely handles valid and corrupted localStorage payloads', () => {
    const storage = createMockStorage();
    vi.stubGlobal('localStorage', storage);

    storage.setItem('highestScore', 'not-a-number');
    expect(loadHighestScore()).toBe(0);

    saveHighestScore(1024);
    expect(loadHighestScore()).toBe(1024);

    storage.setItem('gameState', '{"grid":"broken","score":10}');
    expect(loadGameState()).toBeNull();

    const validGrid: Grid = [
      [2, 4, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ];
    saveGameState({
      grid: validGrid,
      score: 12,
      steps: 3,
      hasWon: false,
      wonAcknowledged: false,
      history: [],
    });
    expect(loadGameState()).toEqual({
      grid: validGrid,
      score: 12,
      steps: 3,
      hasWon: false,
      wonAcknowledged: false,
      history: [],
    });

    vi.unstubAllGlobals();
  });
});
