export const widgetExamples = [
  { id: 'counter', keywords: /计数|加减|counter/i, title: '极简计数器' },
  { id: 'settings', keywords: /设置|偏好|通知|settings/i, title: '偏好设置' },
  { id: 'timer', keywords: /倒计时|番茄|计时|timer/i, title: '专注倒计时' },
  { id: 'rating', keywords: /评分|星级|颗星|rating/i, title: '评分组件' },
  { id: 'product', keywords: /商品|购物袋|笔记本|product/i, title: '商品卡片' },
];

export const matchExample = prompt => widgetExamples.find(({ keywords }) => keywords.test(prompt));
