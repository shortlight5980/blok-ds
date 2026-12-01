export const layers = [
  { tag: 'CLIENT', name: '客户端', stack: 'Vue 3 + TypeScript', role: '提问与展示' },
  { tag: 'SESSION', name: '会话服务', stack: 'Java · Spring Boot', role: '会话与转发' },
  { tag: 'RETRIEVAL', name: '检索服务', stack: 'Python · FastAPI', role: '检索与回答' },
];

export const steps = [
  { layer: 0, short: '提问', title: '提出代码库问题', chapter: '问题从哪里开始？', duty: '客户端接收开发者关于代码库的问题。', input: '开发者的问题', output: '发往会话服务的提问' },
  { layer: 1, short: '转发', title: '管理会话并转发', chapter: '问题如何带上上下文？', duty: 'Java 服务管理会话和消息，把问题连同上下文交给检索服务。', input: '问题与会话上下文', output: '转发给检索服务的请求' },
  { layer: 2, short: '检索', title: '检索代码并组织回答', chapter: '回答的依据在哪里？', duty: 'Python 服务检索相关代码片段，由 Agent 辅助组织带来源的回答。', input: '代码库问题与相关片段', output: '带参考文件的回答' },
  { layer: 0, short: '回引', title: '回到参考文件', chapter: '怎样回到原始文件？', duty: '回答经会话服务回到客户端，逐步展示内容与参考文件的位置。', input: '回答流与来源信息', output: '可定位的参考文件' },
];

export const evidence = [
  { file: 'codemind-documented-architecture.png', label: '原架构图', caption: '按 CodeMind 项目文档整理的三端架构示意。', alt: 'CodeMind 文档中的 Vue 客户端、Java 会话服务及 Python 检索服务' },
  { file: 'quickwidget-workbench.png', label: '空态', caption: 'QuickWidget 本地工作台的空会话实拍。', alt: 'QuickWidget 实拍，左侧会话栏和右侧空白预览' },
  { file: 'quickwidget-preview-fixture.png', label: '预览', caption: '本地运行 · 模拟模型响应。计数器预览实拍。', alt: 'QuickWidget 本地预览，已生成极简计数器' },
  { file: 'quickwidget-code-fixture.png', label: '代码', caption: '本地运行 · 模拟模型响应。同一会话的代码页实拍。', alt: 'QuickWidget 本地代码视图展示单文件 HTML' },
];
