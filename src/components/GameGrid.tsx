import React, { useMemo } from 'react';
import {
  GRID_SIZE,
  getTileBackgroundColor,
  getTileTextColor,
} from '../constants/game';
import type { Tile } from '../types/game';

interface GameGridProps {
  tiles: Tile[];
}

interface RenderTile {
  id: number;
  value: number;
  row: number;
  col: number;
  isNew?: boolean;
  isMerged?: boolean;
  isUndoAppear?: boolean;
  isMergingSource?: boolean;
}

const BACKGROUND_CELLS = Array.from(
  { length: GRID_SIZE * GRID_SIZE },
  (_, index) => index
);

const getDigitClass = (value: number): string => {
  const digits = String(value).length;
  if (digits >= 5) return 'tile-digits-5';
  if (digits === 4) return 'tile-digits-4';
  if (digits === 3) return 'tile-digits-3';
  return '';
};

const GameGrid: React.FC<GameGridProps> = ({ tiles }) => {
  const renderTiles = useMemo<RenderTile[]>(() => {
    const flat: RenderTile[] = [];

    for (const tile of tiles) {
      if (tile.mergedFrom) {
        for (const source of tile.mergedFrom) {
          flat.push({
            id: source.id,
            value: source.value,
            row: source.row,
            col: source.col,
            isMergingSource: true,
          });
        }
      }

      flat.push({
        id: tile.id,
        value: tile.value,
        row: tile.row,
        col: tile.col,
        isNew: tile.isNew,
        isMerged: tile.isMerged,
        isUndoAppear: tile.isUndoAppear,
      });
    }

    // 保持稳定的 DOM 节点顺序，确保 CSS transform 过渡在每次移动时可靠触发
    flat.sort((a, b) => a.id - b.id);
    return flat;
  }, [tiles]);

  return (
    <div
      className="game-board"
      role="grid"
      aria-label="2048 游戏棋盘"
      style={{ '--grid-size': GRID_SIZE } as React.CSSProperties}
    >
      <div className="grid-background" aria-hidden="true">
        {BACKGROUND_CELLS.map((cellIndex) => (
          <div key={cellIndex} className="grid-cell" />
        ))}
      </div>

      <div className="tile-layer">
        {renderTiles.map((tile) => {
          const tilePositionStyle = {
            '--row': tile.row,
            '--col': tile.col,
            zIndex: tile.isMerged ? 6 : tile.isMergingSource ? 4 : 5,
          } as React.CSSProperties;

          const innerClassName = [
            'tile-inner',
            getDigitClass(tile.value),
            tile.isNew ? 'tile-new' : '',
            tile.isMerged ? 'tile-merged' : '',
            tile.isUndoAppear ? 'tile-undo-appear' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div
              key={tile.id}
              className="tile"
              style={tilePositionStyle}
              role={tile.isMergingSource ? undefined : 'gridcell'}
              aria-hidden={tile.isMergingSource || undefined}
            >
              <div
                className={innerClassName}
                style={{
                  backgroundColor: getTileBackgroundColor(tile.value),
                  color: getTileTextColor(tile.value),
                }}
              >
                {tile.value}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default GameGrid;
