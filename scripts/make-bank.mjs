// 提前出好世界赛的题，存到 src/bank.json。运行：npm run bank
// 为什么要提前出：免费服务器每次只给 10 毫秒计算时间，现场出难题来不及
import { readFileSync, writeFileSync } from 'node:fs';

const code = readFileSync(new URL('../public/puzzle.js', import.meta.url), 'utf8');
const Puzzle = new Function(code + '; return Puzzle;')();

const ROUND_LEVELS = [2, 4, 6, 8, 10];   // 世界赛一局 5 题，各用哪一关的难度
const PER_LEVEL = 200;

const bank = ROUND_LEVELS.map(level => Array.from({ length: PER_LEVEL }, () => {
  const p = Puzzle.make(level);
  // [已知格（. 是空格）, ? 的位置, 答案]
  return [p.clues.map(v => (v < 0 ? '.' : v)).join(''), p.target, p.answer];
}));

const text = '[\n' + bank.map(level => '[' + level.map(q => JSON.stringify(q)).join(',\n') + ']').join(',\n') + '\n]\n';
writeFileSync(new URL('../src/bank.json', import.meta.url), text);
console.log(`已生成 ${bank.flat().length} 题`);
