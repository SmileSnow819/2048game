export type GridValue = number | null;
export type Grid = GridValue[][];
export type Position = [number, number];
export type Direction = 'left' | 'right' | 'up' | 'down';

export interface Tile {
  id: number;
  value: number;
  row: number;
  col: number;
  isNew?: boolean;
  isMerged?: boolean;
  isUndoAppear?: boolean;
  mergedFrom?: [Tile, Tile];
}

export interface ScoreAnimation {
  points: number;
  key: number;
}

export interface HistoryEntry {
  grid: Grid;
  tiles?: Tile[];
  score: number;
  steps: number;
  hasWon: boolean;
}

export interface GameState {
  grid: Grid;
  tiles: Tile[];
  score: number;
  steps: number;
  gameOver: boolean;
  hasWon: boolean;
  showWinModal: boolean;
  highestScore: number;
  history: HistoryEntry[];
  scoreAnimation?: ScoreAnimation;
  highScoreCelebrationKey?: number;
}

export interface PersistedGameState {
  grid: Grid;
  score: number;
  steps: number;
  hasWon: boolean;
  wonAcknowledged: boolean;
  history: HistoryEntry[];
}

export interface AIDecision {
  move: Direction;
  score: number;
}
