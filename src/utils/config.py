"""
配置管理模块（薄封装）

从 backend.config 统一导入，backend 为配置唯一来源。
供 src 内部模块（feishu_client、oss_uploader 等）使用。
"""

from backend.config import (
    get_env,
    get_feishu_config,
    get_llm_config,
    get_oss_config,
)

__all__ = ["get_env", "get_feishu_config", "get_llm_config", "get_oss_config"]
