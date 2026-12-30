import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WIN_TARGET } from '../constants/game';
import { useAIAgent } from '../hooks/useAIAgent';
import { useGame } from '../hooks/useGame';
import type { Direction } from '../types/game';
import GameGrid from './GameGrid';

const SWIPE_THRESHOLD = 25;

const DIRECTION_LABELS: Record<Direction, string> = {
  up: '上',
  down: '下',
  left: '左',
  right: '右',
};

const AI_ROUND_OPTIONS: { label: string; value: number }[] = [
  { label: '1 步', value: 1 },
  { label: '10 步', value: 10 },
  { label: '50 步', value: 50 },
  { label: '持续运行', value: Infinity },
];

const GameController: React.FC = () => {
  const {
    gameState,
    canUndo,
    advance,
    undo,
    continueAfterWin,
    initializeGame,
  } = useGame();
  const { playAI, stopAI, resetDecision, isAIRunning, lastDecision } =
    useAIAgent(gameState, advance, { stepDelay: 160 });

  const [aiRounds, setAiRounds] = useState<number>(10);
  const swipeAreaRef = useRef<HTMLDivElement | null>(null);

  const handleRestart = useCallback(() => {
    stopAI();
    resetDecision();
    initializeGame();
  }, [initializeGame, resetDecision, stopAI]);

  const handleUndo = useCallback(() => {
    stopAI();
    undo();
  }, [stopAI, undo]);

  const handleAIClick = useCallback(() => {
    if (isAIRunning) {
      stopAI();
    } else {
      playAI(aiRounds);
    }
  }, [aiRounds, isAIRunning, playAI, stopAI]);

  // 键盘操作：支持方向键、WASD、Ctrl/Cmd+Z 撤回、Esc 停止 AI
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isAIRunning) {
          stopAI();
        } else if (gameState.showWinModal) {
          continueAfterWin();
        }
        return;
      }

      const target = event.target as HTMLElement | null;
      const isFormElement =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'SELECT' ||
        target?.tagName === 'TEXTAREA';

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        if (!isFormElement && canUndo) {
          event.preventDefault();
          handleUndo();
        }
        return;
      }

      if (
        isFormElement ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isAIRunning ||
        gameState.gameOver ||
        gameState.showWinModal
      ) {
        return;
      }

      let direction: Direction | null = null;
      switch (event.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          direction = 'up';
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          direction = 'down';
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          direction = 'left';
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          direction = 'right';
          break;
        default:
          return;
      }

      if (event.key.startsWith('Arrow')) {
        event.preventDefault();
      }

      advance(direction);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [
    advance,
    canUndo,
    continueAfterWin,
    gameState.gameOver,
    gameState.showWinModal,
    handleUndo,
    isAIRunning,
    stopAI,
  ]);

  // 移动端触摸操作：含死区阈值、单指追踪与 touchcancel 清理
  useEffect(() => {
    const swipeArea = swipeAreaRef.current;
    if (!swipeArea) return;

    let activeTouchId: number | null = null;
    let startX = 0;
    let startY = 0;

    const cleanupTouchListeners = () => {
      activeTouchId = null;
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchCancel);
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (activeTouchId !== null) {
        event.preventDefault();
      }
    };

    const handleTouchEnd = (event: TouchEvent) => {
      if (activeTouchId === null) return;

      const touch = Array.from(event.changedTouches).find(
        (item) => item.identifier === activeTouchId
      );
      cleanupTouchListeners();

      if (
        !touch ||
        isAIRunning ||
        gameState.gameOver ||
        gameState.showWinModal
      ) {
        return;
      }

      const deltaX = touch.clientX - startX;
      const deltaY = touch.clientY - startY;

      if (
        Math.abs(deltaX) < SWIPE_THRESHOLD &&
        Math.abs(deltaY) < SWIPE_THRESHOLD
      ) {
        return;
      }

      const direction: Direction =
        Math.abs(deltaY) > Math.abs(deltaX)
          ? deltaY < 0
            ? 'up'
            : 'down'
          : deltaX < 0
            ? 'left'
            : 'right';

      advance(direction);
    };

    const handleTouchCancel = () => {
      cleanupTouchListeners();
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (
        isAIRunning ||
        gameState.gameOver ||
        gameState.showWinModal ||
        event.touches.length !== 1
      ) {
        return;
      }

      const touch = event.touches[0];
      activeTouchId = touch.identifier;
      startX = touch.clientX;
      startY = touch.clientY;

      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleTouchEnd);
      window.addEventListener('touchcancel', handleTouchCancel);
    };

    swipeArea.addEventListener('touchstart', handleTouchStart, {
      passive: true,
    });

    return () => {
      swipeArea.removeEventListener('touchstart', handleTouchStart);
      cleanupTouchListeners();
    };
  }, [advance, gameState.gameOver, gameState.showWinModal, isAIRunning]);

  const showAIStatus = isAIRunning || lastDecision !== null;

  return (
    <main className="game-container">
      <header className="game-header">
        <h1 className="game-title">2048</h1>
        <div className="stat-card" aria-live="polite">
          <span className="stat-label">分数</span>
          <div className="stat-value-wrapper">
            <span className="stat-value">{gameState.score}</span>
            {gameState.scoreAnimation && (
              <span
                key={gameState.scoreAnimation.key}
                className="score-addition"
                aria-hidden="true"
              >
                +{gameState.scoreAnimation.points}
              </span>
            )}
          </div>
        </div>
        <div
          key={`best-${gameState.highScoreCelebrationKey ?? 0}`}
          className={`stat-card${gameState.highScoreCelebrationKey ? ' stat-card-record' : ''}`}
          aria-live="polite"
        >
          <span className="stat-label">最高分</span>
          <span className="stat-value">{gameState.highestScore}</span>
        </div>
        <div className="stat-card" aria-live="polite">
          <span className="stat-label">步数</span>
          <span className="stat-value">{gameState.steps}</span>
        </div>
      </header>

      <section className="controls-bar" aria-label="游戏控制">
        <button
          type="button"
          className="action-btn"
          onClick={handleUndo}
          disabled={!canUndo || isAIRunning}
        >
          撤回
        </button>
        <button type="button" className="action-btn" onClick={handleRestart}>
          再来一局
        </button>
        <div className="ai-controls">
          <select
            className="ai-select"
            aria-label="AI 运行步数"
            value={aiRounds === Infinity ? 'infinity' : String(aiRounds)}
            onChange={(event) => {
              const val = event.target.value;
              setAiRounds(val === 'infinity' ? Infinity : Number(val));
            }}
            disabled={isAIRunning}
          >
            {AI_ROUND_OPTIONS.map((option) => (
              <option
                key={option.label}
                value={
                  option.value === Infinity ? 'infinity' : String(option.value)
                }
              >
                AI {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`action-btn ai-run-btn ${isAIRunning ? 'action-btn-active' : 'action-btn-primary'}`}
            onClick={handleAIClick}
            disabled={gameState.gameOver || gameState.showWinModal}
          >
            {isAIRunning ? '停止 AI' : '开始 AI'}
          </button>
        </div>
      </section>

      <div
        className={`ai-status-collapse${showAIStatus ? ' ai-status-open' : ''}`}
        aria-hidden={!showAIStatus}
      >
        <div className="ai-status-inner">
          <div className="ai-status" aria-live="polite">
            {isAIRunning ? 'AI 思考运行中 · ' : ''}
            {lastDecision
              ? `上次决策：向${DIRECTION_LABELS[lastDecision.move]}（局面评估 ${lastDecision.score}）`
              : '正在评估最佳移动...'}
          </div>
        </div>
      </div>

      <div ref={swipeAreaRef} className="board-wrapper">
        <GameGrid tiles={gameState.tiles} />
      </div>

      <footer className="game-info">
        <p>使用方向键 / WASD 或在棋盘上滑动移动方块，Ctrl/Cmd+Z 可撤回。</p>
        <p>相同数字碰撞合并，挑战 {WIN_TARGET} 与更高分！</p>
      </footer>

      {gameState.showWinModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="win-modal-title"
        >
          <div className="modal-card modal-card-win">
            <h2 id="win-modal-title">恭喜达成 {WIN_TARGET}！</h2>
            <p>当前得分：{gameState.score}</p>
            <p>累计步数：{gameState.steps}</p>
            <div className="modal-actions">
              <button
                type="button"
                className="action-btn action-btn-primary"
                onClick={continueAfterWin}
              >
                继续挑战
              </button>
              <button
                type="button"
                className="action-btn"
                onClick={handleRestart}
              >
                再来一局
              </button>
            </div>
          </div>
        </div>
      )}

      {gameState.gameOver && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-modal-title"
        >
          <div className="modal-card">
            <h2 id="gameover-modal-title">游戏结束</h2>
            <p>最终得分：{gameState.score}</p>
            <p>历史最高：{gameState.highestScore}</p>
            <p>总步数：{gameState.steps}</p>
            <div className="modal-actions">
              {canUndo && (
                <button
                  type="button"
                  className="action-btn"
                  onClick={handleUndo}
                >
                  撤回一步
                </button>
              )}
              <button
                type="button"
                className="action-btn action-btn-primary"
                onClick={handleRestart}
              >
                重新开始
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export default GameController;
