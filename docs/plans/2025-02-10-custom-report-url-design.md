# 定制报告 URL 设计

> 设计日期：2025-02-10  
> 为每个飞书机器人推送不同报告链接，点击后只展示该机器人关注的指标块。

---

## 1. URL 与路由

**推送链接**：`{base_url}/reports/{month}/{view}`，`view` 为机器人名称（URL 编码）。

**前端路由**：
- `/reports/[month]`：完整报告
- `/reports/[month]/[view]`：定制视图，仅渲染该 view 对应的指标块

**匹配规则**：view 与已应用机器人的 name 精确匹配；未匹配则回退到完整报告。

---

## 2. 数据流与 API

**GET /api/report-view-config?view={name}**  
返回 `{ "indicator_blocks": ["A1","A2",...] }`。按 name 查找已应用机器人，返回其 indicator_blocks；未找到返回 404。

**推送**：`report_url = base_url + /reports/{month}/{encodeURIComponent(bot.name)}`（当 bot 有 indicator_blocks 时）。

**报告页**：有 view 时请求该 API 获取 indicator_blocks，据此过滤渲染。

---

## 3. 块 ID 与 ReportView

| 块 | 内容 |
|----|------|
| A1 | 规模与结构概览 |
| A2 | 整体进展汇总、漏斗图 |
| A3 | 本月新进展摘要 |
| A4 | 本月新开通明细表 |
| A5 | 本月新调用明细表 |
| B1 | 测试流程进度 |
| B2 | 测试周期与效率 |
| B3 | 超长测试明细 |
| C1 | 核心转化指标 |
| C2 | 产品调用率排名 |
| C3 | 客户调用率排名 |
| C4 | 有意向未开通列表 |
| D1 | 完成无意向风险 |
| D2 | 开通未调用风险 |
| D3 | 不接入原因分布 |
| E1 | LLM 解读摘要 |

---

## 4. 边界与兼容

- 仅已应用机器人有定制 view；未匹配回退完整报告
- 未配置 indicator_blocks 的机器人仍用 `/reports/{month}`
