import type { Cell } from '../types';

type LaneStyle = {
  color: string;
  cellWidth: number;
  height: number;
  muted: boolean;
  hidden?: boolean[];
  borders?: number[];
};

const GRID = ['#ffffff06', '#ffffff0d', '#ffffff1a'];

function scaleOf(cells: Array<Cell | undefined>) {
  let low = Infinity;
  let high = -Infinity;
  let count = 1;
  for (const cell of cells) {
    if (!cell?.count) continue;
    count = Math.max(count, cell.count);
    if (cell.high !== null) high = Math.max(high, cell.high);
    if (cell.low !== null) low = Math.min(low, cell.low);
  }
  const pitched = high >= low;
  return (cell: Cell) =>
    pitched && cell.high !== null ? (cell.high - low) / Math.max(12, high - low) : cell.count / count;
}

function drawGrid(ctx: CanvasRenderingContext2D, length: number, { cellWidth, height }: LaneStyle) {
  for (let cycle = 0; cycle <= length; cycle++) {
    ctx.fillStyle = GRID[cycle % 8 === 0 ? 2 : cycle % 4 === 0 ? 1 : 0];
    if (cycle % 4 === 0 || cellWidth >= 8) ctx.fillRect(cycle * cellWidth, 0, 1, height);
  }
}

function drawRegions(ctx: CanvasRenderingContext2D, cells: Array<Cell | undefined>, style: LaneStyle, color: string) {
  const { cellWidth, height } = style;
  for (let start = 0; start < cells.length; start++) {
    if (!cells[start]?.count) continue;
    let end = start;
    while (cells[end + 1]?.count) end++;
    const x = start * cellWidth + 1;
    const width = (end - start + 1) * cellWidth - 2;
    ctx.fillStyle = `${color}17`;
    ctx.fillRect(x, 3, width, height - 6);
    ctx.fillStyle = `${color}66`;
    ctx.fillRect(x, 3, width, 1.5);
    start = end;
  }
}

// Diagonal hatch over the cycles where .during() keeps the block quiet.
function drawHidden(ctx: CanvasRenderingContext2D, hidden: boolean[], { cellWidth, height }: LaneStyle) {
  ctx.fillStyle = '#ffffff0f';
  for (let start = 0; start < hidden.length; start++) {
    if (!hidden[start]) continue;
    let end = start;
    while (hidden[end + 1]) end++;
    ctx.save();
    ctx.beginPath();
    ctx.rect(start * cellWidth, 0, (end - start + 1) * cellWidth, height);
    ctx.clip();
    for (let x = start * cellWidth - height; x < (end + 1) * cellWidth; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, height);
      ctx.lineTo(x + height, 0);
      ctx.lineTo(x + height + 2, 0);
      ctx.lineTo(x + 2, height);
      ctx.fill();
    }
    ctx.restore();
    start = end;
  }
}

export function drawLane(canvas: HTMLCanvasElement, cells: Array<Cell | undefined>, style: LaneStyle) {
  const { cellWidth, height } = style;
  const ratio = window.devicePixelRatio || 1;
  const width = cells.length * cellWidth;
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(ratio, ratio);
  const color = style.muted ? '#8a9199' : style.color;
  drawGrid(ctx, cells.length, style);
  if (style.hidden) drawHidden(ctx, style.hidden, style);
  ctx.fillStyle = '#ffffff40';
  style.borders?.forEach((cycle) => cycle > 0 && ctx.fillRect(cycle * cellWidth, 0, 1, height));
  drawRegions(ctx, cells, style, color);
  const level = scaleOf(cells);
  const gap = cellWidth >= 6 ? 1.5 : 0.5;
  cells.forEach((cell, cycle) => {
    const x = cycle * cellWidth + gap;
    if (!cell) {
      ctx.fillStyle = '#ffffff08';
      ctx.fillRect(x, height - 8, cellWidth - 2 * gap, 3);
      return;
    }
    if (!cell.count) return;
    const bar = (0.22 + 0.78 * level(cell)) * (height - 12);
    ctx.fillStyle = `${color}${cell.maybe ? '59' : 'd9'}`;
    ctx.fillRect(x, height - 5 - bar, Math.max(1, cellWidth - 2 * gap), bar);
  });
}
