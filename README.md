# 芋球数独 Taro Sudoku

一个图形推理小游戏：每行每列，每种配料只出现一次，推出 **?** 是什么。可以自己闯关，也可以代表你的国家 / 地区和全世界的人比。

*A small logic game in the browser. No repeats in any row or column. Work out the **?**. Play alone, or play for your country.*

![游戏截图](screenshot.png)

**Win a duel and you get a bowl of dessert.**

<img src="dessert.png" width="320" alt="对战赢了，得到一碗糖水">

## 玩法

- **闯关**：分简单和困难，各 5 关，从 4×4 到 5×5。答对升一关，答错退一关。可以打草稿、要提示，答完有讲解。
- **糖水收藏**：闯关答对 1 题就能随时结束，换一碗糖水和一个解题技巧。一共 12 碗，计时和对战也能拿到。
- **计时**：6 分钟能答对几题？
- **世界**：5 题，每题 30 秒，正确率算进你所在地的**答题榜**。
- **对战**：和随机一个人实时比同样的 5 题，胜率算进**对战榜**。也可以发链接约朋友。

中文和英文可以切换，支持深色模式。电脑上可以按 `1`–`5` 选配料，答完按 `N` 下一题。

## 上线

世界榜和对战需要服务器，这里用的是 Cloudflare Workers，免费额度就够用。

1. 把这个文件夹传到 GitHub
2. 注册 [Cloudflare](https://dash.cloudflare.com)，打开 Workers & Pages → Create application → GitHub，选这个仓库
3. 部署命令用默认的 `npx wrangler deploy`，点 Deploy。数据库会自动建好
4. 打开它给你的 `workers.dev` 网址就能玩

以后每次改完推到 GitHub，网站会自动更新。

**在自己电脑上跑**（需要先装 [Node.js](https://nodejs.org)）：

```
npm install
npm run dev
```

只想玩闯关和计时的话，直接打开 `public/index.html` 就行，没有服务器时「世界」和「对战」会自动隐藏。

## 代码在哪

| 文件 | 做什么 |
|---|---|
| `public/index.html` | 整个网页：画面、操作、中英文文字 |
| `public/puzzle.js` | 出题，以及像人一样一步步推理 |
| `src/worker.js` | 服务器入口，世界模式的发题和判分 |
| `src/arena.js` | 对战大厅：配对、判分、算输赢 |
| `src/ranks.js` | 数据库和两个榜的算分 |
| `src/game.js` | 每题几秒、怎么从题库抽题 |
| `src/bank.json` | 提前出好的 1000 题，用 `npm run bank` 重新生成 |

想改的话，从这几处入手最简单：颜色在 `index.html` 最上面的 `:root`，文字在 `TEXT`，配料的样子在 `ART`，每关难度在 `puzzle.js` 的 `LEVELS`，简单和困难各用哪几关在 `LADDER`，糖水的样子在 `SWEETS`。

## 几个设计

- **题目保证能推出来**：先填满一个拉丁方阵，再一格格往外挖。每挖一格就重新推理一遍，推不出来就放回去。
- **答案由服务器判**：网页拿到的题目不带答案，限时和得分也由服务器算，改网页没法直接加分。
- **小国家不会一题就登顶**：得分 =（答对 + 10）÷（总数 + 20），题数少的先往 50 分靠。
- **中途退出不占便宜**：世界模式没答的算错，对战算输。
- **不能自己刷分**：好友对战、同一个网络的两个人，都不计入对战榜。
- **不存个人信息**：所在地由网络位置判断，只存每个国家 / 地区的总数。

已知的不足：有人写程序自动解题的话，这里挡不住。真遇到了，可以加 Cloudflare Turnstile 验证。
