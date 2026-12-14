# 仓库合并与发布

2026-12-14 起，Air Chords 的应用源码、网页发布内容、操作手册、谱库、编谱 skill 和测试统一维护于公开仓库 [`hongjinrui/air-chords`](https://github.com/hongjinrui/air-chords)。

## 历史与文件

- 原源码仓库合并前提交：`19ad3f34a0c269619d6ff9c4d0195e457c4ecba3`。
- 原网页仓库合并前提交：`e4a9a9300f662c39314eadbd353e3e212edff63c`。
- 两边的 63 个网页运行文件逐一比对完全一致，因此保留 `dist/` 这一份应用内容；原网页仓库的独立 Git 历史通过合并提交保留。
- 原网页仓库独有的 `.nojekyll` 补入 `dist/`；其使用和发布说明整合到根目录 README。
- 原 Sites 项目标识及站点访问范围保留；GitHub Pages 工作流只上传 `dist/`。

## 在线入口

| 用途 | 地址 |
|---|---|
| 演奏网页 | <https://hongjinrui.github.io/air-chords/> |
| HTML 手册 | <https://hongjinrui.github.io/air-chords/manual.html> |
| 唯一维护仓库 | <https://github.com/hongjinrui/air-chords> |

旧的 `air-chords-web` 保留为归档仓库和入口跳转。首页、手册和旧 HTML 路径跳转到新站，保留查询参数与锚点；已有资源及 JSON 链接继续保留，以兼容旧收藏和下载地址。所有新改动都提交到本仓库。

## 后续更新

1. 在本仓库修改 `dist/`、文档或工具；按需要同步生成内容。
2. 运行 `npm test`，确认应用逻辑和 Python 谱面工具的检查通过。
3. 提交到 `main`，由 `Check and deploy Pages` 工作流再次检查并自动发布 `dist/`。

在 GitHub 仓库的 Settings → Pages 中，发布来源应为 **GitHub Actions**。工作流使用 GitHub 提供的短期令牌和 Pages 身份凭据，无需保存个人令牌。`package.json` 的 `private: true` 用于防止意外发布 npm 包，与 GitHub 仓库的公开状态无关。
