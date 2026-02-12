# 报告页视觉与布局设计

**日期**: 2025-02-10  
**状态**: 已确认

## 概述

优化 RiskFlow AI 报告页的视觉与布局：后端图表采用简约科技风，前端采用主次分区布局，兼顾设计感与可读性。

---

## 一、后端图表风格（简约科技风）

### 配色与基础

- **背景色**: `#F8FAFC`，浅灰，避免纯白刺眼
- **主色**: 青色 `#06B6D4`、蓝色 `#3B82F6`，柱状图用双色区分主辅
- **边框**: 坐标轴 `#E2E8F0`，网格 `alpha=0.5`

### 图表元素

- **圆角柱状**: 使用 `bar` 的圆角参数，形成 modern bar chart 效果
- **渐变填充**: 柱体垂直渐变（浅→深），增强层次感
- **轻微阴影**: `shadow=True` 或偏移矩形，提升立体感

### 字体与间距

- **标题**: 16–18pt，`weight=600`
- **数值标注**: 10–12pt，与柱子颜色协调
- **边距**: `fig.subplots_adjust` 控制留白

### 实现位置

- 文件: `src/visualization/generate_charts.py`
- 修改: `COLOR_SCHEME`、`CHART_STYLE`、`save_chart()` 的 `facecolor`
- 新增: 圆角柱封装或 `ax.bar()` 统一封装

---

## 二、前端整体布局（主次分区）

### 页面结构

**顶部总览区**

- 固定头部：报告标题 + 视图切换（管理层 / 质量部 / 运营部）
- 4–6 个 KPI 卡片横向排列：总记录数、已完成数、开通率、调用率等
- 卡片样式：浅底、细边框、圆角，重要指标用主色点缀

**下方详情区**

- 各指标块（A1–E1）按顺序纵向排列
- 每块独立模块：标题栏 + 图表/表格/文本
- 模块间距约 2rem，形成清晰分区

### 层级与留白

- 最大宽度 1200px，居中
- 总览区与详情区间距 ≥ 2.5rem
- 模块内 padding 一致（约 1.5rem）

### 视觉统一

- 配色与图表一致：主色 `#06B6D4` / `#3B82F6`，背景 `#F8FAFC`
- 模块边框与阴影统一
- 字体：标题 600，数字用等宽

---

## 三、数据流与异常处理

### 数据流

1. 进入 `/reports/{month}` 或 `/reports/{month}/{view}`
2. `GET /api/report-view-config?view=xxx` → 获取该视图的 `indicator_blocks`
3. 总览 KPI 从 blocks 或 summary 接口获取
4. `GET /api/reports/{month}/blocks?ids=A1,A2,...` 按块分批请求
5. 图表使用返回的图片 URL 或现有 figures 路径

### 懒加载

- 使用 IntersectionObserver 监听各块进入视口
- 进入视口后再请求对应 blocks

### 异常处理

| 场景           | 处理方式                                       |
|----------------|-----------------------------------------------|
| 图表加载失败   | 占位提示「图表加载失败」+ 可选重试            |
| 块数据为空     | 显示「暂无数据」，不占大面积空白               |
| 视图配置缺失   | 回退到全量或默认视图，控制台记录警告           |

### 组件划分

- `ReportHeader`: 标题 + 视图切换
- `OverviewCards`: KPI 卡片网格
- `BlockRenderer`: 根据块类型渲染 chart / table / text
- `LazyBlock`: IntersectionObserver 封装，触发加载

---

## 四、相关文件

| 文件 | 说明 |
|------|------|
| `src/visualization/generate_charts.py` | 图表样式改造 |
| `frontend/components/ReportView.tsx` | 报告主组件 |
| `frontend/app/reports/[month]/page.tsx` | 报告路由 |
| `frontend/app/reports/[month]/[view]/page.tsx` | 定制视图路由 |
