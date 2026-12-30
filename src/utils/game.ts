import {
  GRID_SIZE,
  MAX_UNDO_HISTORY,
  SPAWN_FOUR_PROBABILITY,
  WIN_TARGET,
} from '../constants/game';
import type {
  Direction,
  Grid,
  GridValue,
  HistoryEntry,
  PersistedGameState,
  Position,
  Tile,
} from '../types/game';

const GAME_STATE_KEY = 'gameState';
const HIGHEST_SCORE_KEY = 'highestScore';

let tileIdCounter = 1;

export const nextTileId = (): number => {
  return tileIdCounter++;
};

export const createEmptyGrid = (size = GRID_SIZE): Grid => {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  );
};

export const cloneGrid = (grid: Grid): Grid => {
  return grid.map((row) => [...row]);
};

export const getEmptyCells = (grid: Grid): Position[] => {
  const cells: Position[] = [];
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row].length; col++) {
      if (grid[row][col] === null) {
        cells.push([row, col]);
      }
    }
  }
  return cells;
};

export const spawnTileValue = (rng: () => number = Math.random): number => {
  return rng() < SPAWN_FOUR_PROBABILITY ? 4 : 2;
};

export const hasReachedTarget = (
  grid: Grid,
  target = WIN_TARGET
): boolean => {
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row].length; col++) {
      const value = grid[row][col];
      if (value !== null && value >= target) {
        return true;
      }
    }
  }
  return false;
};

export const isGameOver = (grid: Grid): boolean => {
  const size = grid.length;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const current = grid[row][col];
      if (current === null) {
        return false;
      }
      if (col < size - 1 && grid[row][col + 1] === current) {
        return false;
      }
      if (row < size - 1 && grid[row + 1][col] === current) {
        return false;
      }
    }
  }
  return true;
};

export const slideLine = (
  line: GridValue[],
  reverse: boolean
): { line: GridValue[]; moved: boolean; points: number } => {
  const size = line.length;
  const ordered = reverse ? [...line].reverse() : [...line];
  const nonEmpty = ordered.filter((cell): cell is number => cell !== null);
  const compacted: GridValue[] = [];
  let points = 0;

  for (let i = 0; i < nonEmpty.length; i++) {
    if (i + 1 < nonEmpty.length && nonEmpty[i] === nonEmpty[i + 1]) {
      const merged = nonEmpty[i] * 2;
      compacted.push(merged);
      points += merged;
      i++;
    } else {
      compacted.push(nonEmpty[i]);
    }
  }

  while (compacted.length < size) {
    compacted.push(null);
  }

  const resultLine = reverse ? compacted.reverse() : compacted;
  let moved = false;
  for (let i = 0; i < size; i++) {
    if (resultLine[i] !== line[i]) {
      moved = true;
      break;
    }
  }

  return { line: resultLine, moved, points };
};

export const moveGrid = (
  grid: Grid,
  direction: Direction
): { grid: Grid; moved: boolean; points: number } => {
  const size = grid.length;
  const next = cloneGrid(grid);
  const reverse = direction === 'right' || direction === 'down';
  let moved = false;
  let points = 0;

  if (direction === 'left' || direction === 'right') {
    for (let row = 0; row < size; row++) {
      const result = slideLine(next[row], reverse);
      next[row] = result.line;
      if (result.moved) moved = true;
      points += result.points;
    }
  } else {
    for (let col = 0; col < size; col++) {
      const column: GridValue[] = [];
      for (let row = 0; row < size; row++) {
        column.push(next[row][col]);
      }
      const result = slideLine(column, reverse);
      for (let row = 0; row < size; row++) {
        next[row][col] = result.line[row];
      }
      if (result.moved) moved = true;
      points += result.points;
    }
  }

  return { grid: next, moved, points };
};

export const tilesToGrid = (tiles: Tile[], size = GRID_SIZE): Grid => {
  const grid = createEmptyGrid(size);
  for (const tile of tiles) {
    if (
      tile.row >= 0 &&
      tile.row < size &&
      tile.col >= 0 &&
      tile.col < size
    ) {
      grid[tile.row][tile.col] = tile.value;
    }
  }
  return grid;
};

export const createTilesFromGrid = (grid: Grid): Tile[] => {
  const tiles: Tile[] = [];
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row].length; col++) {
      const value = grid[row][col];
      if (value !== null) {
        tiles.push({
          id: nextTileId(),
          value,
          row,
          col,
        });
      }
    }
  }
  return tiles;
};

export const spawnRandomTile = (
  tiles: Tile[],
  rng: () => number = Math.random
): { tiles: Tile[]; grid: Grid; spawned: Tile | null } => {
  const grid = tilesToGrid(tiles);
  const empty = getEmptyCells(grid);
  if (empty.length === 0) {
    return { tiles, grid, spawned: null };
  }

  const index = Math.floor(rng() * empty.length);
  const [row, col] = empty[index];
  const value = spawnTileValue(rng);
  const newTile: Tile = {
    id: nextTileId(),
    value,
    row,
    col,
    isNew: true,
  };

  grid[row][col] = value;
  return {
    tiles: [...tiles, newTile],
    grid,
    spawned: newTile,
  };
};

export const createInitialBoard = (
  rng: () => number = Math.random
): { tiles: Tile[]; grid: Grid } => {
  const first = spawnRandomTile([], rng);
  const second = spawnRandomTile(first.tiles, rng);
  return {
    tiles: second.tiles,
    grid: second.grid,
  };
};

export const moveTiles = (
  tiles: Tile[],
  direction: Direction,
  size = GRID_SIZE
): { tiles: Tile[]; grid: Grid; moved: boolean; points: number } => {
  const matrix: (Tile | null)[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  );

  for (const tile of tiles) {
    matrix[tile.row][tile.col] = {
      id: tile.id,
      value: tile.value,
      row: tile.row,
      col: tile.col,
    };
  }

  const nextTiles: Tile[] = [];
  let moved = false;
  let points = 0;

  const isHorizontal = direction === 'left' || direction === 'right';
  const isReverse = direction === 'right' || direction === 'down';

  for (let lineIndex = 0; lineIndex < size; lineIndex++) {
    const lineTiles: Tile[] = [];
    for (let offset = 0; offset < size; offset++) {
      const idx = isReverse ? size - 1 - offset : offset;
      const row = isHorizontal ? lineIndex : idx;
      const col = isHorizontal ? idx : lineIndex;
      const cell = matrix[row][col];
      if (cell) {
        lineTiles.push(cell);
      }
    }

    let targetOffset = 0;
    for (let i = 0; i < lineTiles.length; i++) {
      const targetIdx = isReverse ? size - 1 - targetOffset : targetOffset;
      const toRow = isHorizontal ? lineIndex : targetIdx;
      const toCol = isHorizontal ? targetIdx : lineIndex;

      if (i + 1 < lineTiles.length && lineTiles[i].value === lineTiles[i + 1].value) {
        const first = lineTiles[i];
        const second = lineTiles[i + 1];
        const mergedValue = first.value * 2;
        points += mergedValue;
        moved = true;

        nextTiles.push({
          id: nextTileId(),
          value: mergedValue,
          row: toRow,
          col: toCol,
          isMerged: true,
          mergedFrom: [
            { id: first.id, value: first.value, row: toRow, col: toCol },
            { id: second.id, value: second.value, row: toRow, col: toCol },
          ],
        });
        i++;
      } else {
        const current = lineTiles[i];
        if (current.row !== toRow || current.col !== toCol) {
          moved = true;
        }
        nextTiles.push({
          id: current.id,
          value: current.value,
          row: toRow,
          col: toCol,
        });
      }

      targetOffset++;
    }
  }

  return {
    tiles: nextTiles,
    grid: tilesToGrid(nextTiles, size),
    moved,
    points,
  };
};

const isPowerOfTwoTile = (value: unknown): value is number => {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 2 &&
    (value & (value - 1)) === 0
  );
};

export const isValidGrid = (value: unknown, size = GRID_SIZE): value is Grid => {
  if (!Array.isArray(value) || value.length !== size) {
    return false;
  }
  return value.every(
    (row) =>
      Array.isArray(row) &&
      row.length === size &&
      row.every((cell) => cell === null || isPowerOfTwoTile(cell))
  );
};

const isValidHistoryEntry = (entry: unknown): entry is HistoryEntry => {
  if (!entry || typeof entry !== 'object') return false;
  const candidate = entry as Record<string, unknown>;
  return (
    isValidGrid(candidate.grid) &&
    typeof candidate.score === 'number' &&
    Number.isFinite(candidate.score) &&
    candidate.score >= 0 &&
    typeof candidate.steps === 'number' &&
    Number.isInteger(candidate.steps) &&
    candidate.steps >= 0 &&
    typeof candidate.hasWon === 'boolean'
  );
};

export const saveGameState = (state: PersistedGameState): void => {
  try {
    localStorage.setItem(GAME_STATE_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式或存储配额不足时静默降级，不中断游戏
  }
};

export const loadGameState = (): PersistedGameState | null => {
  try {
    const raw = localStorage.getItem(GAME_STATE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    if (
      !isValidGrid(parsed.grid) ||
      typeof parsed.score !== 'number' ||
      !Number.isFinite(parsed.score) ||
      parsed.score < 0
    ) {
      return null;
    }

    const steps =
      typeof parsed.steps === 'number' &&
      Number.isInteger(parsed.steps) &&
      parsed.steps >= 0
        ? parsed.steps
        : 0;

    const hasWon =
      typeof parsed.hasWon === 'boolean'
        ? parsed.hasWon
        : hasReachedTarget(parsed.grid);

    const wonAcknowledged =
      typeof parsed.wonAcknowledged === 'boolean'
        ? parsed.wonAcknowledged
        : hasWon;

    const history = Array.isArray(parsed.history)
      ? parsed.history.filter(isValidHistoryEntry).slice(-MAX_UNDO_HISTORY)
      : [];

    return {
      grid: parsed.grid,
      score: Math.floor(parsed.score),
      steps,
      hasWon,
      wonAcknowledged,
      history,
    };
  } catch {
    return null;
  }
};

export const saveHighestScore = (score: number): void => {
  if (!Number.isFinite(score) || score < 0) return;
  try {
    localStorage.setItem(HIGHEST_SCORE_KEY, Math.floor(score).toString());
  } catch {
    // 忽略存储写入异常
  }
};

export const loadHighestScore = (): number => {
  try {
    const saved = localStorage.getItem(HIGHEST_SCORE_KEY);
    if (!saved) return 0;
    const parsed = Number.parseInt(saved, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
};
