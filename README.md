# 🌿 小憩打卡

一个轻松、带点小激励的团队打卡网站。**用户前台**和**管理后台**是两个完全独立的页面，互不混杂。

**当前后端方案：Supabase**（`MODE = 'supabase'`）。前端静态部署到 GitHub Pages，后端连到你已有的 Supabase 项目，打卡数据用独立的 `zen_` 前缀表，不影响项目里已有的系统。配置与部署见 [SUPABASE.md](./SUPABASE.md)。

> 之前发布过的 Node.js + SQLite 公网版本（`https://a4ef16575c7958b60.app.workbuddy.host/?sharecode=535IORTHD5`）和它的部署说明 [DEPLOY.md](./DEPLOY.md) 仍原样保留，作为备选方案；`server/` 目录即该方案的代码。

## 两个入口（均免登录，打开即用）

| 页面 | 文件 | 线上地址 |
|---|---|---|
| 用户前台（打卡） | `index.html` | `https://llmjyjx.github.io/jia/` |
| 管理后台 | `admin.html` | `https://llmjyjx.github.io/jia/admin.html` |

- **无需登录**：打开网址直接进入，前后台都不再显示登录页。系统在后台自动用公共账号（`admin@zen.app`）静默登录。
- **数据共享**：公共账号登录成功 → 所有设备共享同一份 Supabase 数据；若该账号尚未修好（报 500），自动降级为浏览器本地模式，保证一定能打开使用。
- 管理后台是**独立页面**，深色专业风格；前台「我的」页和后台侧栏都有互相跳转入口。
- 想启用跨设备共享：按 [SUPABASE.md](./SUPABASE.md) 修好 `admin@zen.app` 账号后，刷新页面即自动切换为共享模式，无需改代码。

## 功能一览

**用户端**
- 免登录直达，无需注册 / 输入账号密码
- **首页打卡**：横向卡片轮播，中间卡片放大、左右滑动切换；在中间卡片上**按住下拉**出现滚动数字，松手即记录打卡数值（带单位）
- **积分激励**：打卡一项 +1 分；当天全部项目完成额外 +6 分
- **历史记录**：按日期倒序列出每天，已打卡绿色 ✓ / 未打卡淡红 ×；点某天进入详情（日期 / 项目 / 数值 / 单位）
- **一起吧**：所有人打卡动态按最新时间倒序、滚动加载；点赞消耗 1 分，平台按比例（默认 3%）扣手续费，剩余归对方
- **我的**（右上角头像进入）：个人资料、积分余额、积分明细（打卡奖励 / 全勤奖励 / 点赞消耗 / 获得打赏）、进入管理后台入口

**管理端**（独立后台 `admin.html`）
- **用户列表**：按姓名 / 账号搜索，显示最近登录时间、积分、角色；设置密码、移除
- **新增用户**：姓名 + 账号 + 密码
- **积分列表**：时间 / 姓名 / 积分数量 / 类型 / 余额
- **系统配置**：站点名称、点赞手续费比例（默认 3%）
- **打卡项目**：名称 / 单位 / 添加时间，最多 10 个；新增编辑删除，有人使用的不可删
- **分配池**：左侧成员大气泡、右侧项目气泡；把项目拖到成员身上被「吸收」即绑定，点成员身上的小气泡「戳破」即取消绑定

## 积分规则

| 行为 | 积分变化 |
|---|---|
| 打卡一个项目 | +1 |
| 当天所有项目都完成 | 额外 +6（每天一次）|
| 给别人点赞 | -1（平台按比例扣手续费）|
| 收到别人的点赞 | +(1 − 手续费比例)，如默认 3% 则 +0.97 |

## 快速体验（demo 模式，零配置）

编辑 `js/config.js` 顶部 `MODE = 'demo'`：

```bash
python3 -m http.server 8080
# 前台 http://localhost:8080/index.html  后台 http://localhost:8080/admin.html
```

演示模式预置管理员 `admin`（密码随意），数据存在浏览器 localStorage。想重置：控制台执行 `localStorage.clear()` 后刷新。

## 目录结构

```
index.html                  用户前台入口
admin.html                  独立管理后台入口
css/style.css               通用设计系统
css/app.css                 前台页面样式
css/admin.css               后台页面样式
js/config.js                运行模式配置 + 免登录公共账号
js/data.js                  数据抽象层（supabase / 本地降级 + 自动登录）
js/app.js / js/admin.js      前台 / 后台路由（免登录直达）
js/pages/
  home.js / history.js / feed.js / me.js    首页打卡 / 历史 / 一起吧 / 我的
  admin-users.js / admin-points.js / admin-projects.js / admin-assign.js / admin-settings.js   后台各页
supabase/
  zen_checkin_setup.sql      基础建表 + RLS + 管理员判定
  provision_users.sql        统一分配账号的 RPC
  zen_upgrade.sql            ★ 积分 / 数值 / 日志 / 配置升级（本次新增）
  admin_reset.sql            重置管理员为 admin/admin1234
server/                      Node.js + SQLite 备选方案
DEPLOY.md / SUPABASE.md      部署与数据库说明
```

## 安全说明

- 积分变动全部走数据库安全函数（`zen_checkin_value` / `zen_like`），前端无法自行加分；重复打卡当天不重复加分，点赞一人对一条打卡只能一次。
- **当前为免登录模式**：任何能打开 `admin.html` 的人都能进入管理后台，适合内网 / 熟人小团队使用。如需恢复账号密码门禁，把 `config.js` 的 `MODE` 相关登录入口接回即可（历史登录页逻辑仍可参考 git 记录）。
- 手续费比例、全勤奖励等在服务端按配置计算，保证一致。
