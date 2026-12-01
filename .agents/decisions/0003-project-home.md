# ADR 0003：项目展示首页与独立博客目录

- 状态：提议（随本 PR 评审）
- 日期：2026-12-01

## 背景

维护者选定「技术手记」作为首页，要求访客打开站点即可翻阅 CodeMind、查阅 RAG 来源并试用 QuickWidget。原首页同时承担文章目录和桌面背景动画。

## 决策

`/` 在构建时渲染项目展示。`/blog/` 承载原文章目录及背景动画，`/posts/<slug>/`、RSS 和既有文章地址继续沿用。首页和博客共享主题偏好、站点元数据与路径工具。

项目手记使用 Canvas 绘图、Three.js 的几何运算和原生 DOM。RAG 的预置回答引用本仓库源码。QuickWidget 的示例在构建时生成独立 HTML，访客选择后才加载，在仅允许脚本的沙盒中预览。站点只请求同源静态资源。

## 后果

首页成为项目入口，阅读文章通过导航中的「博客」进入。项目样式和演示逻辑按路由加载，部署仍使用现有 Astro 和 GitHub Pages 流程。

见[技术设计](../design/initial-design.md)与 [Issue #58](https://github.com/shortlight5980/blok-ds/issues/58)。
