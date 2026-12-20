# 仓库合并与发布

2026-12-14 起，Air Chords 的应用源码、网页发布内容、操作手册、谱库、编谱 skill 和测试统一维护于公开仓库 [`hongjinrui/air-chords`](https://github.com/hongjinrui/air-chords)。

## 历史与文件

- 原源码仓库合并前提交：`19ad3f34a0c269619d6ff9c4d0195e457c4ecba3`。
- 原网页仓库合并前提交：`e4a9a9300f662c39314eadbd353e3e212edff63c`。
- 2026-12-15 将原网页仓库最后的跳转提交 `9bfd17de496a1c5c7d6127a4934d4c51e0f0c865` 也并入历史，完整保留旧仓库的所有提交。
- 两边的 63 个网页运行文件逐一比对完全一致，因此保留 `dist/` 这一份应用内容；原网页仓库的独立 Git 历史通过合并提交保留。
- 原网页仓库独有的 `.nojekyll` 补入 `dist/`；其使用和发布说明整合到根目录 README。
- 原 Sites 项目标识及站点访问范围保留；GitHub Pages 工作流只上传 `dist/`。

## 在线入口

| 用途 | 地址 |
|---|---|
| 演奏网页 | <https://hongjinrui.github.io/air-chords/> |
| HTML 手册 | <https://hongjinrui.github.io/air-chords/manual.html> |
| 唯一维护仓库 | <https://github.com/hongjinrui/air-chords> |

2026-12-14 曾将旧 `air-chords-web` 归档以保留跳转；2026-12-15 按只保留一个公开仓库的要求移除旧仓库。此后只使用上表的新仓库和在线地址，旧网址及旧资源链接停止提供服务。原仓库的完整 Git 历史保留在本仓库，删除前另存了本地 Git bundle 备份。

## 后续更新

2026-12-20 从用户提供的 `Air-Chords-1.0-local.zip` 更新至 1.0：加入自由指板旋律、触屏、合奏、录音、MusicXML 导入、新手教程及扩展音色和曲库。保留原仓库提交历史与现有 Pages 地址，继续由工作流部署 `dist/`。应用在浏览器中运行，无需后端或本地 Python 服务；摄像头需要浏览器授权。单文件 `Air-Chords.html` 是可用 `tools/pack.py` 重建的本地发行物，不提交到源码仓库。

1. 在本仓库修改 `dist/`、文档或工具；按需要同步生成内容。
2. 运行 `npm test`，确认应用逻辑和 Python 谱面工具的检查通过。
3. 提交到 `main`，由 `Check and deploy Pages` 工作流再次检查并自动发布 `dist/`。

在 GitHub 仓库的 Settings → Pages 中，发布来源应为 **GitHub Actions**。工作流使用 GitHub 提供的短期令牌和 Pages 身份凭据，无需保存个人令牌。`package.json` 的 `private: true` 用于防止意外发布 npm 包，与 GitHub 仓库的公开状态无关。
