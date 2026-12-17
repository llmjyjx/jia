# 接入 Supabase（在现有项目上新增打卡系统）

本方案把打卡系统作为**独立子系统**叠加到你的 Supabase 项目里，**不改动、不覆盖项目里已有的任何系统和数据**。

- 项目地址：`https://fzxkivnukfzgvvnzkksr.supabase.co`
- 凭证：你提供的 `publishable key`（已写入 `js/config.js`，新版 Supabase 允许放在前端）
- 隔离方式：打卡用的 4 张表和所有函数、触发器、策略统一 `zen_` 前缀，与已有系统完全分开
- **账号模式：免登录，打开即用**。系统启动时自动用公共账号 `admin@zen.app / admin1234` 静默登录（配置在 `js/config.js` 的 `AUTO_LOGIN_*`）：
  - 账号健康 → 登录成功，所有设备共享同一份 Supabase 数据
  - 账号未修好（500）→ 自动降级为浏览器本地模式，保证打开一定能用；账号修好后刷新即自动恢复共享
  - 前后台都不再显示登录页；如需修这个账号，见下方「三、管理后台与管理员账号」

---

## 一、建表（需要你在控制台执行，一次即可）

> publishable key 只有普通用户权限，**没有建表权限**，所以这一步必须由你在控制台操作。这是 Supabase 的安全设计，不是代码问题。

1. 打开 https://supabase.com/dashboard ，进入你这个项目
2. 左侧菜单 → **SQL Editor** → 右上角 **New query**
3. 把 [supabase/zen_checkin_setup.sql](./supabase/zen_checkin_setup.sql) 的**全部内容**粘贴进去
4. 点右下角 **Run**，看到 `Success. No rows returned` 即成功

脚本做了什么（全部是新增，不碰现有对象）：

| 对象 | 说明 |
|------|------|
| `zen_profiles` | 用户资料（关联 Supabase Auth） |
| `zen_projects` | 打卡项目 |
| `zen_project_assignments` | 项目 ⇄ 用户多对多绑定 |
| `zen_checkins` | 打卡记录 |
| `zen_on_auth_user_created` 触发器 | 新账号自动建资料；已有账号会自动回填 |
| `zen_is_admin` 等函数 + RLS 策略 | 权限控制，防普通用户提权 |

**可重复执行**：再跑一次不会破坏已有打卡数据。

---

## 二、开启「统一分配」能力（需要你在控制台执行，一次即可）

用户端已关闭注册按钮，账号由管理员在后台创建。创建/改密码/删除/改角色需要服务端权限，所以要在 SQL Editor 里再执行一次脚本：

1. **SQL Editor** → **New query**
2. 粘贴 [supabase/provision_users.sql](./supabase/provision_users.sql) 的**全部内容**
3. 点 **Run**

它会创建 4 个安全函数（内部已校验管理员身份）：

| 函数 | 作用 |
|------|------|
| `zen_admin_create_user` | 新增成员（邮箱 + 初始密码，创建即可登录，绕过邮箱验证） |
| `zen_admin_set_password` | 重置成员密码 |
| `zen_admin_delete_user` | 删除成员及其打卡数据 |
| `zen_admin_set_role` | 修改成员角色 |

**强烈建议同时关闭服务端自助注册**（防止别人绕过前端直接调接口注册）：

> Supabase 控制台 → **Authentication** → **Providers** → **Email** → 关闭 **Allow new users to sign up** → Save

---

## 二·补、积分与动态功能升级（★ 本次新增，需要执行）

新的打卡带数值、积分、点赞打赏、登录日志、系统配置等功能，需要在 SQL Editor 再执行一次升级脚本：

1. **SQL Editor** → **New query**
2. 粘贴 [supabase/zen_upgrade.sql](./supabase/zen_upgrade.sql) 的**全部内容**
3. 点 **Run**

脚本做了什么（全部 `ADD COLUMN IF NOT EXISTS` / `CREATE IF NOT EXISTS`，幂等，不破坏已有数据）：

| 变更 | 说明 |
|------|------|
| `zen_profiles.points` | 用户积分余额 |
| `zen_projects.unit` | 打卡单位（杯 / 分钟 / 件…）|
| `zen_checkins.value` | 打卡的具体数值 |
| `zen_point_logs` | 积分明细流水 |
| `zen_likes` | 点赞记录（防重复）|
| `zen_login_logs` | 登录日志 |
| `zen_settings` | 系统配置（站点名称 / 手续费比例，默认 3%）|
| `zen_checkin_value` RPC | 打卡带数值 + 自动加分 + 全勤 +6 |
| `zen_like` RPC | 点赞打赏（扣手续费后归对方）|
| `zen_log_login` RPC | 记录登录 |

> 积分变动全部在这些安全函数里完成，前端改不了积分；同一天同一项目重复打卡只更新数值、不重复加分。

---

## 三、管理后台与管理员账号

管理后台是**独立页面** `admin.html`，线上地址 https://llmjyjx.github.io/jia/admin.html ，与用户前台完全分离（深色专业风格，前台不显示任何管理菜单）。只有角色为 `admin` 的账号能登录后台。

重置管理员账号只需一步：在 SQL Editor 执行 [supabase/admin_reset.sql](./supabase/admin_reset.sql)（幂等，可重复执行）：

- 登录账号：`admin`（登录页会自动补全为 `admin@zen.app`，也可直接填完整邮箱）
- 密码：`admin1234`

打开 `admin.html`，默认已填好 `admin / admin1234`，点「进入管理后台」即可。后台可管理：用户列表（搜索 / 最近登录 / 设置密码 / 新增）、积分列表、打卡项目（名称 / 单位 / 最多 10 条 / 有人用不可删）、分配池（气泡拖拽绑定 / 点击戳破取消）、系统配置（站点名称 / 手续费比例）。

> **如果登录报 `Database error querying schema`（500）**：这是 Supabase 的经典错误，两大根因——① `auth.users` 里**任意一行**的 token 列是 NULL，GoTrue 扫描整张表时报 500（所以**只修 admin 没用**，新建的成员账号也会拖垮全部登录）；② 执行升级脚本新增表/函数后，**PostgREST 的 schema 缓存没刷新**。
>
> **一键全修**：在 SQL Editor 执行 [supabase/fix_schema_error.sql](./supabase/fix_schema_error.sql)（幂等，可重复跑，不删账号不改密码）。它会把**全表**所有 NULL token 补成空字符串、给所有账号补齐 identity、修复 `schema_migrations` 授权、并 `notify pgrst` 刷新缓存。执行后等 5~10 秒刷新网站重新登录。
>
> 若仍报错，去 **Project Settings → API → Schema → Reload**，或重启一次项目即可。旧的 `fix_admin_login.sql` / `admin_reset.sql` 只修单个 admin 账号，保留备查；`admin_setup.sql` / `provision_users.sql` 已同步修复，之后建的新账号不会再有此问题。
>
> **只有 admin 登不上、其他账号正常？** 说明数据库整体没问题（随机邮箱会正常返回"密码错误 400"而不是 500），是 admin 账号自身的 auth 记录坏了——早期用 SQL 直接建账号留下的历史遗留问题。
>
> **🌟 最可靠方案（推荐，绕开所有 SQL 坑）：用 Supabase 界面重建这个账号**
>
> 1. ** Authentication → Users**，找到 `admin@zen.app`，点右侧 `···` → **Delete user** 删除坏账号
> 2. 同页面点 **Add user**（或 Invite user）→ 填 Email `admin@zen.app`、Password `admin1234`，**务必勾选 `Auto Confirm User`** → 创建
> 3. **SQL Editor** 执行一句，把它设为管理员：
>    ```sql
>    update public.zen_profiles
>    set role='admin', display_name='管理员', avatar_url='🛡️'
>    where email='admin@zen.app';
>    ```
> 4. 刷新后台页，用 `admin / admin1234` 登录即可。邮箱没变，前端不用改。
>
> 这个账号同属一套 Supabase Auth，重建后既能登录用户前台、也能登录管理后台（后台会校验 role=admin）。
>
> 如果坚持用 SQL 修：[supabase/fix_admin_deep.sql](./supabase/fix_admin_deep.sql) 会强制删除并重建 admin 的 identity、修复新版 `is_sso_user` 字段、重置密码。但界面重建是最稳妥的兜底。

---

## 四、统一分配的日常流程

1. 管理员打开 **管理后台** `admin.html` 登录 → **打卡项目** → **＋ 新项目**（填名称、单位，最多 10 个）
2. **分配池**：把项目气泡拖到对应成员身上完成绑定
3. **用户列表** → **＋ 新增用户**：填姓名、账号、密码 → 创建
4. 把「账号 + 密码」发给这位成员
5. 成员打开**用户前台** `index.html`，登录后在首页下拉打卡；每次登录都会记入日志

> 忘记密码不用走邮件：管理员在用户列表点「设置密码」直接填新密码即可（前提是第二步的 SQL 已执行）。

---

## 五、打开网站

- **用户前台（线上）**：https://llmjyjx.github.io/jia/
- **管理后台（线上）**：https://llmjyjx.github.io/jia/admin.html （`admin / admin1234`）
- **本地预览**：前台 `http://localhost:8080/index.html`，后台 `http://localhost:8080/admin.html`

GitHub Pages 通过仓库自带工作流（`.github/workflows/deploy.yml`）从仓库根目录自动部署（推送到 `llmjyjx/jia` 的 `main` 分支时），push 即上线。仓库设置里 Pages 的 Source 选 **GitHub Actions**。

前端用 hash 路由 + 相对路径，在 Pages 的项目子路径下可正常访问。

---

## 六、完整部署顺序（从零）

1. 执行 `supabase/zen_checkin_setup.sql`（基础建表）
2. 执行 `supabase/provision_users.sql`（统一分配函数）
3. 执行 `supabase/zen_upgrade.sql`（★ 积分 / 数值 / 日志 / 配置升级）
4. 执行 `supabase/admin_reset.sql`（预置管理员 `admin / admin1234`，含登录修复）
5. 控制台关闭 **Allow new users to sign up**
6. 打开管理后台 `admin.html` 登录 → 建项目 → 分配 → 新增用户并分发账号

SQL 脚本都幂等（可重复执行），且业务表全部使用 `zen_` 前缀，不影响项目里已有的其他系统。
