# 接入 Supabase（在现有项目上新增打卡系统）

本方案把打卡系统作为**独立子系统**叠加到你的 Supabase 项目里，**不改动、不覆盖项目里已有的任何系统和数据**。

- 项目地址：`https://fzxkivnukfzgvvnzkksr.supabase.co`
- 凭证：你提供的 `publishable key`（已写入 `js/config.js`，新版 Supabase 允许放在前端）
- 隔离方式：打卡用的 4 张表和所有函数、触发器、策略统一 `zen_` 前缀，与已有系统完全分开
- **账号模式：关闭用户自助注册，全部账号由管理员统一分配**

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

## 三、管理后台与管理员账号

管理后台是**独立页面** `admin.html`，线上地址 https://llmjyjx.github.io/jia/admin.html ，与用户前台完全分离（深色专业风格，前台不显示任何管理菜单）。只有角色为 `admin` 的账号能登录后台。

重置管理员账号只需一步：在 SQL Editor 执行 [supabase/admin_reset.sql](./supabase/admin_reset.sql)（幂等，可重复执行）：

- 登录账号：`admin`（登录页会自动补全为 `admin@zen.app`，也可直接填完整邮箱）
- 密码：`admin1234`

打开 `admin.html`，默认已填好 `admin / admin1234`，点「进入管理后台」即可。进入后可管理成员、项目、分配关系与管理员。

> **如果登录报 `Database error querying schema`（500）**：这是早期脚本用 SQL 直接建用户时，几个 token 字段留成了 NULL 导致的（Supabase Auth 读这些列时期望字符串，遇到 NULL 就报 500）。上面推荐的 `admin_reset.sql` 已包含修复（把 NULL 补成空字符串、确认邮箱、补齐 identity），执行一次即可，不删账号不影响数据。单独的修复脚本 [supabase/fix_admin_login.sql](./supabase/fix_admin_login.sql) 也保留备查。`admin_setup.sql` 和 `provision_users.sql` 也已同步修复，之后建的新账号不会再有这个问题。

---

## 四、统一分配的日常流程

1. 管理员打开 **管理后台** `admin.html` 登录 → **成员管理** → **＋ 新增成员**
2. 填姓名、邮箱、初始密码、头像、角色 → 创建
3. 把「邮箱 + 初始密码」发给这位成员
4. 成员打开**用户前台** `index.html`，在登录页（**没有注册入口**）直接用该账号登录
5. 需要的话，管理员可在后台成员列表里编辑姓名/头像、重置密码、改角色或移除

> 忘记密码不用走邮件：管理员在成员行点「编辑」直接填新密码即可（前提是第二步的 SQL 已执行）。

---

## 五、打开网站

- **用户前台（线上）**：https://llmjyjx.github.io/jia/
- **管理后台（线上）**：https://llmjyjx.github.io/jia/admin.html （`admin / admin1234`）
- **本地预览**：前台 `http://localhost:8080/index.html`，后台 `http://localhost:8080/admin.html`

GitHub Pages 通过仓库自带工作流（`.github/workflows/deploy.yml`）从仓库根目录自动部署（推送到 `llmjyjx/jia` 的 `main` 分支时），push 即上线。仓库设置里 Pages 的 Source 选 **GitHub Actions**。

前端用 hash 路由 + 相对路径，在 Pages 的项目子路径下可正常访问。

---

## 六、完整部署顺序（从零）

1. 执行 `supabase/zen_checkin_setup.sql`（建表）
2. 执行 `supabase/provision_users.sql`（统一分配函数）
3. 执行 `supabase/admin_reset.sql`（预置管理员 `admin / admin1234`，含登录修复）
4. 控制台关闭 **Allow new users to sign up**
5. 打开管理后台 `admin.html` 登录，新增成员并分发账号

SQL 脚本都幂等（可重复执行），且业务表全部使用 `zen_` 前缀，不影响项目里已有的其他系统。
