"""
数字与百分比格式化工具

供报告生成、飞书推送等模块复用。
"""

from typing import Any


def format_number(num: Any, decimal_places: int = 0) -> str:
    """格式化数字（千分位）"""
    if num is None:
        return "-"
    try:
        if decimal_places == 0:
            return f"{int(num):,}"
        return f"{float(num):,.{decimal_places}f}"
    except (ValueError, TypeError):
        return str(num)


def format_percentage(num: Any, decimal_places: int = 1) -> str:
    """格式化百分比（0.15 -> 15.0%）"""
    if num is None:
        return "-"
    try:
        return f"{float(num) * 100:.{decimal_places}f}%"
    except (ValueError, TypeError):
        return str(num)
