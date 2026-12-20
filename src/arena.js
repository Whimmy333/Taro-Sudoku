/* ============================================================
   对战大厅。全世界的玩家都连到同一个 Arena，它负责：
   配对 -> 给两个人发同样的 5 题 -> 判分 -> 告诉两边结果 -> 记到对战榜

   玩家发来：join（可带房间号）、answer、ping
   大厅发出：waiting、match、next、done、rival、end
   ============================================================ */
import { DurableObject } from 'cloudflare:workers';
import { SECONDS, GRACE, ROUND, newRound, forPlayer } from './game.js';
import { setup, add, getRanks } from './ranks.js';

const STALE = 20_000;                  // 网页每 5 秒 ping 一次，20 秒没动静就当掉线

export class Arena extends DurableObject {
  queue = [];                          // 等随机对手的人
  rooms = new Map();                   // 好友房：房间号 -> 等着的人

  async fetch(request) {
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    const me = { ws: server, code: request.headers.get('x-code') || null, ip: request.headers.get('x-ip'), seen: Date.now(), joined: false, match: null };
    server.addEventListener('message', e => this.hear(me, e.data));
    server.addEventListener('close', () => this.leave(me));
    server.addEventListener('error', () => this.leave(me));
    return new Response(null, { status: 101, webSocket: client });
  }

  hear(me, text) {
    let m;
    try { m = JSON.parse(text); } catch { return; }
    me.seen = Date.now();
    if (m?.type === 'join') this.join(me, m.room);
    if (m?.type === 'answer') this.judge(me, m.step, m.pick);
  }

  /* ---------- 配对 ---------- */
  join(me, room) {
    if (me.joined) return;
    me.joined = true;
    const here = p => p && Date.now() - p.seen < STALE;
    if (/^[a-z0-9]{6}$/.test(room || '')) {
      const host = this.rooms.get(room);
      if (here(host)) { this.rooms.delete(room); return this.begin(host, me, true); }
      this.rooms.set(room, me);
    } else {
      this.queue = this.queue.filter(here);
      const rival = this.queue.shift();
      if (rival) return this.begin(rival, me, false);
      this.queue.push(me);
    }
    send(me, { type: 'waiting' });
  }

  /* ---------- 比赛 ---------- */
  begin(a, b, friends) {
    // 好友房和同一个网络的两个人照样能玩，但不计入榜单，免得自己跟自己刷分
    const match = { players: [a, b], questions: newRound(), skip: friends ? 'friends' : a.ip === b.ip ? 'same_network' : null, over: false };
    a.rival = b; b.rival = a;
    for (const p of match.players) {
      Object.assign(p, { match, marks: [], ms: 0 });
      send(p, { type: 'match', code: p.code, rival: p.rival.code, seconds: SECONDS, puzzle: forPlayer(match.questions[0]) });
      this.ask(p);
    }
  }
  ask(p) {                             // 开始给这个人计时
    p.sent = Date.now();
    p.timer = setTimeout(() => {
      if (Date.now() - p.seen > STALE) this.leave(p);
      else this.judge(p, p.marks.length, null);
    }, (SECONDS + GRACE) * 1000);
  }
  judge(p, step, pick) {
    const match = p.match;
    if (!match || match.over || step !== p.marks.length || step >= ROUND) return;
    clearTimeout(p.timer);
    const good = pick === match.questions[step].answer;
    p.marks.push(good);
    p.ms += Math.min(Date.now() - p.sent, SECONDS * 1000);
    send(p.rival, { type: 'rival', marks: p.marks });
    if (p.marks.length < ROUND) {
      send(p, { type: 'next', good, puzzle: forPlayer(match.questions[step + 1]) });
      return this.ask(p);
    }
    send(p, { type: 'done', good });
    if (p.rival.marks.length === ROUND) this.finish(match);
  }
  leave(p) {                           // 断线或关掉网页：等的人移出队伍，比赛中的算输
    this.queue = this.queue.filter(q => q !== p);
    for (const [room, host] of this.rooms) if (host === p) this.rooms.delete(room);
    if (p.match && !p.match.over && p.marks.length < ROUND) this.finish(p.match, p);   // 5 题都答完再走的，不算中途退出
  }
  async finish(match, quitter) {
    match.over = true;
    const [a, b] = match.players;
    clearTimeout(a.timer); clearTimeout(b.timer);
    const ok = p => p.marks.filter(Boolean).length;
    // 答对多的赢；一样多就比谁快；两个人都 0 分算平手
    const lead = ok(a) - ok(b) || (ok(a) ? b.ms - a.ms : 0);
    const winner = quitter ? quitter.rival : lead > 0 ? a : lead < 0 ? b : null;

    let ranks = null;
    try {
      await setup(this.env.DB);
      if (winner && !match.skip) {
        const jobs = match.players.filter(p => p.code).map(p => add(this.env.DB, 'duel', p.code, p === winner ? 1 : 0, 1));
        if (jobs.length) await this.env.DB.batch(jobs);
      }
      ranks = await getRanks(this.env.DB, true);
    } catch (e) { console.error(e); }   // 榜单出错也要把输赢告诉玩家

    for (const p of match.players) {
      send(p, {
        type: 'end', result: !winner ? 'draw' : p === winner ? 'win' : 'lose', left: !!quitter, skip: match.skip,
        you: { ok: ok(p), ms: p.ms }, rival: { ok: ok(p.rival), ms: p.rival.ms }, ranks,
      });
      try { p.ws.close(1000); } catch { /* 已经断了 */ }
    }
  }
}

function send(p, message) {
  try { p.ws.send(JSON.stringify(message)); } catch { /* 对方已经断线，close 事件会处理 */ }
}
