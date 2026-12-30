# 2048 Game - React + TypeScript

## 在线试玩

**访问地址：** https://smilesnow819.github.io/2048game/

---

一个使用 React 19 + TypeScript + Vite 构建的 2048 游戏。

## 功能特性

- 经典 2048 玩法：90% 生成 2 / 10% 生成 4、2048 胜利提示与无尽模式、支持多步撤回（Undo）与本地进度持久化
- Expectimax AI 助手：基于蛇形权重、空格数、合并潜力与平滑度的启发式评估，并在 Web Worker 中异步计算，不阻塞主线程
- 流畅响应的 CSS 动画：按方块唯一 ID 追踪滑动与合并，支持 `prefers-reduced-motion`
- 完整桌面与移动端交互：支持方向键 / `WASD` / `Ctrl(Cmd)+Z` 撤回，移动端防误触滑动与防页面下拉刷新
- 自动化质量保障：内置 Vitest 单元测试与 GitHub Actions 自动检查与部署

### AI 功能说明

- **Expectimax 搜索**：对随机新方块落子按概率求期望，并根据空格数量动态调整搜索深度
- **异步计算**：通过 Web Worker 执行搜索，保持动画与停止按钮流畅响应
- **灵活控制**：支持选择单步（1 步）、10 步、50 步或持续运行，随时可停止

## 快速开始

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

### 代码检查与单元测试

```bash
npm run lint
npm test
```

### 构建与预览

```bash
npm run build
npm run preview
```

## 部署

### GitHub Pages 自动部署

推送到 `main` 分支或在 GitHub Actions 页面手动触发 `Deploy to GitHub Pages` 时，工作流会自动执行 `lint`、`test`、`build` 并部署到 GitHub Pages。

详细部署说明请查看 [DEPLOYMENT.md](./DEPLOYMENT.md)。

## 项目结构

```
src/
├── components/     # React 组件 (GameController, GameGrid)
├── hooks/          # 自定义 Hooks (useGame, useAIAgent)
├── utils/          # 纯函数游戏引擎与 Expectimax AI
├── workers/        # AI Web Worker
├── types/          # TypeScript 类型定义
└── constants/      # 常量与配色
```

## 许可证

MIT License
