# SweatCheck

面向健身房用户的 AI 训练周计划生成和打卡网页。

## 技术栈

Next.js 16 / React 19 / TypeScript / Tailwind CSS / shadcn/ui / Zustand / Dexie / Zod / DeepSeek API

## 本地开发

```bash
npm install
cp .env.local.example .env.local
# 编辑 .env.local 填入 DEEPSEEK_API_KEY 和 INVITE_CODE
npm run dev
```

启动后打开 http://localhost:3000 。

## 部署

部署到 Vercel（Hobby 套餐），通过 GitHub 仓库自动集成。

## 项目结构

```text
src/
├─ app/            # 路由：/（首页）、/new（生成计划）、/calendar（本周训练）、/history（历史计划）
├─ components/     # 页面外壳、底部导航、邀请码门禁与 shadcn/ui 组件
└─ lib/            # 状态 store、常量与工具
```

## 免责声明

MVP 阶段，数据只存浏览器本地；换设备或清缓存不同步。
