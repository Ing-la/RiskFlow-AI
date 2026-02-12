# 管理员配置与报告链接设计

> 设计日期：2025-02-10

## 1. 报告可复制链接

- **报告页** `/reports/[month]`：标题旁增加「复制链接」按钮，一键复制完整 URL
- **报告列表**：每条报告右侧增加复制图标，点击复制该报告链接

## 2. 管理员配置面板

### 2.1 入口

- 首页右上角「管理员」链接 → `/admin`
- 需输入 ADMIN_SECRET（.env 中配置）才能访问

### 2.2 配置项

| 分类 | 配置项 | 说明 |
|------|--------|------|
| 报告链接 | report_base_url | 飞书推送中的报告页基础 URL |
| 飞书 | feishu_webhook_url | Webhook URL |
| 飞书 | feishu_webhook_secret | 签名密钥（可选） |
| 大模型 | aliyun_bailian_api_key | 阿里云百炼 API Key |
| 大模型 | aliyun_bailian_base_url | 阿里云百炼 Base URL |
| 大模型 | openai_api_key | OpenAI API Key |
| 大模型 | dify_api_key | Dify API Key |
| 大模型 | dify_base_url | Dify Base URL |

### 2.3 存储

- 配置保存在 `data/runtime_config.json`
- 后端启动时加载，覆盖环境变量
- 敏感字段（API Key、Secret）在 API 返回时脱敏为 `***`

### 2.4 认证

- 请求头 `X-Admin-Token` 需等于 `ADMIN_SECRET`
- 未配置 ADMIN_SECRET 时，配置 API 返回 503
