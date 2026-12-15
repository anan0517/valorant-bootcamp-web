# 部署指南（Vercel / Netlify / Cloudflare Pages）

> 适用项目：**VALORANT 无畏契约 10 天铁血上分特训营**（valorant-bootcamp-web v1.1.0）
>
> 这是一个**纯前端**项目：Vite + React 18 + TypeScript + Tailwind CSS v4。不需要后端、数据库、环境变量，也不需要购买服务器。部署后拿到的是一个可以公开访问的 HTTPS 网址。

---

## 一、先认识这个包

### 四个核心板块

| 板块 | 能做什么 |
| --- | --- |
| 每日微课 | D1~D10 十天课程：每日口诀、微课视频、第一视角动画、随堂测、赛前清单、每日总结 |
| 训练小游戏 | 急停射击、小地图雷达读图、经济算盘、道具反闪转身，以及鼠标灵敏度 / eDPI 计算 |
| 实战验收 | 上传/粘贴战绩数据（JSON / CSV / TXT 或截图核对），生成 7 维诊断报告与复盘档案 |
| 英雄专项 | 捷风 / 尚勃勒专项训练卡，可自定义 B 站视频号并打卡 |

### 目录结构

```text
valorant-bootcamp-web/
├── index.html          # 页面入口
├── package.json        # 依赖与脚本
├── vite.config.ts      # Vite + React + Tailwind 构建配置
├── tsconfig.json       # TypeScript 配置
├── vercel.json         # Vercel 路由回退配置
├── netlify.toml        # Netlify 构建与回退配置
├── .gitignore          # 不上传到 GitHub 的文件
├── .nvmrc              # 推荐的 Node.js 版本：22
├── README.md
├── DEPLOY.md           # 本文件
└── src/
    ├── App.tsx         # 全部页面与交互逻辑
    ├── main.tsx        # React 挂载入口
    └── index.css       # Tailwind 入口与全局样式
```

### 运行环境

- Node.js **20 或更高**（推荐 22 LTS，项目自带 `.nvmrc`）
- npm（随 Node.js 一起安装）
- 现代浏览器（Chrome / Edge / Safari / Firefox）

---

## 二、本地预览（可选，但建议先跑一遍）

在解压后的 `valorant-bootcamp-web` 文件夹里打开终端：

```bash
npm install
npm run dev
```

终端会显示本地地址，通常是 `http://localhost:5173`，用浏览器打开即可。

其他常用命令：

```bash
npm run typecheck   # TypeScript 类型检查
npm run build       # 生产构建，产物在 dist/ 目录
npm run preview     # 本地预览生产构建（通常是 http://localhost:4173）
npm run check       # 类型检查 + 生产构建一起跑
```

> 第一次 `npm install` 需要联网，耗时约 10~60 秒。
> **你不需要把 `node_modules/` 或 `dist/` 上传到 GitHub**，Vercel 会自动安装和构建。

---

## 三、方案 A：GitHub + Vercel（推荐，免费 HTTPS）

这是最省事的长期方案：代码放在 GitHub，Vercel 自动构建并在每次推送后自动更新。

### 第 1 步：在 GitHub 新建空仓库

1. 打开 <https://github.com/new> 并登录。
2. **Repository name** 填 `valorant-bootcamp-web`（名字随意）。
3. 选择 Public 或 Private 都可以（Vercel 免费版两者都能部署）。
4. **不要**勾选 “Add a README file / Add .gitignore / Choose a license”——新建一个完全空的仓库最省事。
5. 点击 **Create repository**。

### 第 2 步：把项目文件上传到仓库

1. 先解压 `valorant-bootcamp-web.zip`，进入解压出来的 `valorant-bootcamp-web` 文件夹。
2. 在新建好的仓库页面点击 **uploading an existing file**（或 **Add file → Upload files**）。
3. 打开解压后的文件夹，**全选里面的所有文件和文件夹**（包含 `src` 文件夹、`package.json`、`index.html` 等），一起拖进浏览器上传区域。
   - ⚠️ 注意：要让仓库根目录直接看到 `package.json`，**不要**把外层 `valorant-bootcamp-web` 文件夹整个再拖进去，否则会多一层目录。
   - `.gitignore` 和 `.nvmrc` 是隐藏文件，Windows 需要在“查看”里勾选“显示隐藏的项目”。漏了它们也不影响部署。
   - 不要上传 `node_modules`、`dist`（本项目压缩包里本来就没有）。
4. 页面下方填提交说明，例如 `first commit`，点击 **Commit changes**。

用 Git 命令行也可以（在解压后的项目文件夹中执行）：

```bash
git init
git add .
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/你的用户名/valorant-bootcamp-web.git
git push -u origin main
```

### 第 3 步：在 Vercel 导入仓库

1. 打开 <https://vercel.com>，点击 **Sign Up / Log In**，选择 **Continue with GitHub** 登录。
2. 进入控制台后点击 **Add New… → Project**。
3. 在 **Import Git Repository** 列表中找到刚才的 `valorant-bootcamp-web`，点击 **Import**。
   - 如果列表里看不到仓库：点 **Adjust GitHub App Permissions**（或配置 GitHub App），授权 Vercel 访问该仓库后再回来。
4. 进入 **Configure Project** 页面，确认或填写：

   | 设置项 | 填写内容 |
   | --- | --- |
   | Framework Preset | `Vite`（一般会自动识别） |
   | Root Directory | `./`（留空，不要选子目录） |
   | Build Command | `npm run build` |
   | Output Directory | `dist` |
   | Install Command | `npm install`（留默认即可） |
   | Environment Variables | **不需要填** |

5. 点击 **Deploy**，等待约 1 分钟。
6. 看到 🎉 成功页面后，点击 **Continue to Dashboard**，页面上的 **Domains** 就是你的公开网址，形如 `https://valorant-bootcamp-web.vercel.app`。

### 第 4 步：更新网站

以后修改了 `src/App.tsx` 等文件，只要提交并推送到 GitHub 的 `main` 分支，Vercel 会自动重新构建并上线。

- 不想用 Git 的话：在 GitHub 仓库页面 → **Add file → Upload files**，覆盖上传改过的文件并 Commit 即可触发部署。
- 也可以随时在 Vercel 的 **Deployments** 页面查看历史部署、回滚或重新部署。

### 可选：绑定自己的域名

Vercel 项目 → **Settings → Domains → Add**，输入你的域名，然后按提示到域名商处添加 DNS 记录（CNAME 到 `cname.vercel-dns.com`，或使用 Vercel 给出的记录值）。免费版也支持自定义域名和自动 HTTPS。

---

## 四、方案 B：Vercel CLI（不经过 GitHub）

适合只想在本机把文件夹直接部署上去的情况。

```bash
npm install -g vercel
vercel login
cd valorant-bootcamp-web
vercel --prod
```

首次运行会交互式提问，按下面选择即可：

| 问题 | 选择 |
| --- | --- |
| Set up and deploy? | `Y` |
| Which scope? | 选择你的账号 |
| Link to existing project? | `N` |
| What's your project's name? | 回车用默认，或自定义 |
| In which directory is your code located? | `./` |
| Want to modify these settings? | `N`（让它自动识别 Vite） |

完成后终端会打印 `Production: https://...vercel.app`。
以后更新只需在项目目录重新执行 `vercel --prod`。

> 首次 `vercel login` 会打开浏览器或用邮箱/验证码验证，按提示完成即可。

---

## 五、方案 C：Netlify（Vercel 的备选）

### 方式 1：连接 GitHub（推荐）

1. 打开 <https://app.netlify.com>，用 GitHub 登录。
2. **Add new site → Import an existing project → GitHub**，选择你的仓库。
3. 构建设置：
   - Build command：`npm run build`
   - Publish directory：`dist`
4. 点击 **Deploy site**。项目里的 `netlify.toml` 已经写好了同样的配置，通常会自动读取。

### 方式 2：拖拽 dist（最快）

1. 本地执行 `npm run build`，得到 `dist` 文件夹。
2. 打开 <https://app.netlify.com/drop>，把 **dist 文件夹**拖进去。
3. 得到一个 `https://xxx.netlify.app` 的网址。

> 拖拽方式每次更新都要重新拖一次；长期使用推荐连 GitHub。

---

## 六、方案 D：Cloudflare Pages（备选）

1. 把代码上传到 GitHub（同上）。
2. 打开 Cloudflare 控制台 → **Workers & Pages → Create → Pages → Connect to Git**，选择仓库。
3. 构建设置：
   - Framework preset：`Vite`
   - Build command：`npm run build`
   - Build output directory：`dist`
4. 点击 **Save and Deploy**，得到 `https://xxx.pages.dev` 网址。

---

## 七、上线后自检清单（1 分钟）

打开你的公开网址后逐项确认：

- [ ] 首页正常显示，顶部能看到“每日微课 / 训练小游戏 / 实战验收 / 英雄专项”四个标签。
- [ ] 点击 **D2**、**D10**，课程内容能切换。
- [ ] 进入 **训练小游戏**，点击“开始训练”，倒计时会从 30s 开始跳动；按 A / D / 空格有反应。
- [ ] 在 **每日微课** 里完成一题随堂测，按钮变成“今日已打卡”。
- [ ] **刷新页面**后进度还在（没有 404、没有回到初始状态）。
- [ ] 用手机打开同一网址，四个标签都能点，页面不用横向滚动。
- [ ] 点“点击加载视频”，B 站 / YouTube 播放器能加载出视频（需要网络能访问对应视频站）。

---

## 八、数据保存在哪里？（重要）

- 所有学习进度保存在**访问者自己的浏览器**里：`localStorage` 的键名为 `valorant_bootcamp_state_v1`。
- 这些数据**不会上传到任何服务器**，项目没有后端，也没有账号系统。换手机、换浏览器、换网址（包括 Vercel 预览地址和正式地址）后看到的都是独立的新进度。
- 清除浏览器站点数据、使用无痕窗口，进度会丢失。**重要进度请用顶栏「导出JSON」留一份备份**，换设备时用「导入JSON」恢复。
- 截图核对功能只在浏览器本地读取图片，不会上传图片。
- 视频是 B 站 / YouTube 的外链 iframe，加载需要联网；如果某个视频被下架或地区不可用，可以在页面上“自定义 BV 号”换一个，或从“直达原站”打开。

---

## 九、常见问题排查

| 现象 | 原因与解决办法 |
| --- | --- |
| Vercel 构建报 Node 版本错误 / 构建失败 | 到 Vercel 项目 **Settings → General → Node.js Version** 选 **22.x**，再 Redeploy。项目里的 `.nvmrc` 也写了 22。 |
| Vercel 里找不到要导入的仓库 | 点 Import 页面的 **Adjust GitHub App Permissions**，给 Vercel 授权该仓库。 |
| 部署成功但页面空白 / 样式丢失 | 检查 Root Directory 是否为项目根目录（能直接看到 `package.json`），Output Directory 是否为 `dist`，Build Command 是否为 `npm run build`。去 Deployments 的构建日志看有没有报错。 |
| 直接刷新子路径出现 404 | 确认仓库根目录有 `vercel.json`（Netlify 对应 `netlify.toml`）。本项目是单页应用，靠这条回退规则返回 `index.html`。 |
| `vercel.app` 在国内部分网络打不开 / 很慢 | Vercel 的默认域名在部分网络环境不稳定，可换 Netlify / Cloudflare Pages，或绑定自己的域名后重试。视频源本身也需要外网。 |
| 视频加载失败 / 一直转圈 | B 站或 YouTube 外链被限制、视频被删或网络不通。切换顶栏「B站源 / YT源」，或点“直达原站”打开；也可以在“自定义 BV 号”换一个有效视频。 |
| 进度丢了 | 确认没有清浏览器数据、没有换设备 / 换域名 / 用无痕模式。平时用「导出JSON」备份，用「导入JSON」恢复。 |
| 改了代码不生效 | 确认改动已经 Commit 并推送到了 GitHub 的 `main` 分支；去 Vercel Deployments 看最新一次构建是否成功，浏览器强制刷新一下。 |
| `npm install` 慢或失败 | 换网络重试，或临时使用国内镜像：`npm config set registry https://registry.npmmirror.com`（完成后可改回）。 |

---

## 十、想改内容？看这里

- **每日课程文案 / 题库 / 口诀 / 视频 BV 号**：都在 `src/App.tsx` 顶部的数据常量里（如 `DAYS_DATA`、`HERO_DRILLS`）。
- **配色**：主色 `#FF4655`（红）/ `#00E5FF`（青）/ `#0F1923`（深色底），全局在 `src/App.tsx` 与 `src/index.css`。
- **站点标题**：`index.html` 里的 `<title>`。
- 改完后本地跑 `npm run check`，通过后再提交上传。

---

## 版权说明

本项目为个人学习 / 训练用途，与 Riot Games 没有任何关联，不是官方产品。VALORANT、无畏契约及相关名称、素材的权利归其权利人所有。视频内容来自 B 站 / YouTube 的公开外链，版权归原作者所有。
