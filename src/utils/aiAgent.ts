import { SPAWN_FOUR_PROBABILITY } from '../constants/game';
import type { AIDecision, Direction, Grid } from '../types/game';
import { cloneGrid, getEmptyCells, isGameOver, moveGrid } from './game';

const DIRECTIONS: Direction[] = ['up', 'left', 'right', 'down'];
const GAME_OVER_PENALTY = -1_000_000;

// 蛇形位置权重矩阵：引导最大方块固定在左上角并按蛇形递减排列
const SNAKE_WEIGHTS = [
  [64, 32, 16, 8],
  [0.5, 1, 2, 4],
  [0.25, 0.125, 0.0625, 0.03125],
  [0.002, 0.004, 0.008, 0.016],
];

export const evaluateBoard = (grid: Grid): number => {
  const size = grid.length;
  let emptyCount = 0;
  let maxTile = 0;
  let positionScore = 0;
  let mergeBonus = 0;
  let smoothnessPenalty = 0;

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const value = grid[row][col];
      if (value === null) {
        emptyCount++;
        continue;
      }

      if (value > maxTile) {
        maxTile = value;
      }

      positionScore += value * (SNAKE_WEIGHTS[row]?.[col] ?? 0.001);

      // 右侧相邻评估
      if (col + 1 < size) {
        const right = grid[row][col + 1];
        if (right !== null) {
          if (right === value) {
            mergeBonus += value * 2;
          } else {
            smoothnessPenalty += Math.abs(value - right) * 0.5;
          }
        }
      }

      // 下方相邻评估
      if (row + 1 < size) {
        const down = grid[row + 1][col];
        if (down !== null) {
          if (down === value) {
            mergeBonus += value * 2;
          } else {
            smoothnessPenalty += Math.abs(value - down) * 0.5;
          }
        }
      }
    }
  }

  if (emptyCount === 0 && isGameOver(grid)) {
    return GAME_OVER_PENALTY;
  }

  const cornerBonus = grid[0][0] === maxTile ? maxTile * 16 : 0;
  const emptyBonus = emptyCount * (maxTile * 1.5 + 32);

  return (
    positionScore +
    cornerBonus +
    emptyBonus +
    mergeBonus -
    smoothnessPenalty
  );
};

const expectimax = (
  grid: Grid,
  depth: number,
  isPlayerTurn: boolean
): number => {
  if (depth <= 0) {
    return evaluateBoard(grid);
  }

  if (isPlayerTurn) {
    let best = -Infinity;
    let movedAny = false;

    for (const direction of DIRECTIONS) {
      const result = moveGrid(grid, direction);
      if (!result.moved) continue;
      movedAny = true;

      const value =
        result.points + expectimax(result.grid, depth - 1, false);
      if (value > best) {
        best = value;
      }
    }

    return movedAny ? best : GAME_OVER_PENALTY;
  }

  const emptyCells = getEmptyCells(grid);
  if (emptyCells.length === 0) {
    return evaluateBoard(grid);
  }

  const evalFour = emptyCells.length <= 6 || depth <= 1;
  const probTwo = 1 - SPAWN_FOUR_PROBABILITY;
  let total = 0;

  for (const [row, col] of emptyCells) {
    grid[row][col] = 2;
    const scoreTwo = expectimax(grid, depth - 1, true);

    if (evalFour) {
      grid[row][col] = 4;
      const scoreFour = expectimax(grid, depth - 1, true);
      total += probTwo * scoreTwo + SPAWN_FOUR_PROBABILITY * scoreFour;
    } else {
      total += scoreTwo;
    }

    grid[row][col] = null;
  }

  return total / emptyCells.length;
};

export const evaluateBestMove = (
  input: Grid | { grid: Grid },
  depth?: number
): AIDecision | null => {
  const grid = Array.isArray(input) ? cloneGrid(input) : cloneGrid(input.grid);
  const emptyCount = getEmptyCells(grid).length;
  // 空格较少时自动加深搜索层数，空格多时保持低延迟
  const searchDepth = depth ?? (emptyCount <= 4 ? 5 : 3);

  let bestMove: Direction | null = null;
  let bestScore = -Infinity;

  for (const direction of DIRECTIONS) {
    const result = moveGrid(grid, direction);
    if (!result.moved) continue;

    const score =
      result.points +
      (searchDepth > 1
        ? expectimax(result.grid, searchDepth - 1, false)
        : evaluateBoard(result.grid));

    if (score > bestScore) {
      bestScore = score;
      bestMove = direction;
    }
  }

  if (!bestMove) {
    return null;
  }

  return {
    move: bestMove,
    score: Math.round(bestScore),
  };
};
