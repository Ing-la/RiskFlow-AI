# Ops Risk Analytics 重建设计文档

> 设计日期：2025-02-10  
> 基于 Ops Risk Analytics 的运营数据自动化分析应用重建设计。

## 1. 项目概述

### 1.1 目标

在现有 Ops Risk Analytics 能力基础上，重新开发运营数据自动化分析应用，采用 Next.js 前端 + Python 后端架构，部署至公司自有服务器，通过网页 URL 展示报告，替代原有飞书附件链接形式。

### 1.2 约束与前提

- **开发环境**：完全在本地电脑开发，无公司服务器权限
- **数据来源**：手动从飞书多维表导出 Excel，上传至应用（暂不实现自动拉取）
- **部署**：交由技术部部署至公司服务器，无需 OSS
- **API 访问**：具备 LLM API 密钥与飞书 Webhook，可真实调用

### 1.3 核心设计原则（沿用原项目）

- 确定性优先：统计与计算由 Python 明确实现
- 口径统一：关键状态与指标采用业务规则统一规范
- 结构化输出：分析结果先结构化，再生成文本报告
- 大模型仅负责解读：不参与计算、不直接接触原始数据

---

## 2. 整体架构

### 2.1 系统组成

| 组件 | 技术栈 | 职责 |
|------|--------|------|
| 前端 | Next.js | 上传页、执行页、报告展示页 |
| 后端 | Python FastAPI | 分析逻辑、外部 API 调用、飞书推送 |
| 共享存储 | 输出目录 | `output/YYYY_MM/`，Python 写入，Next.js 读取 |

### 2.2 页面结构

- **上传页**：选择 Excel、配置月份、LLM/飞书参数
- **执行页**：触发分析、查看进度与日志
- **报告页**：`/reports/[year]-[month]`，展示图表、表格、LLM 解读

### 2.3 部署形态

- 两个进程：Next.js（如 3000 端口）+ Python FastAPI（如 8000 端口）
- 共用同一 `output/` 路径（容器或服务器挂载同一目录）

### 2.4 报告交付方式

- 飞书推送：包含报告 URL 链接（如 `https://your-server/reports/2025-02`）
- 用户点击链接：打开网页，展示完整报告（图表、表格、解读）
- 无需 OSS、PDF、Excel 下载

---

## 3. 项目结构与依赖管理

### 3.1 目录结构

```
RiskFlow AI/
├── .venv/                    # Python 虚拟环境（.gitignore）
├── requirements.txt          # Python 依赖
├── .env.example              # 环境变量示例
├── .gitignore
│
├── backend/                  # Python 后端
│   ├── main.py
│   ├── src/
│   │   ├── processing/
│   │   ├── metrics/
│   │   ├── visualization/
│   │   ├── llm/
│   │   ├── report/
│   │   ├── delivery/
│   │   └── utils/
│   └── ...
│
├── frontend/                 # Next.js 前端
│   ├── node_modules/         # 前端依赖（.gitignore）
│   ├── package.json
│   ├── app/
│   └── ...
│
├── data-demo/                # 测试数据
├── output/                   # 分析输出（.gitignore）
├── docs/
│   └── plans/
└── README.md
```

### 3.2 依赖管理

- **Python**：项目根目录 `.venv`，`pip install -r requirements.txt`
- **Next.js**：`frontend/` 下 `npm install`，依赖在 `frontend/node_modules/`
- **忽略规则**：`.venv/`、`node_modules/`、`output/`、`.env` 等不纳入版本控制

---

## 4. 数据流与 API 设计

### 4.1 数据流

1. **上传与执行**：Next.js 上传 Excel → 调用 Python `POST /api/analyze`，传入月份、文件、配置
2. **分析流程**：Python 执行快照、指标、图表、表格、LLM、飞书推送，输出写入 `output/YYYY_MM/`
3. **报告展示**：用户访问 `/reports/2025-02`，Next.js 从 `output/2025_02/` 读取并渲染

### 4.2 Python API

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/analyze` | POST | 接收 Excel、月份、配置，执行分析，返回任务 ID 或结果摘要 |
| `/api/health` | GET | 健康检查 |

### 4.3 报告数据读取

- Next.js API 路由（如 `app/api/reports/[month]/route.ts`）读取 `output/YYYY_MM/` 下的文件
- 需配置 `output` 路径（环境变量或常量），与 Python 写入路径一致

---

## 5. 报告页结构

### 5.1 内容布局

- 顶部：月份标题、核心结论摘要（LLM 输出）
- 主体：指标卡片、图表、表格，按原 Ops Risk Analytics 报告结构组织
- 图表：复用 Python 生成的 `figures/*.png`，或前端用 JSON 数据重新渲染（更灵活、可交互）
- 表格：读取 `tables/*.csv` 或 JSON，用表格组件展示

### 5.2 错误处理

- 报告不存在：返回 404，展示「报告不存在」页面
- 分析失败：Python 返回错误信息，前端展示并可重试
- 文件读取失败：返回 500，提示「报告数据异常」

---

## 6. 本地开发与测试

### 6.1 启动流程

1. 克隆项目，创建 `.venv` 并安装 Python 依赖
2. `cd frontend && npm install` 安装前端依赖
3. 启动 Python：`uvicorn backend.main:app --reload`
4. 启动 Next.js：`cd frontend && npm run dev`
5. 在 `data-demo/` 放入测试 Excel，通过上传页触发分析

### 6.2 联调

- 前端请求 `http://localhost:8000`（Python）
- 报告页请求 Next.js 自身 API，由 API 路由读取 `output/` 目录

### 6.3 交付给技术部

- README：环境要求、安装步骤、启动命令、环境变量说明
- `.env.example`：列出必需配置项（不含真实密钥）
- 可选：`docker-compose.yml` 方便一键启动

---

## 7. 后续扩展（预留）

- 定时任务：分析由 Python 独立完成（手动或 cron），可单独扩展
- 飞书多维表自动拉取：需创建飞书应用、申请权限，后续接入 API 替代手动 Excel 上传

---

## 附录：与原 Ops Risk Analytics 的对照

| 原项目 | 重建后 |
|--------|--------|
| GUI (tkinter) | Next.js 上传页 + 执行页 |
| 报告 PDF + OSS 链接 | 报告 URL + 网页展示 |
| 飞书推送摘要 + 附件链接 | 飞书推送摘要 + 报告 URL |
| 命令行 + GUI | 主要通过 Web 界面操作 |
| 数据处理、指标、图表、LLM、飞书 | 已复制至 RiskFlow AI/src/，项目自包含 |

**注**：RiskFlow AI 已自包含全部分析逻辑，可删除参考项目 Ops Risk Analytics。
