# TwinPay

【业务场景与角色设定】
我们正在打造一款面向香港及东南亚跨境贸易企业的现代收单与分账结算平台（参考 Mercury Bank、Airwallex 和 Wise 的交互体验）。
核心模式是“信息流与资金流分离”：我们作为收单代理商，上游对接持牌清结算机构的分账系统，不直接碰触商户本金，而是通过系统为 B 端商户（同时拥有线下 POS 机和线上独立站收款）提供：实时分账账单展示、多币种余额看板、跨币种汇兑锁汇试算、一键触发上游提现指令，以及商户 KYC 进件审核。
【视觉与现代 UI 规范 — 告别死板后台】
1. 布局与质感：采用 Bento Grid（模块化便当盒卡片布局），主背景使用柔和的浅灰白（#F6F7F9），卡片采用 16px 大圆角、1px 极细边框（border-slate-200/80）与细腻弥散阴影。
2. 金融数字排版：所有金额数字启用等宽字体（tabular-nums），采用“主次字号分离”（例如 3,412 使用 text-3xl font-bold，小数部分 .50 SGD 使用 text-lg text-slate-400）。
3. 顶部极简导航：左侧显示品牌 Logo（NexusPay Split），右侧仅保留一个干净的【语言切换胶囊：简体 / 繁體 / EN】和当前登录商户信息（Harbour Cross-Border Trading Ltd | ID: M88001）。
4. 底部悬浮控制岛（Floating Glass Dock）：在屏幕底部居中放置一个半透明毛玻璃悬浮胶囊导航条（backdrop-blur-md bg-slate-900/90 text-white），提供三个一键切换按钮：
   - 按钮 1：【🏪 下游商户端视角】
   - 按钮 2：【🛡️ 代理商管理后端】
   - 按钮 3：【⚡ 闪电模拟收款 500 SGD】（点击后直接调用 Supabase 插入一笔新的 500 SGD Alipay+ 线上收单记录，自动按该商户费率计算分账并累加到 pending_balance，同时弹出优雅的实时通知 Toast）。
请先基于已连接的 Supabase 数据库搭建这个整体框架、底部悬浮控制岛和左右导航骨架，确保风格极其现代、通透、高级。

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://twinpay.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a3471f87-862b-4c66-b824-5928379ae296).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone https://github.com/okstation/twinpay.git
cd twinpay
./start-local.command
```

macOS 用户也可以直接在访达中双击仓库根目录的 `start-local.command`（首次如遇系统拦截，右键选择“打开”一次即可）。脚本会自动：

1. 在本地工作区干净时执行 `git pull --ff-only` 拉取最新代码；
2. 检测 `node_modules` 与锁文件，按需运行 `bun install --frozen-lockfile`（无 Bun 时回退到 `npm install`）；
3. 启动开发服务器并在就绪后自动打开 `http://localhost:8080`。

常用环境变量开关：`TWINPAY_SKIP_PULL=1`（跳过自动拉取）、`TWINPAY_NO_OPEN=1`（不自动打开浏览器）、`PORT=8080`（默认打开的端口）。

手动启动命令（请勿在 macOS 默认 `zsh` 中复制行内 `#` 注释）：

```sh
bun install --frozen-lockfile
bun run dev
```

如需本地调试服务端演示数据接口（`src/lib/merchant-data.functions.ts`），请在本地 `.env` 中补充 `SUPABASE_SERVICE_ROLE_KEY`（切勿提交到仓库）。

