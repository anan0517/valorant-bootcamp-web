# VALORANT 无畏契约 10 天铁血上分特训营

一个可直接上线的互动式上分训练网站：**每日微课 → 训练小游戏 → 实战验收 → 英雄专项** 的完整闭环。

- 技术栈：Vite 6 + React 18 + TypeScript + Tailwind CSS v4
- 纯前端、无后端、无数据库、无需环境变量
- 进度保存在浏览器 `localStorage`，支持 **导出 / 导入 JSON 备份**
- 适配桌面端与手机端

## 快速开始

需要 Node.js 20+（推荐 22 LTS）。

```bash
npm install
npm run dev
```

打开终端提示的地址（默认 <http://localhost:5173>）。

```bash
npm run check      # TypeScript 类型检查 + 生产构建
npm run preview    # 本地预览生产构建
```

## 一键部署

1. 把本文件夹里的全部文件上传到一个空的 GitHub 仓库（根目录要能直接看到 `package.json`）。
2. 打开 <https://vercel.com>，用 GitHub 登录 → **Add New → Project** → 选择该仓库 → **Deploy**。
3. 约 1 分钟后获得公开网址 `https://你的项目名.vercel.app`。

框架会自动识别为 Vite，构建命令 `npm run build`，输出目录 `dist`。仓库根目录已包含 `vercel.json`，刷新子路径不会 404。也提供了 `netlify.toml`，可直接部署到 Netlify。

👉 **完整的图文级步骤、CLI 部署、Netlify / Cloudflare Pages 备用方案、自检清单与常见问题，请看 [DEPLOY.md](./DEPLOY.md)。**

## 功能一览

| 板块 | 内容 |
| --- | --- |
| 每日微课 | D1~D10 课程、每日口诀、按需加载的微课视频、第一视角战术动画、随堂测与错题本、赛前清单、每日训练总结 |
| 训练小游戏 | 急停射击、小地图雷达读图、经济算盘、道具反闪转身、鼠标灵敏度 / eDPI 实验室与成绩记录 |
| 实战验收 | JSON / CSV / TXT 数据导入或截图核对、7 维智能诊断报告、30 秒复盘、手动战绩记录 |
| 英雄专项 | 捷风 / 尚勃勒专项训练卡、打卡记录、自定义 B 站 BV 号 |

## 数据说明

所有进度只保存在当前浏览器的 `localStorage`（键名 `valorant_bootcamp_state_v1`），不会上传到服务器。换设备或清除站点数据后进度会丢失，请使用顶栏的 **导出JSON / 导入JSON** 备份与恢复。

视频通过 B 站 / YouTube 的外链 iframe 播放，需要联网；如某个视频不可用，可在页面中“自定义 BV 号”或“直达原站”。

## 目录结构

```text
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── vercel.json
├── netlify.toml
├── .gitignore
├── .nvmrc
├── README.md
├── DEPLOY.md
└── src/
    ├── App.tsx
    ├── main.tsx
    └── index.css
```

## 版权说明

本项目为个人学习 / 训练用途，与 Riot Games 没有任何关联。VALORANT、无畏契约及相关名称、素材的权利归其权利人所有；视频版权归原作者所有。
