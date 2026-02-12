"""
分析流水线编排模块

串联分析流程，提供健壮的错误处理与状态反馈。
"""

import os
import sys
import shutil
from pathlib import Path
from typing import Optional, Dict, Any, Callable
from datetime import datetime

# 确保项目根目录在路径中（用于 from src.xxx）
_project_root = Path(__file__).resolve().parent.parent
if str(_project_root) not in sys.path:
    sys.path.insert(0, str(_project_root))

from backend.config import (
    RAW_DATA_DIR,
    OUTPUT_DIR,
    PROJECT_ROOT,
    get_report_base_url,
    ensure_dirs,
)


class PipelineError(Exception):
    """流水线执行错误"""
    def __init__(self, step: str, message: str, cause: Optional[Exception] = None):
        self.step = step
        self.message = message
        self.cause = cause
        super().__init__(f"[{step}] {message}")


def _run_in_project_context(func, *args, **kwargs):
    """
    在项目根目录上下文中执行函数。
    分析模块现已统一使用 backend.config 的绝对路径，chdir 仅作兼容保留。
    """
    original_cwd = os.getcwd()
    try:
        os.chdir(PROJECT_ROOT)
        return func(*args, **kwargs)
    finally:
        os.chdir(original_cwd)


def run_analysis_pipeline(
    raw_file_path: Path,
    month: str,
    include_llm: bool = True,
    skip_snapshot: bool = False,
    skip_metrics: bool = False,
    skip_report: bool = False,
    progress_callback: Optional[Callable[[str, str], None]] = None,
) -> Dict[str, Any]:
    """
    执行完整分析流水线。

    Args:
        raw_file_path: raw 数据文件路径（Excel）
        month: 目标月份，格式 YYYY-MM
        include_llm: 是否包含 LLM 分析
        skip_snapshot: 是否跳过 snapshot 生成
        skip_metrics: 是否跳过指标计算
        skip_report: 是否跳过报告生成

    Returns:
        执行结果字典，包含 success, message, output_dir, report_url 等
    """
    # 分析前重新加载 runtime_config，确保使用最新配置（避免 pipeline 内 load_dotenv 覆盖已保存的 llm_provider 等）
    from backend.config_store import load_and_apply
    load_and_apply()

    ensure_dirs()
    result = {
        "success": False,
        "message": "",
        "step": "",
        "output_dir": None,
        "report_url": None,
        "error_detail": None,
    }

    # 验证月份格式
    try:
        datetime.strptime(month, "%Y-%m")
    except ValueError:
        raise PipelineError("validation", f"月份格式不正确，应为 YYYY-MM，例如：2025-02")

    # 验证文件存在
    if not raw_file_path.exists():
        raise PipelineError("validation", f"文件不存在：{raw_file_path}")

    # 验证 Excel 结构（无需 chdir，直接读取文件）
    from src.utils.file_validator import validate_excel_structure
    is_valid, error_msg = validate_excel_structure(raw_file_path)
    if not is_valid:
        raise PipelineError("validation", error_msg or "Excel 文件结构验证失败")

    # 确保 raw 目录有且仅有当前文件（流水线期望从 raw 读取）
    raw_dir = RAW_DATA_DIR
    raw_dir.mkdir(parents=True, exist_ok=True)
    target_raw = raw_dir / raw_file_path.name

    # 若文件不在 raw 目录，复制过去
    if raw_file_path.resolve() != target_raw.resolve():
        shutil.copy2(raw_file_path, target_raw)
        raw_file_path = target_raw

    def _step1_snapshot():
        from src.processing.generate_snapshot import generate_monthly_snapshot
        generate_monthly_snapshot(raw_file_path, month)

    def _step2_metrics():
        from src.metrics.calculate_all import calculate_all_metrics
        return calculate_all_metrics(month)

    def _step3_report():
        from src.report.generate_report import generate_monthly_report
        return generate_monthly_report(
            month,
            include_llm_insights=include_llm,
            progress_callback=progress_callback,
        )

    def _step5_cleanup():
        from src.utils.file_management import clear_raw_directory
        return clear_raw_directory(month, raw_dir=raw_dir)

    def _notify(step_id: str, msg: str):
        if progress_callback:
            progress_callback(step_id, msg)

    try:
        # Step 1: Snapshot
        if not skip_snapshot:
            result["step"] = "snapshot"
            _run_in_project_context(_step1_snapshot)
            _notify("snapshot", "完成")
        else:
            result["step"] = "snapshot (skipped)"

        # Step 2: Metrics
        if not skip_metrics:
            result["step"] = "metrics"
            _run_in_project_context(_step2_metrics)
            _notify("metrics", "完成")
        else:
            result["step"] = "metrics (skipped)"

        # Step 3: Report
        if not skip_report:
            result["step"] = "report"
            _run_in_project_context(_step3_report)
        else:
            result["step"] = "report (skipped)"

        # Step 4: 飞书推送已分离至报告列表手动触发
        base_url = get_report_base_url()
        report_url = f"{base_url.rstrip('/')}/reports/{month}" if base_url else None

        # Step 5: Cleanup
        result["step"] = "cleanup"
        _run_in_project_context(_step5_cleanup)
        _notify("cleanup", "完成")

        result["success"] = True
        result["message"] = result.get("message") or "分析完成"
        result["output_dir"] = str(OUTPUT_DIR / month.replace("-", "_"))
        result["report_url"] = report_url

        return result

    except Exception as e:
        result["success"] = False
        result["message"] = str(e)
        result["error_detail"] = repr(e)
        if isinstance(e, PipelineError):
            result["step"] = e.step
        raise
