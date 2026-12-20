/* 数据库和榜单。两个榜：solo 答题榜，duel 对战榜 */

let ready;
export function setup(db) {            // 两张表，第一次用到时自动建
  ready ??= db.batch([
    // 每个榜、每个国家 / 地区一行：答对（或赢）了几次，一共几次
    db.prepare('CREATE TABLE IF NOT EXISTS ranks (kind TEXT, code TEXT, ok INTEGER NOT NULL, total INTEGER NOT NULL, PRIMARY KEY (kind, code)) WITHOUT ROWID'),
    // 世界赛正在进行的局，打完就删
    db.prepare('CREATE TABLE IF NOT EXISTS rounds (id TEXT PRIMARY KEY, code TEXT, questions TEXT NOT NULL, step INTEGER NOT NULL, sent INTEGER NOT NULL) WITHOUT ROWID'),
  ]).catch(e => { ready = null; throw e; });
  return ready;
}

export const add = (db, kind, code, ok, total) => db.prepare(
  'INSERT INTO ranks VALUES (?1, ?2, ?3, ?4) ON CONFLICT (kind, code) DO UPDATE SET ok = ok + ?3, total = total + ?4'
).bind(kind, code, ok, total);

/* 得分 = 正确率（或胜率），但次数少的先往 50 分靠。
   相当于每个国家一开始就有 20 次、成功 10 次，
   这样只玩 1 次就赢的不会直接第一，玩的人多了这 20 次就没什么影响 */
const scoreOf = (ok, total) => (ok + 10) / (total + 20) * 100;

let cache = { at: 0, ranks: null };    // 缓存 10 秒，省数据库额度
export async function getRanks(db, fresh) {
  if (fresh || Date.now() - cache.at > 10_000) {
    const { results } = await db.prepare('SELECT kind, code, ok, total FROM ranks').all();
    const list = kind => results.filter(r => r.kind === kind)
      .map(r => ({ code: r.code, total: r.total, score: scoreOf(r.ok, r.total) }))
      .sort((a, b) => b.score - a.score || b.total - a.total);
    cache = { at: Date.now(), ranks: { solo: list('solo'), duel: list('duel') } };
  }
  return cache.ranks;
}
