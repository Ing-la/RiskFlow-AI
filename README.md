# RiskFlow AI

> 运营数据自动化分析应用，支持 Excel 上传、指标计算、图表报告与飞书推送

[![Python](https://img.shields.io/badge/Python-3.10+-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-green.svg)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-14-black.svg)](https://nextjs.org/)

## 功能特性

- **Excel 上传分析**：上传运营台账数据，选择目标月份，自动生成月度分析报告
- **多维度指标**：规模结构、流程进度、转化漏斗、滞后风险等
- **可视化报告**：图表、表格、Markdown/PDF 输出
- **LLM 解读**：支持智谱 GLM、通义千问生成结论与行动建议
- **飞书推送**：多机器人、可定制指标块、报告链接直达
- **管理员配置**：报告链接、大模型 API、飞书 Webhook 均通过 Web 界面配置

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Next.js 14、Tailwind CSS |
| 后端 | Python 3.10+、FastAPI |
| 分析 | pandas、matplotlib、reportlab |
| LLM | 智谱 GLM / 通义千问 |

## 快速开始

### 前置要求

- Python 3.10+
- Node.js 18+
- npm 或 pnpm

### 1. 初始化（首次）

```bash
# Python 虚拟环境
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt

# 前端依赖
cd frontend && npm install && cd ..
```

### 2. 启动

```bash
start.bat
```

若无 `.venv` 或 `frontend/node_modules`，脚本会提示并退出。

### 3. 配置环境变量

```bash
# 复制示例配置
copy .env.example .env   # Windows
# cp .env.example .env   # Linux / Mac

# 编辑 .env，至少填入
# ADMIN_SECRET=你的管理员密码    # 访问 /admin 配置页必需
# REPORT_BASE_URL=http://localhost:3001
```

### 4. 使用

前后端需**同时运行**方可使用：前端提供页面，后端处理 API。`start.bat` 会一并启动二者。

访问 **http://localhost:3001** 使用应用。

### 5. 首次配置

1. 打开 `/admin`，输入 `.env` 中的 `ADMIN_SECRET`
2. 配置报告链接、大模型 API Key、飞书 Webhook
3. 配置保存至 `data/runtime_config.json`（不写入 .env）

## 目录结构

```
RiskFlow AI/
├── backend/           # FastAPI 后端
│   ├── main.py        # API 入口
│   ├── config.py      # 路径与基础配置
│   ├── config_store.py # 运行时配置（LLM、飞书等）
│   └── pipeline.py    # 分析流水线
├── frontend/          # Next.js 前端
│   ├── app/           # 路由与页面
│   └── components/    # 通用组件
├── src/               # 分析逻辑
│   ├── processing/    # 数据快照
│   ├── metrics/       # 指标计算
│   ├── visualization/ # 图表生成
│   ├── llm/           # LLM 解读
│   ├── report/        # 报告生成
│   └── delivery/      # 飞书推送
├── data/              # 数据目录
│   ├── raw/           # 上传原始数据
│   ├── snapshot/      # 月度快照
│   ├── history/       # 历史归档
│   └── runtime_config.json  # UI 配置存储
├── data-demo/         # 测试数据
├── output/            # 分析输出（报告、图表、表格）
├── start.bat          # 一键启动（含环境初始化与进程清理）
└── requirements.txt
```

## API 接口

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/health` | GET | 健康检查 |
| `/api/analyze` | POST | 月度分析（上传 Excel + 月份），支持 `stream=true` 返回进度 |
| `/api/reports` | GET | 报告月份列表 |
| `/api/reports/{month}` | GET | 报告数据 |
| `/api/reports/{month}/file` | GET | 报告文件（图表、表格） |
| `/api/config` | GET/PUT | 运行时配置（需 X-Admin-Token） |
| `/api/feishu-bots` | GET | 已应用飞书机器人 |
| `/api/push/{month}` | POST | 推送报告到飞书 |

## 环境变量

| 变量 | 说明 | 必填 |
|------|------|------|
| `ADMIN_SECRET` | 管理员 Token，访问 /admin 必需 | 是 |
| `REPORT_BASE_URL` | 报告页基础 URL（飞书推送链接） | 否 |
| `FEISHU_WEBHOOK_URL` | 飞书 Webhook（可在管理界面配置） | 否 |

大模型 API Key、飞书 Webhook 等建议在 `/admin` 页面配置，保存至 `data/runtime_config.json`。

## 故障排查

- **端口占用**：`start.bat` 会先释放 8000、3001 再启动，重复运行即重启
- **虚拟环境损坏**：删除 `.venv` 文件夹后重新运行 `start.bat`
- **后端地址**：默认 8000，可通过 `NEXT_PUBLIC_API_URL` 在 frontend 中指定

## 设计文档

详见 [docs/plans/2025-02-10-ops-risk-analytics-rebuild-design.md](docs/plans/2025-02-10-ops-risk-analytics-rebuild-design.md)
