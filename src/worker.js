/* ============================================================
   服务器入口，跑在 Cloudflare Workers 上
   GET  /api/board   看榜单
   POST /api/start   世界赛：开一局，拿到第 1 题
   POST /api/answer  世界赛：交答案，拿到下一题
   GET  /api/duel    对战：连上大厅（WebSocket，见 arena.js）
   答案都由服务器判，网页只负责显示，所以改网页没法直接加分
   ============================================================ */
import { SECONDS, GRACE, ROUND, newRound, forPlayer } from './game.js';
import { setup, add, getRanks } from './ranks.js';
export { Arena } from './arena.js';

// 玩家在哪：Cloudflare 按网络位置给出两位代码，比如 SG
function countryOf(request) {
  const code = request.cf?.country;
  return /^[A-Z]{2}$/.test(code || '') && code !== 'XX' ? code : null;
}
const ipOf = request => request.headers.get('cf-connecting-ip') || 'local';   // 只用来限速和判断是不是同一个网络，不存
const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

/* ---------- 世界赛 ---------- */
async function start(request, env) {
  const id = crypto.randomUUID(), code = countryOf(request), questions = newRound(), now = Date.now();
  const jobs = [env.DB.prepare('INSERT INTO rounds VALUES (?, ?, ?, 0, ?)').bind(id, code, JSON.stringify(questions), now)];
  // 开局就先把 5 题算进总数，这样打到一半退出不会占便宜
  if (code) jobs.push(add(env.DB, 'solo', code, 0, ROUND));
  // 偶尔清理一下没打完的局
  if (Math.random() < 0.02) jobs.push(env.DB.prepare('DELETE FROM rounds WHERE sent < ?').bind(now - 3600_000));
  await env.DB.batch(jobs);
  return json({ id, code, seconds: SECONDS, puzzle: forPlayer(questions[0]) });
}
async function answer(request, env) {
  const { id, step, pick } = await request.json().catch(() => ({}));
  if (typeof id !== 'string' || !Number.isInteger(step)) return json({ error: 'bad_request' }, 400);
  const round = await env.DB.prepare('SELECT * FROM rounds WHERE id = ?').bind(id).first();
  if (!round || round.step !== step) return json({ error: 'round_over' }, 409);

  const now = Date.now(), questions = JSON.parse(round.questions), last = step === ROUND - 1;
  // 带上 step 一起改：同一题交两次，只有第一次算数
  const claim = last
    ? env.DB.prepare('DELETE FROM rounds WHERE id = ? AND step = ?').bind(id, step)
    : env.DB.prepare('UPDATE rounds SET step = step + 1, sent = ?3 WHERE id = ?1 AND step = ?2').bind(id, step, now);
  if ((await claim.run()).meta.changes !== 1) return json({ error: 'round_over' }, 409);

  const good = pick === questions[step].answer && now - round.sent <= (SECONDS + GRACE) * 1000;
  if (good && round.code) await add(env.DB, 'solo', round.code, 1, 0).run();
  return json(last ? { good, ranks: await getRanks(env.DB, true) } : { good, puzzle: forPlayer(questions[step + 1]) });
}

/* ---------- 入口 ---------- */
export default {
  async fetch(request, env) {
    const route = `${request.method} ${new URL(request.url).pathname}`;
    try {
      await setup(env.DB);
      if (route === 'GET /api/board') {
        // 网页每次打开都会来拿一次榜单，所以在这里记一条日志，只有国家和浏览器语言
        const language = (request.headers.get('accept-language') || '').split(/[,;]/)[0];
        console.log({ message: 'open', country: countryOf(request) || '', language });
        return json({ you: countryOf(request), ranks: await getRanks(env.DB) });
      }
      if (route === 'POST /api/answer') return await answer(request, env);
      if (route === 'POST /api/start' || route === 'GET /api/duel') {
        const { success } = await env.START_LIMIT.limit({ key: ipOf(request) });
        if (!success) return json({ error: 'slow_down' }, 429);
        if (route === 'POST /api/start') return await start(request, env);
        if (request.headers.get('upgrade') !== 'websocket') return json({ error: 'bad_request' }, 400);
        const headers = new Headers(request.headers);
        headers.set('x-code', countryOf(request) || '');
        headers.set('x-ip', ipOf(request));
        return env.ARENA.getByName('main').fetch(new Request(request, { headers }));
      }
      return json({ error: 'not_found' }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: 'server' }, 500);
    }
  },
};
