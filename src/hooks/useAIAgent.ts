import { useCallback, useEffect, useRef, useState } from 'react';
import type { AIDecision, Direction, GameState, Grid } from '../types/game';
import { evaluateBestMove } from '../utils/aiAgent';
import type {
  AIWorkerRequest,
  AIWorkerResponse,
} from '../workers/aiWorker';

interface UseAIAgentOptions {
  depth?: number;
  stepDelay?: number;
}

type AdvanceFn = (direction: Direction) => boolean;

export const useAIAgent = (
  gameState: GameState,
  advance: AdvanceFn,
  options?: UseAIAgentOptions
) => {
  const { depth, stepDelay = 160 } = options ?? {};
  const [isRunning, setIsRunning] = useState(false);
  const [lastDecision, setLastDecision] = useState<AIDecision | null>(null);

  const stateRef = useRef(gameState);
  const isRunningRef = useRef(false);
  const runTokenRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const pendingResolversRef = useRef<
    Map<number, (decision: AIDecision | null) => void>
  >(new Map());

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  const getWorker = useCallback((): Worker | null => {
    if (typeof Worker === 'undefined') {
      return null;
    }

    if (!workerRef.current) {
      const worker = new Worker(
        new URL('../workers/aiWorker.ts', import.meta.url),
        { type: 'module' }
      );
      worker.onmessage = (event: MessageEvent<AIWorkerResponse>) => {
        const { id, decision } = event.data;
        const resolver = pendingResolversRef.current.get(id);
        if (resolver) {
          pendingResolversRef.current.delete(id);
          resolver(decision);
        }
      };
      worker.onerror = () => {
        pendingResolversRef.current.forEach((resolve) => resolve(null));
        pendingResolversRef.current.clear();
      };
      workerRef.current = worker;
    }

    return workerRef.current;
  }, []);

  const computeDecision = useCallback(
    (grid: Grid): Promise<AIDecision | null> => {
      const worker = getWorker();
      if (!worker) {
        return Promise.resolve(evaluateBestMove(grid, depth));
      }

      return new Promise<AIDecision | null>((resolve) => {
        const id = ++requestIdRef.current;
        pendingResolversRef.current.set(id, resolve);
        const payload: AIWorkerRequest = { id, grid, depth };
        worker.postMessage(payload);
      });
    },
    [depth, getWorker]
  );

  const stopAI = useCallback(() => {
    runTokenRef.current += 1;
    isRunningRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsRunning(false);
  }, []);

  const resetDecision = useCallback(() => {
    setLastDecision(null);
  }, []);

  const playAI = useCallback(
    (rounds = 10) => {
      const latestState = stateRef.current;
      if (
        isRunningRef.current ||
        latestState.gameOver ||
        latestState.showWinModal
      ) {
        return;
      }

      const token = ++runTokenRef.current;
      isRunningRef.current = true;
      setIsRunning(true);

      const step = async (remaining: number) => {
        if (runTokenRef.current !== token) return;

        const latest = stateRef.current;
        if (remaining <= 0 || latest.gameOver || latest.showWinModal) {
          stopAI();
          return;
        }

        const startedAt = performance.now();
        const decision = await computeDecision(latest.grid);

        if (runTokenRef.current !== token) return;

        if (!decision) {
          stopAI();
          return;
        }

        setLastDecision(decision);
        const moved = advance(decision.move);

        if (!moved) {
          stopAI();
          return;
        }

        const nextRemaining =
          remaining === Infinity ? Infinity : remaining - 1;
        if (nextRemaining <= 0) {
          stopAI();
          return;
        }

        const elapsed = performance.now() - startedAt;
        const waitMs = Math.max(20, stepDelay - elapsed);
        timerRef.current = setTimeout(() => {
          void step(nextRemaining);
        }, waitMs);
      };

      void step(rounds);
    },
    [advance, computeDecision, stepDelay, stopAI]
  );

  useEffect(() => {
    const pendingResolvers = pendingResolversRef.current;
    return () => {
      stopAI();
      pendingResolvers.clear();
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, [stopAI]);

  return {
    playAI,
    stopAI,
    resetDecision,
    isAIRunning: isRunning,
    lastDecision,
  };
};
