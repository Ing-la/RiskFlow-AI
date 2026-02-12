# RiskFlow AI

运营数据自动化分析应用，基于 Next.js 前端 + Python 后端架构。

## 项目结构

```
RiskFlow AI/
├── backend/           # Python FastAPI 后端
├── frontend/          # Next.js 前端
├── src/               # 分析逻辑（processing, metrics, report, delivery 等）
├── data/              # 数据目录
│   ├── raw/           # 上传的原始数据
│   ├── snapshot/      # 月度快照
│   └── history/       # 历史归档
├── data-demo/         # 测试数据
├── output/            # 分析输出
├── docs/
└── requirements.txt
```

## 快速开始

### 方式一：一键启动（推荐）

双击运行 `start-dev.bat`，会打开后端和前端两个窗口。统一访问 **http://localhost:3001**。

### 方式二：手动启动

**1. 后端**
```bash
.venv\Scripts\activate
uvicorn backend.main:app --reload
# 默认 http://localhost:8000
```

**2. 前端**
```bash
cd frontend
npm install
npm run dev
# 默认 http://localhost:3000
```

**为什么需要同时启动？** 前端只负责页面展示，上传、分析、推送、配置等操作都通过 API 调用后端。页面上的 `/api/*` 请求会被代理到后端，所以后端必须运行才能正常使用。

### 3. 环境准备（首次）

**方式一：使用脚本（推荐 Windows）**

```bash
# 双击或命令行运行
setup.bat
```

**方式二：手动执行**

```bash
# 创建虚拟环境
python -m venv .venv
.venv\Scripts\activate   # Windows
# source .venv/bin/activate  # Linux/Mac

# 安装依赖（若遇文件占用，请关闭 IDE 后重试）
pip install -r requirements.txt

# 配置环境变量
copy .env.example .env    # Windows
# cp .env.example .env   # Linux/Mac
# 编辑 .env 填入 FEISHU_WEBHOOK_URL、REPORT_BASE_URL 等
```

**已创建目录：**

- `data/raw/` - 上传的原始数据
- `data/snapshot/` - 月度快照
- `data/history/` - 历史归档
- `output/` - 分析输出

### 2. 启动后端

```bash
uvicorn backend.main:app --reload
```

API 默认运行在 http://localhost:8000

### 3. 测试分析

将 Excel 测试数据放入 `data-demo/` 或 `data/raw/`，然后：

```bash
# 健康检查
curl http://localhost:8000/api/health

# 分析接口（需通过前端或 Postman 上传 Excel）
# POST /api/analyze
# - file: Excel 文件
# - month: 2025-02
# - include_llm: true
# - push_to_feishu: true
```

## API 接口

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/health` | GET | 健康检查 |
| `/api/analyze` | POST | 执行月度分析（上传 Excel + 月份 + 配置） |
| `/api/reports/{month}` | GET | 获取报告数据 |
| `/api/reports/{month}/file` | GET | 获取报告文件（图表、表格） |
| `/api/demo-files` | GET | 列出 data-demo 中的测试文件 |

## 环境变量

见 `.env.example`。主要配置：

- `REPORT_BASE_URL`：报告页基础 URL（飞书推送中的链接）
- `FEISHU_WEBHOOK_URL`：飞书 Webhook（推送摘要）
- `ALIYUN_BAILIAN_API_KEY`：LLM 分析（可选）

## 测试

```bash
# 快速测试分析流水线（不依赖 HTTP）
.venv\Scripts\python.exe test_analyze.py

# 启动后端后测试 API
# GET http://localhost:8000/api/health
# GET http://localhost:8000/api/reports/2025-12
```

## 设计文档

详见 [docs/plans/2025-02-10-ops-risk-analytics-rebuild-design.md](docs/plans/2025-02-10-ops-risk-analytics-rebuild-design.md)
