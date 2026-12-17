# 🌿 小憩打卡

一个轻松、没有压力的团队打卡网站。**用户前台**和**管理后台**是两个完全独立的页面，互不混杂。

**当前后端方案：Supabase**（`MODE = 'supabase'`）。前端静态部署到 GitHub Pages，后端连到你已有的 Supabase 项目，打卡数据用独立的 `zen_` 前缀表，不影响项目里已有的系统。配置与部署见 [SUPABASE.md](./SUPABASE.md)。

> 之前发布过的 Node.js + SQLite 公网版本（`https://a4ef16575c7958b60.app.workbuddy.host/?sharecode=535IORTHD5`）和它的部署说明 [DEPLOY.md](./DEPLOY.md) 仍原样保留，作为备选方案；`server/` 目录即该方案的代码。

## 两个入口

| 页面 | 文件 | 线上地址 | 账号 |
|---|---|---|---|
| 用户前台（打卡） | `index.html` | `https://llmjyjx.github.io/jia/` | 管理员统一分配的邮箱账号 |
| 管理后台 | `admin.html` | `https://llmjyjx.github.io/jia/admin.html` | `admin` / `admin1234` |

- 前台**不显示任何管理菜单**，普通成员登录后只能看到「今日打卡 / 历史记录」。
- 管理后台是**独立页面**，深色专业风格，只有角色为 `admin` 的账号能登录；输入 `admin` 会自动补全为 `admin@zen.app`。
- 管理员登录前台后，侧边栏底部会出现一个低调的「🛡️ 管理后台 ↗」入口，点击即可跳转；普通成员看不到该入口。
- 首次使用或忘记密码时，在 Supabase SQL Editor 执行一次 [supabase/admin_reset.sql](./supabase/admin_reset.sql) 即可把管理员重置为 `admin / admin1234`。

## 功能一览

**用户端**
- 邮箱登录 / 注册
- 今日打卡项目：点一下完成，再点一下取消，带轻柔的粒子反馈
- 统计数据：今年 / 本月完成率进度条、连续天数、累计次数、今日完成度圆环
- 历史记录：月历热力图、指定年月 + 时间范围筛选、按天查看明细

**管理端**（独立后台 `admin.html`）
- 成员列表：新增、编辑（姓名 / 头像 / 密码 / 角色）、移除
- 打卡项目：新增、编辑、删除、归档
- 管理员列表：授予 / 取消管理员权限
- 项目 ⇄ 成员多对多绑定：
  - 拖拽模式：把项目拖到成员头像上，带「吸收」动画
  - 勾选模式：矩阵式批量勾选，自动保存

## 三种运行模式

编辑 `js/config.js` 顶部的 `MODE`：

| MODE | 说明 | 适用场景 |
|---|---|---|
| `demo` | 数据存在浏览器 localStorage，无需后端 | 零配置体验 |
| `remote` | 连接自建 Node.js 后端 | 部署到 Wispbyte（推荐） |
| `supabase` | 连接 Supabase | 备选方案 |

**本地零配置体验**（`MODE = 'demo'`）：

```bash
python3 -m http.server 8080
# 打开 http://localhost:8080
```

登录页有演示账号快捷入口，点一下即可进入（密码随意）。想重置数据：浏览器控制台执行 `localStorage.clear()` 后刷新。

**本地跑自建后端**（`MODE = 'remote'`）：

```bash
cd server
npm install
node server.js
# 打开 http://localhost:3000
```

后端同时托管前端，首次启动会填充示例数据。默认管理员：`hi@zen.app / admin123`。

## 部署到 Wispbyte

完整步骤见 [DEPLOY.md](./DEPLOY.md)，概要：

1. 在 https://wispbyte.com/client/create 创建 **Node.js** 免费服务器
2. 上传 `server/` 目录全部内容（含 `node_modules`）
3. Startup 设为 `node server.js`，点 Start
4. 用面板给出的公网地址访问即可

如果前端仍要放 GitHub Pages，把根目录 `js/config.js` 设为 `MODE = 'remote'` 并填入 `BACKEND_URL`，推送到 `main` 分支后由自带的 `.github/workflows/deploy.yml` 自动部署。注意免费套餐的 HTTP 地址在 HTTPS 页面可能被浏览器拦截，优先用后端直接托管前端的方式。

## 关于「完成率」的计算

为了不制造压力，完成率统计的是「**有任意打卡的天数 ÷ 已经过的天数**」，而不是「所有项目必须每天全做完」。

- 今年：从 1 月 1 日到今天
- 本月：从本月 1 号到今天
- 日历热力图的深浅按当天完成的项目数分级（未打卡 / 少量 / 过半 / 全部）
- 连续天数从今天算起；若今天还没打卡，则从昨天往前计算，不会立刻清零

## 目录结构

```
index.html                       用户前台入口（纯打卡）
admin.html                       独立管理后台入口（深色风格）
css/style.css                    通用设计系统
css/admin.css                    管理后台专属样式
js/config.js                     运行模式与后端地址配置
js/data.js                       数据抽象层（模式切换）
js/remoteApi.js                  自建后端 REST 适配器
js/stats.js                      完成率 / 连续天数 / 热力图计算
js/app.js                        前台会话、布局与哈希路由
js/admin.js                      后台会话、布局与哈希路由（独立）
js/pages/login.js                前台登录页
js/pages/admin-login.js          后台登录页（admin / admin1234）
js/pages/today.js / history.js   打卡与历史
js/pages/users.js / projects.js / admins.js   管理页面（后台专用，前后台共用组件）
server/server.js                 Node.js + SQLite 后端（备选方案）
server/public/                   内置的前端副本（remote 模式使用）
supabase/zen_checkin_setup.sql   建表 + RLS + 管理员判定函数
supabase/provision_users.sql     统一分配账号的 RPC 函数
supabase/admin_reset.sql         重置管理员为 admin/admin1234（含登录修复）
DEPLOY.md                        Wispbyte 部署说明（备选方案）
```

## 安全说明

- 密码用 `scrypt` 加盐存储，登录令牌为随机字符串并保存在服务端会话表。
- 普通成员只能修改自己的姓名 / 头像 / 密码，不能给自己提权；角色变更必须管理员操作。
- 打卡记录只能由本人写入，管理端统计走独立接口。
- 所有管理端接口都在服务端二次校验管理员身份。
