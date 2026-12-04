/**
 * A sample pattern for the drawing of a QR code (drafts P13-G, P13-H). It is
 * not a real QR code: the prototype has no scan, and the card POKER-34 asks
 * only for a sample pattern. The pattern has the three finder squares of a QR
 * code, and the other cells come from the text, so the same nickname always
 * gives the same pattern. All functions are pure.
 */

/** The number of cells on one side (the size of a QR code of version 1). */
export const QR_SIZE = 21;

const FINDER_SIZE = 7;

/**
 * Makes the cells of the pattern for a text.
 * @param {string} text - for example a nickname
 * @returns {boolean[][]} QR_SIZE rows of QR_SIZE cells; true is a dark cell
 */
export function qrPattern(text) {
  let seed = hashOf(String(text));
  const rows = [];
  for (let row = 0; row < QR_SIZE; row += 1) {
    const cells = [];
    for (let column = 0; column < QR_SIZE; column += 1) {
      const finder = finderCell(row, column);
      if (finder !== null) {
        cells.push(finder);
        continue;
      }
      seed = nextSeed(seed);
      cells.push((seed >>> 16) % 100 < 45);
    }
    rows.push(cells);
  }
  return rows;
}

/** A cell of one of the three finder squares (top left, top right, bottom left), or null for a data cell. */
function finderCell(row, column) {
  const origins = [
    [0, 0],
    [0, QR_SIZE - FINDER_SIZE],
    [QR_SIZE - FINDER_SIZE, 0],
  ];
  for (const [top, left] of origins) {
    const y = row - top;
    const x = column - left;
    // The finder square and the light line around it.
    if (y >= -1 && y <= FINDER_SIZE && x >= -1 && x <= FINDER_SIZE) {
      const isInside = y >= 0 && y < FINDER_SIZE && x >= 0 && x < FINDER_SIZE;
      if (!isInside) {
        return false;
      }
      const ring = Math.min(y, x, FINDER_SIZE - 1 - y, FINDER_SIZE - 1 - x);
      return ring !== 1;
    }
  }
  return null;
}

function hashOf(text) {
  let hash = 2166136261;
  for (const character of text) {
    hash = Math.imul(hash ^ character.codePointAt(0), 16777619) >>> 0;
  }
  return hash;
}

function nextSeed(seed) {
  return (Math.imul(seed, 1103515245) + 12345) >>> 0;
}
