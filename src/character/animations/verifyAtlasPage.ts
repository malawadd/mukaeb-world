import { CELL, DIRECTIONS } from './framing';

export function verifyAtlasPage(canvas: HTMLCanvasElement, label: string, emptyRows: readonly boolean[], directions: readonly number[] = DIRECTIONS) {
  if (canvas.width !== CELL * directions.length || canvas.height !== CELL * emptyRows.length) {
    throw new Error(`${label} has unexpected page dimensions`);
  }
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
  if (!pixels) throw new Error('Could not inspect the exported PNG');
  for (const [row, mayBeEmpty] of emptyRows.entries()) {
    for (const [column, direction] of directions.entries()) {
      let minX = CELL, minY = CELL, maxX = -1, maxY = -1;
      for (let y = 0; y < CELL; y++) {
        const start = ((y + row * CELL) * canvas.width + column * CELL) * 4 + 3;
        for (let x = 0; x < CELL; x++) {
          if (!pixels[start + x * 4]) continue;
          minX = Math.min(minX, x); minY = Math.min(minY, y);
          maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
        }
      }
      const cell = `${label} row ${row + 1} facing ${direction}`;
      if ((maxX === -1) !== mayBeEmpty) throw new Error(`${cell} has unexpected transparency`);
      if (!mayBeEmpty && (minX < 8 || minY < 8 || maxX >= CELL - 8 || maxY >= CELL - 8)) {
        throw new Error(`${cell} has insufficient padding (${minX}, ${minY})–(${maxX}, ${maxY})`);
      }
    }
  }
}
