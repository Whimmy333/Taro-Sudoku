/* 世界赛和对战共用的规则和出题 */
import bank from './bank.json';

export const SECONDS = 30;             // 每题限时
export const GRACE = 4;                // 给网络慢的人多留几秒
export const ROUND = bank.length;      // 一局几题

function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 从题库抽一题，再打乱行、列和配料，所以同一题每次看起来都不一样
function draw(list) {
  const [text, target, answer] = list[Math.floor(Math.random() * list.length)];
  const n = Math.sqrt(text.length), row = shuffled(n), col = shuffled(n), swap = shuffled(n);
  const flip = Math.random() < 0.5;    // 一半机会把行和列对调
  const move = i => {
    const r = row[Math.floor(i / n)], c = col[i % n];
    return flip ? c * n + r : r * n + c;
  };
  const clues = Array(n * n).fill(-1);
  [...text].forEach((ch, i) => { if (ch !== '.') clues[move(i)] = swap[+ch]; });
  return { n, clues, target: move(target), answer: swap[answer] };
}

export const newRound = () => bank.map(draw);                                  // 一局 5 题，越来越难
export const forPlayer = ({ n, clues, target }) => ({ n, clues, target });     // 发给玩家时去掉答案
