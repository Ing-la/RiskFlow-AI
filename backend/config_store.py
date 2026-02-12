"""
运行时配置存储

将管理员在 UI 中修改的配置保存到 JSON 文件，启动时加载并覆盖环境变量。
支持多飞书机器人（feishu_bots）。
脱敏展示：按密钥位数显示相同个数的 *，不直接暴露内容。
"""

import json
import os
import re
import uuid
from pathlib import Path
from typing import Any, Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent
CONFIG_DIR = PROJECT_ROOT / "data"
CONFIG_FILE = CONFIG_DIR / "runtime_config.json"
ENV_FILE = PROJECT_ROOT / ".env"

# 配置项与 env 键的映射（单值配置）
CONFIG_KEYS = {
    "report_base_url": "REPORT_BASE_URL",
    # 智谱 GLM
    "zhipu_api_key": "ZHIPU_API_KEY",
    "zhipu_base_url": "ZHIPU_BASE_URL",
    # 通义千问（阿里云百炼）
    "aliyun_bailian_api_key": "ALIYUN_BAILIAN_API_KEY",
    "aliyun_bailian_base_url": "ALIYUN_BAILIAN_BASE_URL",
    # 当前启用的 LLM：zhipu | qwen
    "llm_provider": "LLM_PROVIDER",
    # 兼容旧版（保留不写入 CONFIG_KEYS，不写入 env 的 openai/dify 键仅作兼容）
    "openai_api_key": "OPENAI_API_KEY",
    "dify_api_key": "DIFY_API_KEY",
    "dify_base_url": "DIFY_BASE_URL",
}

# 需要脱敏展示的字段
MASKED_KEYS = {
    "zhipu_api_key",
    "aliyun_bailian_api_key",
    "openai_api_key",
    "dify_api_key",
}

# 兼容旧版单飞书配置，映射到第一个 bot（若存在）
LEGACY_FEISHU_ENV = {
    "FEISHU_WEBHOOK_URL": "webhook_url",
    "FEISHU_WEBHOOK_SECRET": "webhook_secret",
}

# 指标块与表格的映射（用于定制推送时筛选表格附件）
BLOCK_TO_TABLE = {
    "A4": "new_opened_list",
    "A5": "new_called_list",
    "B3": "long_test_records",
    "C4": "intent_not_opened",
    "D1": "completed_no_intent",
    "D2": "opened_not_called",
}

# 预设：管理层、质量部、运营部
PRESET_INDICATOR_BLOCKS = {
    "管理层": ["A1", "A2", "A3", "A5", "C1", "C2", "E1", "D2"],
    "质量部": ["B1", "B2", "B3", "C4", "D1", "D2", "A3"],
    "运营部": ["A4", "A5", "C2", "C3", "C4", "D2", "D3", "A2"],
}


def _ensure_config_dir():
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)


def _mask_value(val: str) -> str:
    """按原值位数返回等长 *，不暴露内容"""
    if not val or not str(val).strip():
        return ""
    return "*" * len(str(val).strip())


def _is_masked_value(val: str) -> bool:
    """判断是否为脱敏占位（全 *），前端提交时表示「保留原值」"""
    if not val or not str(val).strip():
        return False
    return all(c == "*" for c in str(val).strip())


def _remove_from_env_file(env_key: str) -> None:
    """从 .env 中移除指定 key 所在行，避免未配置项造成误导"""
    if not ENV_FILE.exists():
        return
    try:
        lines = []
        pattern = re.compile(r"^\s*" + re.escape(env_key) + r"\s*=", re.IGNORECASE)
        with open(ENV_FILE, "r", encoding="utf-8") as f:
            for line in f:
                if not pattern.match(line.strip()):
                    lines.append(line)
        with open(ENV_FILE, "w", encoding="utf-8") as f:
            f.writelines(lines)
    except Exception:
        pass


def _load_raw() -> dict:
    """从文件加载原始配置"""
    if not CONFIG_FILE.exists():
        return {}
    try:
        with open(CONFIG_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def _get_feishu_bots() -> list:
    """获取飞书机器人列表"""
    raw = _load_raw()
    bots = raw.get("feishu_bots")
    if isinstance(bots, list) and bots:
        pass
    elif raw.get("feishu_webhook_url"):
        # 兼容旧版单机器人配置
        bots = [{
            "id": str(uuid.uuid4()),
            "name": "默认",
            "webhook_url": str(raw["feishu_webhook_url"]).strip(),
            "webhook_secret": (raw.get("feishu_webhook_secret") or "").strip(),
            "applied": True,
        }]
    else:
        bots = []
    if not isinstance(bots, list):
        bots = []
    result = []
    for b in bots:
        if isinstance(b, dict) and b.get("webhook_url"):
            blocks = b.get("indicator_blocks")
            if not isinstance(blocks, list):
                blocks = []
            result.append({
                "id": b.get("id") or str(uuid.uuid4()),
                "name": (b.get("name") or "").strip() or "未命名",
                "webhook_url": str(b.get("webhook_url", "")).strip(),
                "webhook_secret": (b.get("webhook_secret") or "").strip(),
                "applied": bool(b.get("applied", False)),
                "indicator_blocks": blocks,
            })
    return result


def get_applied_bots_for_push() -> list:
    """获取已应用的机器人（供推送 API 使用），仅返回 id, name, webhook_url, webhook_secret"""
    bots = _get_feishu_bots()
    return [b for b in bots if b["applied"]]


def get_bot_by_id(bot_id: str) -> Optional[dict]:
    """根据 id 获取机器人配置"""
    for b in _get_feishu_bots():
        if b["id"] == bot_id:
            return b
    return None


def get_indicator_blocks_by_view_name(view_name: str) -> Optional[list]:
    """
    根据 view 名称（机器人名称）获取其 indicator_blocks。
    仅在已应用的机器人中查找，精确匹配 name。
    返回 None 表示未找到；返回空列表表示找到但未配置块（按完整报告处理）。
    """
    bots = _get_feishu_bots()
    for b in bots:
        if not b.get("applied"):
            continue
        if (b.get("name") or "").strip() == (view_name or "").strip():
            blocks = b.get("indicator_blocks")
            return blocks if isinstance(blocks, list) else []
    return None


def load_and_apply() -> None:
    """
    加载运行时配置并应用到 os.environ。
    单值配置覆盖环境变量；未在 runtime_config 中的 key 从 env 和 .env 移除，避免误导。
    """
    raw = _load_raw()
    for key, env_key in CONFIG_KEYS.items():
        val = raw.get(key)
        if val is not None and str(val).strip():
            os.environ[env_key] = str(val).strip()
        else:
            # 未配置则从 env 和 .env 移除
            os.environ.pop(env_key, None)
            _remove_from_env_file(env_key)

    # 兼容旧版：若存在第一个已应用的 bot，写入 FEISHU_WEBHOOK_URL 供旧代码使用
    bots = raw.get("feishu_bots")
    if isinstance(bots, list) and len(bots) > 0:
        first = bots[0]
        if isinstance(first, dict) and first.get("webhook_url"):
            os.environ["FEISHU_WEBHOOK_URL"] = str(first["webhook_url"]).strip()
            if first.get("webhook_secret"):
                os.environ["FEISHU_WEBHOOK_SECRET"] = str(first["webhook_secret"]).strip()


def get_config(include_masked: bool = False) -> dict:
    """
    获取当前配置（供 API 返回）。
    include_masked: 若为 False，敏感字段返回 "***"
    """
    raw = _load_raw()
    result = {}

    for key, env_key in CONFIG_KEYS.items():
        val = raw.get(key)  # 仅以 runtime_config 为准，不从 env 合并
        val_str = str(val).strip() if val else ""
        if key in MASKED_KEYS and not include_masked:
            result[key] = _mask_value(val_str) if val_str else ""
        else:
            result[key] = val_str

    # 飞书机器人列表（脱敏：按位数显示 *）
    bots = _get_feishu_bots()
    result["feishu_bots"] = []
    for b in bots:
        r = dict(b)
        if not include_masked:
            if r.get("webhook_url"):
                r["webhook_url"] = _mask_value(r["webhook_url"])
            if r.get("webhook_secret"):
                r["webhook_secret"] = _mask_value(r["webhook_secret"])
        result["feishu_bots"].append(r)

    return result


def save_config(updates: dict) -> dict:
    """
    保存配置更新。
    - 单值配置：写入文件并同步到 os.environ
    - feishu_bots：完整替换，敏感字段留空表示不修改
    """
    raw = _load_raw()

    # 处理 feishu_bots
    if "feishu_bots" in updates:
        new_bots = updates["feishu_bots"]
        if not isinstance(new_bots, list):
            new_bots = []
        existing = {b["id"]: b for b in _get_feishu_bots()}
        saved_bots = []
        for nb in new_bots:
            bid = nb.get("id") or str(uuid.uuid4())
            old = existing.get(bid, {})
            webhook_url = str(nb.get("webhook_url") or "").strip()
            if not webhook_url or _is_masked_value(webhook_url):
                webhook_url = old.get("webhook_url") or ""
            if not webhook_url:
                continue
            secret = (nb.get("webhook_secret") or "").strip()
            if not secret or _is_masked_value(secret):
                secret = old.get("webhook_secret") or ""
            blocks = nb.get("indicator_blocks")
            if not isinstance(blocks, list):
                blocks = []
            saved_bots.append({
                "id": bid,
                "name": (nb.get("name") or "").strip() or "未命名",
                "webhook_url": webhook_url,
                "webhook_secret": secret,
                "applied": bool(nb.get("applied", False)),
                "indicator_blocks": blocks,
            })
        raw["feishu_bots"] = saved_bots

    # 处理单值配置
    for key, value in updates.items():
        if key == "feishu_bots":
            continue
        if key not in CONFIG_KEYS:
            continue
        val_str = str(value).strip() if value else ""
        if value is None or not val_str:
            if key in MASKED_KEYS:
                continue
            raw.pop(key, None)
            env_key = CONFIG_KEYS[key]
            os.environ.pop(env_key, None)
            _remove_from_env_file(env_key)
        elif key in MASKED_KEYS and _is_masked_value(val_str):
            continue  # 前端提交的脱敏占位，保持原值
        else:
            raw[key] = val_str
            os.environ[CONFIG_KEYS[key]] = val_str

    _ensure_config_dir()
    with open(CONFIG_FILE, "w", encoding="utf-8") as f:
        json.dump(raw, f, ensure_ascii=False, indent=2)

    # 重新应用 feishu 到 env（兼容旧代码）
    if "feishu_bots" in raw and raw["feishu_bots"]:
        first = raw["feishu_bots"][0]
        os.environ["FEISHU_WEBHOOK_URL"] = str(first.get("webhook_url", "")).strip()
        if first.get("webhook_secret"):
            os.environ["FEISHU_WEBHOOK_SECRET"] = str(first["webhook_secret"]).strip()
    else:
        os.environ.pop("FEISHU_WEBHOOK_URL", None)
        os.environ.pop("FEISHU_WEBHOOK_SECRET", None)

    return get_config()
