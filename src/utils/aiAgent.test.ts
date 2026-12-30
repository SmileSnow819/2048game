import { describe, expect, it } from 'vitest';
import type { Grid } from '../types/game';
import { evaluateBestMove } from './aiAgent';
import { moveGrid } from './game';

describe('Expectimax AI (evaluateBestMove)', () => {
  it('returns null when no legal moves remain', () => {
    const stuck: Grid = [
      [2, 4, 8, 16],
      [16, 8, 4, 2],
      [2, 4, 8, 16],
      [16, 8, 4, 2],
    ];
    expect(evaluateBestMove(stuck)).toBeNull();
  });

  it('produces deterministic decisions for the same board', () => {
    const board: Grid = [
      [64, 32, 16, 8],
      [2, 4, 8, 4],
      [null, 2, null, 2],
      [null, null, null, null],
    ];

    const first = evaluateBestMove(board, 3);
    const second = evaluateBestMove(board, 3);

    expect(first).not.toBeNull();
    expect(second).toEqual(first);
    expect(moveGrid(board, first!.move).moved).toBe(true);
  });

  it('avoids an immediate game-over move when a surviving move exists', () => {
    // up 与 down 的即时得分相同 (+64)，但 up 无论刷 2 还是 4 都会立刻 Game Over，
    // down 会让第 1 行的两个 128 相邻从而继续存活。
    const board: Grid = [
      [1024, 512, 256, 128],
      [256, 64, 128, 32],
      [64, 32, 16, 32],
      [16, 8, 64, 8],
    ];

    const decision = evaluateBestMove(board, 3);
    expect(decision).not.toBeNull();
    expect(decision!.move).toBe('down');
  });

  it('prefers merging toward the top-left anchor corner', () => {
    const board: Grid = [
      [128, 128, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ];

    const decision = evaluateBestMove(board, 3);
    expect(decision?.move).toBe('left');
  });
});
