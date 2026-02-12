"""
后端配置模块

集中管理路径、环境变量和运行时配置，支持本地开发与部署。
"""

import os
from pathlib import Path
from typing import Optional

# 尝试加载 .env
try:
    from dotenv import load_dotenv
    _project_root = Path(__file__).resolve().parent.parent
    _env_path = _project_root / ".env"
    if _env_path.exists():
        load_dotenv(_env_path, override=True)
except ImportError:
    pass
except Exception:
    pass


def _get_project_root() -> Path:
    """RiskFlow AI 项目根目录"""
    return Path(__file__).resolve().parent.parent


# 路径配置（均在 RiskFlow AI 根目录下）
PROJECT_ROOT = _get_project_root()
RAW_DATA_DIR = PROJECT_ROOT / "data" / "raw"
SNAPSHOT_DIR = PROJECT_ROOT / "data" / "snapshot"
HISTORY_DIR = PROJECT_ROOT / "data" / "history"
OUTPUT_DIR = PROJECT_ROOT / "output"
DATA_DEMO_DIR = PROJECT_ROOT / "data-demo"


def get_env(key: str, default: Optional[str] = None, required: bool = False) -> Optional[str]:
    """从环境变量读取配置"""
    value = os.getenv(key, default)
    if required and (value is None or value.strip() == ""):
        raise ValueError(f"必需的环境变量 {key} 未设置")
    return value


def get_report_base_url() -> Optional[str]:
    """报告页基础 URL，用于生成飞书推送中的报告链接"""
    return get_env("REPORT_BASE_URL", default="http://localhost:3000")


def get_feishu_webhook() -> Optional[str]:
    """飞书 Webhook URL"""
    return get_env("FEISHU_WEBHOOK_URL")


def ensure_dirs():
    """确保必要目录存在"""
    RAW_DATA_DIR.mkdir(parents=True, exist_ok=True)
    SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
    HISTORY_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
