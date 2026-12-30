import { useCallback, useRef, useState } from 'react';
import { MAX_UNDO_HISTORY } from '../constants/game';
import type { Direction, GameState, HistoryEntry } from '../types/game';
import {
  cloneGrid,
  createInitialBoard,
  createTilesFromGrid,
  hasReachedTarget,
  isGameOver,
  loadGameState,
  loadHighestScore,
  moveTiles,
  saveGameState,
  saveHighestScore,
  spawnRandomTile,
} from '../utils/game';

let scoreAnimationCounter = 1;
let highScoreCelebrationCounter = 1;

const persistState = (state: GameState): void => {
  saveGameState({
    grid: state.grid,
    score: state.score,
    steps: state.steps,
    hasWon: state.hasWon,
    wonAcknowledged: state.hasWon && !state.showWinModal,
    history: state.history.map(({ grid, score, steps, hasWon }) => ({
      grid,
      score,
      steps,
      hasWon,
    })),
  });
  saveHighestScore(state.highestScore);
};

const createInitialState = (): GameState => {
  const highestScore = loadHighestScore();
  const saved = loadGameState();

  if (saved) {
    const resolvedHighest = Math.max(highestScore, saved.score);
    return {
      grid: saved.grid,
      tiles: createTilesFromGrid(saved.grid),
      score: saved.score,
      steps: saved.steps,
      gameOver: isGameOver(saved.grid),
      hasWon: saved.hasWon,
      showWinModal: saved.hasWon && !saved.wonAcknowledged,
      highestScore: resolvedHighest,
      history: saved.history,
      scoreAnimation: undefined,
      highScoreCelebrationKey: undefined,
    };
  }

  const { grid, tiles } = createInitialBoard();
  return {
    grid,
    tiles,
    score: 0,
    steps: 0,
    gameOver: false,
    hasWon: false,
    showWinModal: false,
    highestScore,
    history: [],
    scoreAnimation: undefined,
    highScoreCelebrationKey: undefined,
  };
};

export const useGame = () => {
  const [gameState, setGameState] = useState<GameState>(createInitialState);
  const gameStateRef = useRef<GameState>(gameState);
  const baselineHighestRef = useRef<number>(gameState.highestScore);
  const hasCelebratedRecordRef = useRef<boolean>(false);

  const commitState = useCallback((next: GameState) => {
    gameStateRef.current = next;
    setGameState(next);
    persistState(next);
  }, []);

  const advance = useCallback(
    (direction: Direction): boolean => {
      const current = gameStateRef.current;
      if (current.gameOver || current.showWinModal) {
        return false;
      }

      const moveResult = moveTiles(current.tiles, direction);
      if (!moveResult.moved) {
        return false;
      }

      const spawned = spawnRandomTile(moveResult.tiles);
      const nextGrid = spawned.grid;
      const newScore = current.score + moveResult.points;
      const newSteps = current.steps + 1;
      const newHighestScore = Math.max(current.highestScore, newScore);
      const brokeRecordFirstTime =
        baselineHighestRef.current > 0 &&
        !hasCelebratedRecordRef.current &&
        newScore > baselineHighestRef.current;

      if (brokeRecordFirstTime) {
        hasCelebratedRecordRef.current = true;
      }

      const reachedWin = hasReachedTarget(nextGrid);
      const justWon = !current.hasWon && reachedWin;

      const snapshot: HistoryEntry = {
        grid: cloneGrid(current.grid),
        tiles: current.tiles.map(({ id, value, row, col }) => ({
          id,
          value,
          row,
          col,
        })),
        score: current.score,
        steps: current.steps,
        hasWon: current.hasWon,
      };
      const nextHistory = [...current.history, snapshot].slice(
        -MAX_UNDO_HISTORY
      );

      const nextState: GameState = {
        grid: nextGrid,
        tiles: spawned.tiles,
        score: newScore,
        steps: newSteps,
        gameOver: isGameOver(nextGrid),
        hasWon: current.hasWon || reachedWin,
        showWinModal: justWon,
        highestScore: newHighestScore,
        history: nextHistory,
        scoreAnimation:
          moveResult.points > 0
            ? {
                points: moveResult.points,
                key: scoreAnimationCounter++,
              }
            : undefined,
        highScoreCelebrationKey: brokeRecordFirstTime
          ? highScoreCelebrationCounter++
          : current.highScoreCelebrationKey,
      };

      commitState(nextState);
      return true;
    },
    [commitState]
  );

  const undo = useCallback((): boolean => {
    const current = gameStateRef.current;
    if (current.history.length === 0) {
      return false;
    }

    const previous = current.history[current.history.length - 1];
    const remainingHistory = current.history.slice(0, -1);

    const activeDomIds = new Set<number>();
    for (const tile of current.tiles) {
      activeDomIds.add(tile.id);
      if (tile.mergedFrom) {
        activeDomIds.add(tile.mergedFrom[0].id);
        activeDomIds.add(tile.mergedFrom[1].id);
      }
    }

    const restoredTiles = previous.tiles
      ? previous.tiles.map((tile) =>
          activeDomIds.has(tile.id)
            ? { id: tile.id, value: tile.value, row: tile.row, col: tile.col }
            : {
                id: tile.id,
                value: tile.value,
                row: tile.row,
                col: tile.col,
                isUndoAppear: true,
              }
        )
      : createTilesFromGrid(previous.grid).map((tile) => ({
          ...tile,
          isUndoAppear: true,
        }));

    const nextState: GameState = {
      grid: cloneGrid(previous.grid),
      tiles: restoredTiles,
      score: previous.score,
      steps: previous.steps,
      gameOver: isGameOver(previous.grid),
      hasWon: previous.hasWon,
      showWinModal: false,
      highestScore: current.highestScore,
      history: remainingHistory,
      scoreAnimation: undefined,
    };

    commitState(nextState);
    return true;
  }, [commitState]);

  const continueAfterWin = useCallback(() => {
    const current = gameStateRef.current;
    if (!current.showWinModal) return;

    commitState({
      ...current,
      showWinModal: false,
    });
  }, [commitState]);

  const initializeGame = useCallback(() => {
    const { grid, tiles } = createInitialBoard();
    baselineHighestRef.current = gameStateRef.current.highestScore;
    hasCelebratedRecordRef.current = false;

    const nextState: GameState = {
      grid,
      tiles,
      score: 0,
      steps: 0,
      gameOver: false,
      hasWon: false,
      showWinModal: false,
      highestScore: gameStateRef.current.highestScore,
      history: [],
      scoreAnimation: undefined,
      highScoreCelebrationKey: undefined,
    };

    commitState(nextState);
  }, [commitState]);

  return {
    gameState,
    canUndo: gameState.history.length > 0,
    advance,
    undo,
    continueAfterWin,
    initializeGame,
  };
};
