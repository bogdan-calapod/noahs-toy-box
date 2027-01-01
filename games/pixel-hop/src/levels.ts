/** Three levels, built from little pieces so every jump is one the hero can make (up to 3 tiles up, 3 tiles across). */
export const ROWS = 12;
export type Ent = { k: 'E' | 'S' | 'o'; x: number; y: number }; // tile column and row
export type Level = { w: number; cols: string[][]; ents: Ent[]; flag: number; start: number };

class Builder {
  cols: string[][] = []; ents: Ent[] = []; h = 2;
  get x() { return this.cols.length; }
  private col(h: number) { const c = new Array<string>(ROWS).fill('.'); for (let r = ROWS - h; r < ROWS; r++) c[r] = '#'; this.cols.push(c); }
  /** flat ground, n columns, h tiles high */
  run(n: number, h = this.h) { this.h = h; const x0 = this.x; for (let i = 0; i < n; i++) this.col(h); return x0; }
  gap(n: number) { const x0 = this.x; for (let i = 0; i < n; i++) this.col(0); return x0; }
  put(x: number, up: number, ch: string) { while (this.cols.length <= x) this.col(0); this.cols[x][ROWS - 1 - up] = ch; }
  blocks(x: number, up: number, n: number) { for (let i = 0; i < n; i++) this.put(x + i, up, 'B'); }
  coins(x: number, up: number, n: number) { for (let i = 0; i < n; i++) this.ents.push({ k: 'o', x: x + i, y: ROWS - 1 - up }); }
  power(x: number, up: number) { this.ents.push({ k: 'S', x, y: ROWS - 1 - up }); }
  /** a patch of ground fenced by two 2-high rocks, with enemies walking back and forth between them */
  pen(n: number, count: number, h = this.h) {
    const x0 = this.run(n + 2, h);
    for (const dx of [0, n + 1]) { this.put(x0 + dx, h, 'R'); this.put(x0 + dx, h + 1, 'R'); }
    for (let i = 0; i < count; i++) this.ents.push({ k: 'E', x: x0 + 1 + Math.floor((i + .5) * n / count), y: ROWS - 1 - h });
    this.coins(x0 + 2, h + 3, n - 2);
    return x0;
  }
  finish(): Level { const x0 = this.run(16); return { w: this.x, cols: this.cols, ents: this.ents, flag: x0 + 6, start: 2 }; }
}

export function buildLevel(i: number): Level {
  const b = new Builder();
  if (i === 0) { // meadow
    b.run(14); b.coins(6, 3, 4);
    b.run(6); const g1 = b.gap(2); b.run(8); b.coins(g1 - 1, 5, 4);
    b.pen(8, 1);
    b.run(6, 3);
    const p = b.run(10, 3); b.blocks(p + 3, 5, 4); b.coins(p + 3, 8, 4); b.power(p + 5, 6);
    b.gap(3); const q = b.run(10, 2); b.coins(q + 2, 3, 6);
    b.pen(10, 2);
    b.run(4, 2); b.run(4, 3); b.run(4, 4); const g2 = b.gap(2); b.run(8, 3); b.coins(g2, 7, 2);
    b.pen(8, 1, 3);
    b.run(6, 2);
  } else if (i === 1) { // desert
    b.run(12); b.coins(5, 3, 5);
    b.gap(2); b.run(6); b.gap(3); b.run(6, 3); b.coins(b.x - 5, 4, 4);
    b.pen(8, 1);
    b.run(5, 2); b.gap(2); b.run(6, 4);
    const g = b.gap(5); b.blocks(g + 1, 3, 3); b.coins(g + 1, 5, 3);
    b.run(8, 3);
    b.pen(10, 3, 2);
    const p = b.run(8, 2); b.blocks(p + 2, 4, 3); b.power(p + 3, 5); b.coins(p + 2, 7, 3);
    b.pen(12, 2, 3);
    b.run(4, 3); b.run(4, 2); const g2 = b.gap(3); b.run(6, 2); b.coins(g2, 5, 3);
    b.pen(8, 2, 2);
    b.run(6, 2);
  } else { // snowy night
    b.run(12); b.coins(5, 3, 4);
    b.pen(8, 1);
    b.gap(2); b.run(4, 3); b.gap(2); b.run(4, 4); b.gap(2); b.run(6, 3); b.coins(b.x - 5, 4, 4);
    const s = b.run(10, 3); b.blocks(s + 2, 5, 2); b.blocks(s + 5, 6, 2); b.coins(s + 5, 8, 2);
    b.pen(12, 3, 2);
    const p = b.run(6, 2); b.blocks(p + 1, 4, 3); b.power(p + 2, 5);
    b.gap(3); b.run(5, 2);
    b.pen(10, 2, 2);
    b.run(4, 3); b.run(4, 4); b.run(4, 5); const g = b.gap(3); b.run(6, 4); b.coins(g, 8, 3);
    b.pen(10, 4, 2);
    b.run(6, 2);
  }
  return b.finish();
}
