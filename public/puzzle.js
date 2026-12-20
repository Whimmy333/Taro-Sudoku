/* ============================================================
   出题和推理。不碰页面，index.html 和 scripts/make-bank.mjs 都用它
   棋盘是一维数组，长度 n*n；每格存配料编号 0..n-1，空格存 -1
   ============================================================ */
const Puzzle = (() => {
  const EMPTY = -1;

  // 每一关：n = 边长，clues = 最少保留几个已知格，min/max = 解题需要几步中间推理
  const LEVELS = [
    { n: 4, clues: 8, min: 0, max: 0 },
    { n: 4, clues: 7, min: 1, max: 1 },
    { n: 4, clues: 6, min: 2, max: 2 },
    { n: 4, clues: 0, min: 3, max: 5 },
    { n: 5, clues: 12, min: 0, max: 1 },
    { n: 5, clues: 11, min: 1, max: 2 },
    { n: 5, clues: 10, min: 2, max: 3 },
    { n: 5, clues: 9, min: 3, max: 4 },
    { n: 5, clues: 0, min: 4, max: 6 },
    { n: 5, clues: 0, min: 6, max: 25 },
  ];

  const range = n => [...Array(n).keys()];
  const rowCells = (n, r) => range(n).map(c => r * n + c);
  const colCells = (n, c) => range(n).map(r => r * n + c);

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 第 i 格还能放哪些配料
  function options(g, n, i) {
    const used = new Set();
    for (const j of rowCells(n, Math.floor(i / n))) used.add(g[j]);
    for (const j of colCells(n, i % n)) used.add(g[j]);
    return range(n).filter(v => !used.has(v));
  }

  // 回溯法：随机填满整个棋盘，每次先填选择最少的格子
  function fill(g, n) {
    let spot = -1, choices = null;
    for (let i = 0; i < n * n; i++) {
      if (g[i] !== EMPTY) continue;
      const o = options(g, n, i);
      if (!choices || o.length < choices.length) { spot = i; choices = o; }
    }
    if (spot < 0) return true;
    for (const v of shuffle(choices)) {
      g[spot] = v;
      if (fill(g, n)) return true;
    }
    g[spot] = EMPTY;
    return false;
  }

  // 像人一样找下一步。返回 { i, v }；如果是靠某一行/列推出来的，还带 line
  function nextStep(g, n, target) {
    const only = options(g, n, target);
    if (g[target] === EMPTY && only.length === 1) return { i: target, v: only[0] };
    // 某一行/列里，某种配料只剩一个位置可放
    for (const isRow of [true, false]) for (let k = 0; k < n; k++) {
      const cells = isRow ? rowCells(n, k) : colCells(n, k);
      for (let v = 0; v < n; v++) {
        if (cells.some(j => g[j] === v)) continue;
        const spots = cells.filter(j => g[j] === EMPTY && options(g, n, j).includes(v));
        if (spots.length === 1) return { i: spots[0], v, line: { isRow, k, cells } };
      }
    }
    // 某一格只剩一种配料可放
    for (let i = 0; i < n * n; i++) {
      if (g[i] !== EMPTY) continue;
      const o = options(g, n, i);
      if (o.length === 1) return { i, v: o[0] };
    }
    return null;
  }

  // 这一步用到了哪些"之前推出来的格子"，用来删掉没用的步骤
  function reasons(g, n, step, given) {
    const found = new Set();
    const note = j => { if (!given[j]) found.add(j); };
    const holder = (cells, v) => {
      const all = cells.filter(j => g[j] === v);
      return all.find(j => given[j]) ?? all[0];
    };
    if (!step.line) {
      const seen = [...rowCells(n, Math.floor(step.i / n)), ...colCells(n, step.i % n)];
      for (let v = 0; v < n; v++) if (v !== step.v) note(holder(seen, v));
    } else {
      for (const j of step.line.cells) {
        if (j === step.i) continue;
        if (g[j] !== EMPTY) note(j);
        else note(holder(step.line.isRow ? colCells(n, j % n) : rowCells(n, Math.floor(j / n)), step.v));
      }
    }
    return found;
  }

  // 一路推到 ?，返回必要的步骤（最后一步就是 ? 本身）；推不出来返回 null
  function solve(clues, n, target) {
    const g = clues.slice(), given = g.map(v => v !== EMPTY), steps = [];
    let step;
    while ((step = nextStep(g, n, target))) {
      step.needs = reasons(g, n, step, given);
      steps.push(step);
      g[step.i] = step.v;
      if (step.i === target) break;
    }
    if (!step) return null;
    const needed = new Set([target]);
    for (const s of steps.slice().reverse()) if (needed.has(s.i)) s.needs.forEach(j => needed.add(j));
    return steps.filter(s => needed.has(s.i));
  }

  // 出一题：先填满，再一格格挖掉；挖完推不出 ? 就放回去，所以答案一定唯一
  function attempt(level) {
    const { n, clues } = level, full = Array(n * n).fill(EMPTY);
    fill(full, n);
    const target = Math.floor(Math.random() * n * n), g = full.slice();
    g[target] = EMPTY;
    let left = n * n - 1;
    for (const i of shuffle(range(n * n).filter(i => i !== target))) {
      if (left <= clues) break;
      g[i] = EMPTY;
      if (solve(g, n, target)) left--; else g[i] = full[i];
    }
    return { n, target, clues: g, full, answer: full[target], size: solve(g, n, target).length - 1 };
  }

  // 难度不对就重出；试很多次都没有，就用最接近的那题
  function make(levelNo) {
    const L = LEVELS[levelNo - 1];
    let best = null, bestGap = Infinity;
    for (let k = 0; k < 150; k++) {
      const p = attempt(L), gap = Math.max(L.min - p.size, p.size - L.max, 0);
      if (gap < bestGap) { best = p; bestGap = gap; }
      if (!gap) break;
    }
    best.level = levelNo;
    best.order = shuffle(range(best.n));
    return best;
  }

  return { EMPTY, LEVELS, make, solve, nextStep, options, rowCells, colCells };
})();
