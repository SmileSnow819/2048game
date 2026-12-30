import type { AIDecision, Grid } from '../types/game';
import { evaluateBestMove } from '../utils/aiAgent';

export interface AIWorkerRequest {
  id: number;
  grid: Grid;
  depth?: number;
}

export interface AIWorkerResponse {
  id: number;
  decision: AIDecision | null;
}

self.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const { id, grid, depth } = event.data;
  const decision = evaluateBestMove(grid, depth);
  const response: AIWorkerResponse = { id, decision };
  self.postMessage(response);
};
