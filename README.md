# 像素自习室 · Pixel Study Room

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite&logoColor=white)

一个像素 3D 风格的线上自习室模拟网站：设计你的像素小人，走进暖色木质图书馆大厅选一个座位坐下专注学习，在墙上日历管理每日任务、在成就栏收集并点亮像素徽章，用 8 维雷达图回顾全部学习历史。

## 功能特性

- **账号系统**：注册 / 登录 / 退出，「记住我」30 天；密码使用 bcrypt 哈希，登录态为 JWT（HttpOnly Cookie）；白天 / 夜晚主题偏好跟随账号同步。
- **像素 3D 形象设计**（`/avatar`）：肤色、发型、发色、上衣、下装、配饰、表情 7 组部件自由搭配；体素展示台实时预览（3D 挤出厚度 + 倒角高光 + 脚下投影），可保存为默认形象。
- **像素 3D 自习室**（`/room`）：2 列 × 3 桌 · 24 个座位；木质图书馆墙面、体素书架、3D 木窗、木地板与中央红地毯过道；体素长桌、木椅、桌面盆栽与黄铜台灯；8 秒轮询实时显示占座者形象；较宽屏幕（≥ 901px）显示墙边书架；墙面挂有可点击的像素日历与成就栏入口。
- **墙上日历与每日任务**：自习室墙上挂着一页像素日历（显示今天日期）。点击打开日历弹窗：月历上每天显示任务完成情况（`已完成/总数`，全部完成打勾）；选中任意一天可在「任务栏」添加任务、点击任务切换是否完成（完成时喷出像素花并记录完成时间，也可删除）。任务栏提供「沿用昨天任务」：读取前一天的任务并在勾选面板中挑选想沿用的项（支持全选 / 清空），一键复制到选中日期并重置为未完成；当天已有同名、昨天内重复或超出每日 50 条上限的项会被标记并自动跳过。所有任务按用户本地日期持久化保存，可切换月份回看每一天的完成记录；弹窗底部有「查看统计情况表」入口直达 `/stats`。
- **墙上成就栏**：墙上日历旁挂着成就栏入口（显示 2 行 × 5 列迷你预览与已点亮数）。点击打开成就弹窗：输入标题添加成就，创建时从 10 种卡通像素徽章（16×16，纯代码绘制）中随机生成一枚；成就栏可挂 2 行 × 5 列共 10 枚徽章，未点亮的成就是灰色，点击灰色徽章随机显示一句自习鼓励语录；点亮成就伴随像素星芒爆发特效并记录点亮时间。只有已点亮的徽章才能「存入宝箱」——宝箱位于弹窗右下角，容量 100 枚；宝箱中的徽章可「取出挂回」成就栏，未挂出的徽章也可挂上空槽；所有徽章按用户隔离持久化保存。
- **自习计时**（`/study/:sessionId`）：进入座位前填写学习目标、计划时长与计划任务数；自习中调整专注段数、记录任务完成数与复盘笔记（保存原文），可随时结束并保存记录。
- **8 维学习雷达**（`/stats`）：专注时长、专注完成率、连续学习天数、任务完成度、专注段数、复盘频率、知识产出、学习规律；**基于全部历史记录聚合，不限制时间范围**；下方展示全部历史自习记录，点击任意记录可展开查看该次自习的复盘笔记原文。
- **白天 / 夜晚双主题**：整套 CSS 变量切换；夜晚窗户显示月亮与星星，台灯出现圆形像素光晕与桌面灯池，座位与面板切换为夜间配色。
- **纯代码像素 3D 美术**：不使用任何图片素材，体素家具与 3D 头像全部由等距体素渲染器和像素挤出算法实时生成 SVG。

## 技术栈

| 层 | 技术 |
| :--- | :--- |
| 前端 | React 19、Vite 8、TypeScript 5、React Router 7、Zustand 5、ECharts 6 |
| 字体 | `@fontsource/press-start-2p` |
| 后端 | Node.js 20.12+、Express 4、TypeScript 5、Zod |
| 数据库 | SQLite + Prisma 6 |
| 鉴权 | JWT（HttpOnly Cookie）+ bcryptjs |
| 工程 | npm workspaces（`server` / `web`）、concurrently |

## 项目结构

```text
MyStudyRoom/
├─ server/                     # 后端 API（Express + Prisma，端口 3001）
│  ├─ prisma/
│  │  ├─ schema.prisma         # 数据模型：users / avatars / seats / study_sessions / session_metrics / daily_tasks / achievements
│  │  └─ dev.db                # SQLite 数据库文件（已忽略，不入库）
│  ├─ src/
│  │  ├─ routes/               # auth / avatar / room / sessions / stats / tasks / achievements 路由
│  │  ├─ services/             # avatarService、statsService（8 维指标与雷达聚合）
│  │  ├─ config.ts             # 加载 server/.env、读取配置
│  │  ├─ seed.ts               # 启动时自动写入 24 个座位
│  │  ├─ validation.ts         # Zod 请求校验
│  │  └─ index.ts              # 服务入口
│  └─ .env.example             # 环境变量模板
├─ web/                        # 前端（React + Vite，端口 4173，/api 代理到 3001）
│  └─ src/
│     ├─ pages/                # LoginPage / AvatarPage / RoomPage / StudyPage / StatsPage
│     ├─ components/           # TableUnit / AvatarDesigner / PixelAvatar / RadarChart / CalendarModal / AchievementModal / BadgeLightBurst / FlowerBurst / ...
│     ├─ pixel/                # 像素与体素渲染引擎（engine / voxel / voxelSprites / avatar3d / sprites / badges）
│     ├─ store/                # authStore / themeStore（Zustand）
│     ├─ api/                  # 请求封装与类型定义
│     └─ styles/               # global.css / room.css / pages.css / achievements.css（日夜主题变量）
├─ scripts/smoke-test.mjs      # API 冒烟测试（注册 → 形象 → 占座 → 结束 → 历史 → 雷达 → 每日任务 → 成就栏）
├─ 开发文档.md                  # 需求、数据模型、API 与验收标准（MVP 设计稿）
└─ package.json                # 根工作区脚本
```

## 快速开始

环境要求：**Node.js ≥ 20.12**（后端使用 `process.loadEnvFile` 读取 `.env`）、npm。

```bash
# 1) 安装依赖（根目录 npm workspaces 会同时安装 server 与 web）
npm install

# 2) 配置后端环境变量
cp server/.env.example server/.env
# 按需修改 JWT_SECRET 等字段

# 3) 初始化 SQLite 数据库（生成 server/prisma/dev.db）
npm run db:push

# 4) 同时启动前后端
npm run dev
```

启动后访问：

- 前端：<http://localhost:4173>（Vite 会把 `/api` 代理到后端 `http://localhost:3001`）
- 后端健康检查：<http://localhost:3001/api/health>

> Windows PowerShell 中把 `cp` 换成 `Copy-Item` 即可。

### 根目录常用脚本

| 命令 | 说明 |
| :--- | :--- |
| `npm run dev` | 同时启动后端（tsx watch）与前端（Vite） |
| `npm run dev:server` | 仅启动后端，端口 3001 |
| `npm run dev:web` | 仅启动前端，端口 4173 |
| `npm run db:push` | 用 Prisma 把 schema 同步到 SQLite |
| `npm run build` | 构建后端（`tsc` → `server/dist`）与前端（`vite build` → `web/dist`） |

## 环境变量（`server/.env`）

| 变量 | 示例 | 说明 |
| :--- | :--- | :--- |
| `DATABASE_URL` | `file:./dev.db` | SQLite 数据库路径，相对 `server/prisma/` 解析 |
| `JWT_SECRET` | 一段足够长的随机字符串 | JWT 签名密钥，生产环境必须更换 |
| `PORT` | `3001` | 后端监听端口，默认 3001 |
| `NODE_ENV` | `production` | 生产模式；此模式下登录 Cookie 带 `Secure`，需要 HTTPS |

## 数据存储

所有数据保存在单个 SQLite 文件 **`server/prisma/dev.db`** 中，共 7 张表：

| 表 | 内容 |
| :--- | :--- |
| `users` | 用户名、邮箱、密码哈希、默认形象、主题偏好 |
| `avatars` | 形象配置（JSON 字符串）、是否默认 |
| `seats` | 24 个座位布局（启动时自动写入） |
| `study_sessions` | 每段自习：起止时间、计划 / 实际时长、目标、任务数、专注段数、是否有复盘、笔记字数、复盘原文（`noteText`）、夜间标记 |
| `session_metrics` | 每次自习结束时的 8 维指标得分（0–100） |
| `daily_tasks` | 每日任务（墙上日历）：用户本地日期 `YYYY-MM-DD`、任务内容、是否完成、完成时间 |
| `achievements` | 成就徽章（墙上成就栏）：标题、随机徽章类型 `badgeType`（0–9）、是否点亮与点亮时间、是否存放在宝箱、成就栏槽位 `slot`（0–9，第一行 0–4、第二行 5–9） |

备份直接复制 `dev.db` 即可；删除后重新执行 `npm run db:push` 并启动服务会自动重建座位布局。

## API 概览

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | 注册 |
| `POST` | `/api/auth/login` | 登录（签发 HttpOnly Cookie） |
| `POST` | `/api/auth/logout` | 退出 |
| `GET` | `/api/auth/me` | 当前用户信息 |
| `PUT` | `/api/auth/theme` | 更新主题偏好（`day` / `night`） |
| `GET` | `/api/avatar` | 获取默认形象 |
| `PUT` | `/api/avatar` | 保存默认形象 |
| `GET` | `/api/room/layout` | 座位布局与实时占用状态 |
| `POST` | `/api/room/enter` | 进入座位，创建自习 session |
| `POST` | `/api/room/leave` | 结束自习，保存记录（含复盘原文）并计算 8 维指标 |
| `GET` | `/api/sessions` | 全部历史自习记录（含复盘原文 `noteText`） |
| `GET` | `/api/sessions/active` | 当前进行中的自习 |
| `GET` | `/api/sessions/:id` | 单条自习详情 |
| `GET` | `/api/stats/radar` | 8 维雷达图数据（全部历史聚合，无时间范围参数） |
| `GET` | `/api/tasks?from=YYYY-MM-DD&to=YYYY-MM-DD` | 按日期范围查询自己的每日任务（范围最多一年） |
| `POST` | `/api/tasks` | 为某一天添加任务（`date` + `title`，每天最多 50 条） |
| `POST` | `/api/tasks/carry-over` | 沿用昨天任务：从目标日期前一天的任务中选择 `taskIds` 复制到 `date`（新建为未完成，跳过当天已有同名 / 重复 / 超出上限项） |
| `PATCH` | `/api/tasks/:id` | 切换任务是否完成（`done`），完成时记录完成时间 |
| `DELETE` | `/api/tasks/:id` | 删除任务 |
| `GET` | `/api/achievements` | 获取自己的全部成就徽章（返回 `boardSlots: 10`、`chestCapacity: 100`） |
| `POST` | `/api/achievements` | 创建成就（`title`），服务端随机分配 10 种像素徽章之一；有空槽时自动挂上成就栏 |
| `PATCH` | `/api/achievements/:id` | 操作徽章（`action`）：`light` 点亮 / `store` 存入宝箱（仅已点亮）/ `retrieve` 从宝箱取出挂回 / `hang` 挂上成就栏空槽 |

## 8 维学习雷达

每个维度归一化到 0–100 分，雷达图为**全部历史已结束记录**的聚合结果：

| 维度 | 说明 |
| :--- | :--- |
| 专注时长 | 每次自习得分平均：`min(实际分钟 / 60, 1) × 100` |
| 专注完成率 | 每次自习得分平均：`min(实际分钟 / 计划分钟, 1) × 100` |
| 连续学习天数 | 截至今天的当前连续打卡天数：`min(连续天数 / 7, 1) × 100` |
| 任务完成度 | 历史总完成任务数 / 总计划任务数 × 100（未设计划但有完成记 100） |
| 专注段数 | 每次自习得分平均：`min(专注段数 / 6, 1) × 100` |
| 复盘频率 | 有复盘的自然日数 / 学习日数 × 100 |
| 知识产出 | 历史总笔记字数 / (学习日数 × 1000) × 100，封顶 100 |
| 学习规律 | 开始小时落在稳定时段（众数小时 ±1h）的次数占比 × 100 |

## 测试

先启动后端（`npm run dev` 或 `npm run dev:server`），另开一个终端：

```bash
node scripts/smoke-test.mjs
```

冒烟测试通过 HTTP 依次验证：健康检查 → 注册两个用户 → 登录 / 记住我 → 形象保存与校验 → 24 座布局 → 占座互斥（同用户不可占两座、他人不可占已占座位）→ 进入 / 结束自习 → 历史记录 → 8 维雷达全历史聚合（忽略 `range` 参数）→ 每日任务的添加 / 完成切换 / 按天回看 / 删除与越权防护 → 每日任务沿用昨天（只沿用勾选的任务、去重与每日上限、跨年计算、用户隔离）→ 成就栏（随机徽章、2 行 × 5 列 10 个槽位挂栏、点亮、宝箱容量 100、取出挂回、越权防护）等。默认请求 `http://localhost:3001`，可用环境变量 `SMOKE_BASE` 指定其他地址。

## 构建与部署

```bash
npm run build   # 后端 tsc -> server/dist；前端 vite build -> web/dist
```

- **后端**：配置好生产环境变量后运行 `NODE_ENV=production node server/dist/index.js`（默认 3001 端口）。SQLite 为单文件数据库，只适合单实例部署。
- **前端**：把 `web/dist` 交给静态服务器 / Nginx 托管，需要：
  1. `/api` 反向代理到后端 3001；
  2. 其余路径回退到 `index.html`（SPA 路由）。
- **注意**：`NODE_ENV=production` 时登录 Cookie 带 `Secure` 属性，站点必须启用 HTTPS（如 Let's Encrypt）；生产环境务必更换 `JWT_SECRET`；如需把数据库放到其他位置，可在 `server/.env` 中把 `DATABASE_URL` 改为绝对路径。

Nginx 配置示例：

```nginx
server {
    listen 80;
    server_name your.domain.com;

    root /var/www/mystudyroom/web/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

## 像素 3D 渲染说明

界面美术全部由代码生成 SVG，不依赖图片资源：

- `web/src/pixel/voxel.ts` —— 迷你等距体素渲染器：2:1 像素菱形投影（u=4 / v=2 / h=4），每个体素绘制顶面与左右两个侧面并按光照加亮 / 压暗，按 `x+y+z` 画家算法排序，输出 1px 描边。
- `web/src/pixel/voxelSprites.ts` —— 用体素拼出的长桌、木椅、盆栽、台灯、书架、展示台。
- `web/src/pixel/avatar3d.ts` —— 32×32 像素形象 → 40×40 立体像素头像：沿右上方向挤出 3 层厚度、轮廓倒角高光 / 暗边、脚下投影。
- `web/src/pixel/engine.ts` —— 颜色网格按同色水平连续段合并为 SVG path，输出 `PixelArt`。
- `web/src/pixel/sprites.ts` —— 窗户太阳 / 月亮 / 星星等小图标。
- `web/src/pixel/badges.ts` —— 10 种卡通像素徽章与宝箱（16×16 像素矩阵，经 `renderPixelArt` / `PixelSprite` 渲染；点亮爆发特效 `BadgeLightBurst` 与成就弹窗样式在 `web/src/styles/achievements.css`）。
- 主题色板集中在 `web/src/styles/global.css` 的 `:root[data-theme='day' | 'night']` 变量中，房间布局在 `web/src/styles/room.css`，形象设计页与每日任务在 `web/src/styles/pages.css`，成就栏在 `web/src/styles/achievements.css`。

## 相关文档

- [开发文档.md](./开发文档.md) —— 需求、数据模型、API 与验收标准（MVP 设计稿）。

> 与设计稿的差异：学习统计已调整为**全部历史聚合、无时间范围限制**；界面美术由 2D 像素升级为**像素 3D（体素）风格**；实时占座采用 8 秒轮询而非 WebSocket；在 MVP 基础上新增了**墙上成就栏**（2 行 × 5 列徽章挂栏、10 种随机像素徽章、点亮特效、容量 100 的宝箱）与每日任务**沿用昨天任务（可勾选想沿用的任务）**功能。
