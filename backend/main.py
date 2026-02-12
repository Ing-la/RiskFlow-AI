"""
RiskFlow AI 后端 API

提供分析触发、健康检查、管理员配置、飞书推送等接口。
"""

import asyncio
import json
import os
import queue
import tempfile
import threading
from pathlib import Path
from typing import Optional
from urllib.parse import quote

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query, Header, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from backend.config import ensure_dirs, OUTPUT_DIR, DATA_DEMO_DIR, get_env, get_report_base_url, PROJECT_ROOT
from backend.config_store import (
    load_and_apply,
    get_config,
    save_config,
    get_applied_bots_for_push,
    get_bot_by_id,
    get_indicator_blocks_by_view_name,
)
from backend.pipeline import run_analysis_pipeline, PipelineError
from src.delivery.push_report import push_report


app = FastAPI(
    title="RiskFlow AI Backend",
    description="运营数据自动化分析 API",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    ensure_dirs()
    load_and_apply()


def _verify_admin_token(x_admin_token: Optional[str] = Header(None)) -> None:
    """验证管理员 token，失败则抛出 401"""
    secret = get_env("ADMIN_SECRET", default="")
    if not secret:
        raise HTTPException(
            status_code=503,
            detail="未配置管理员，请在 .env 中设置 ADMIN_SECRET",
        )
    if not x_admin_token or x_admin_token.strip() != secret:
        raise HTTPException(status_code=401, detail="管理员认证失败")


@app.get("/api/health")
def health():
    """健康检查"""
    return {"status": "ok", "service": "RiskFlow AI Backend"}


def _run_pipeline_with_progress(tmp_path: Path, month: str, include_llm: bool, progress_queue: queue.Queue):
    """在线程中运行 pipeline，通过 progress_queue 推送进度"""
    try:
        def on_progress(step_id: str, msg: str):
            progress_queue.put({"type": "progress", "step": step_id, "message": msg})

        result = run_analysis_pipeline(
            raw_file_path=tmp_path,
            month=month.strip(),
            include_llm=include_llm,
            progress_callback=on_progress,
        )
        progress_queue.put({"type": "result", "data": result})
    except PipelineError as e:
        progress_queue.put({"type": "error", "detail": f"{e.step}: {e.message}"})
    except Exception as e:
        progress_queue.put({"type": "error", "detail": str(e)})
    finally:
        progress_queue.put({"type": "done"})


async def _stream_analyze_generator(tmp_path: Path, month: str, include_llm: bool):
    """生成 SSE 流事件"""
    try:
        progress_queue = queue.Queue()
        thread = threading.Thread(
            target=_run_pipeline_with_progress,
            args=(tmp_path, month, include_llm, progress_queue),
        )
        thread.start()
        while True:
            try:
                item = await asyncio.get_event_loop().run_in_executor(
                    None, lambda: progress_queue.get(timeout=0.2)
                )
            except queue.Empty:
                await asyncio.sleep(0.05)
                continue
            if item["type"] == "done":
                break
            if item["type"] == "error":
                yield f"data: {json.dumps(item, ensure_ascii=False)}\n\n"
                break
            yield f"data: {json.dumps(item, ensure_ascii=False)}\n\n"
            if item["type"] == "result":
                break
        thread.join(timeout=1)
    finally:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)


@app.post("/api/analyze")
async def analyze(
    file: UploadFile = File(...),
    month: str = Form(...),
    include_llm: bool = Form(True),
    stream: str = Form("false"),
):
    """
    执行月度运营分析。分析完成后需在报告列表手动推送飞书。

    - **file**: Excel 运营数据文件
    - **month**: 目标月份，格式 YYYY-MM
    - **include_llm**: 是否包含 LLM 分析解读
    - **stream**: 若为 true，返回 SSE 流式进度
    """
    if not file.filename or not file.filename.lower().endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="请上传 Excel 文件 (.xlsx 或 .xls)")

    # 保存上传文件到临时位置
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = Path(tmp.name)

    if stream and str(stream).lower() in ("true", "1"):
        return StreamingResponse(
            _stream_analyze_generator(tmp_path, month, include_llm),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    try:
        result = run_analysis_pipeline(
            raw_file_path=tmp_path,
            month=month.strip(),
            include_llm=include_llm,
        )
        return result
    except PipelineError as e:
        raise HTTPException(status_code=400, detail=f"{e.step}: {e.message}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)


@app.get("/api/reports")
def list_reports():
    """
    获取已有报告月份列表（供前端报告列表使用）。
    返回格式：{"months": ["2025-02", "2025-01"]}，按月份倒序。
    """
    if not OUTPUT_DIR.exists():
        return {"months": []}

    months = []
    for p in OUTPUT_DIR.iterdir():
        if p.is_dir() and not p.name.startswith("."):
            # 目录名格式：2025_12
            month_str = p.name.replace("_", "-")
            metrics_file = p / f"metrics_result_{p.name}.json"
            if metrics_file.exists():
                months.append(month_str)

    months.sort(reverse=True)
    return {"months": months}


@app.get("/api/reports/{month}")
def get_report_data(month: str):
    """
    获取指定月份的报告数据（供 Next.js 报告页使用）。

    返回 metrics JSON 及图表、表格路径信息。
    """
    month_safe = month.replace("-", "_")
    output_path = OUTPUT_DIR / month_safe

    if not output_path.exists():
        raise HTTPException(status_code=404, detail=f"未找到 {month} 的报告")

    metrics_file = output_path / f"metrics_result_{month_safe}.json"
    if not metrics_file.exists():
        raise HTTPException(status_code=404, detail=f"报告数据文件不存在")

    with open(metrics_file, "r", encoding="utf-8") as f:
        metrics = json.load(f)

    figures_dir = output_path / "figures"
    tables_dir = output_path / "tables"

    figures = {}
    if figures_dir.exists():
        for p in figures_dir.glob("*.png"):
            figures[p.stem] = str(p.relative_to(output_path))

    tables = {}
    if tables_dir.exists():
        for p in tables_dir.glob("*.csv"):
            tables[p.stem] = str(p.relative_to(output_path))

    llm_insights = None
    llm_file = output_path / "llm_insights" / f"insights_{month_safe}.md"
    if llm_file.exists():
        with open(llm_file, "r", encoding="utf-8") as f:
            llm_insights = f.read()

    return {
        "month": month,
        "metrics": metrics,
        "figures": figures,
        "tables": tables,
        "llm_insights": llm_insights,
        "output_dir": str(output_path),
    }


@app.get("/api/reports/{month}/file")
def get_report_file(month: str, path: str = Query(..., description="相对路径，如 figures/xxx.png")):
    """
    获取报告目录下的文件（图表、表格等）。
    path: 相对路径，如 figures/conversion_funnel_2025_02.png
    """
    from fastapi.responses import FileResponse

    if not path:
        raise HTTPException(status_code=400, detail="请提供 path 参数")

    month_safe = month.replace("-", "_")
    output_path = OUTPUT_DIR / month_safe
    if not output_path.exists():
        raise HTTPException(status_code=404, detail="报告不存在")

    # 防止路径遍历
    safe_path = Path(path)
    if ".." in safe_path.parts or safe_path.is_absolute():
        raise HTTPException(status_code=400, detail="非法路径")
    full_path = (output_path / path).resolve()
    if not str(full_path).startswith(str(output_path.resolve())):
        raise HTTPException(status_code=400, detail="非法路径")

    if not full_path.exists() or not full_path.is_file():
        raise HTTPException(status_code=404, detail="文件不存在")

    if full_path.suffix.lower() in (".png", ".jpg", ".jpeg", ".gif", ".webp"):
        return FileResponse(full_path, media_type="image/png")
    if full_path.suffix.lower() == ".csv":
        return FileResponse(full_path, media_type="text/csv")
    return FileResponse(full_path)


@app.get("/api/feishu-bots")
def api_get_feishu_bots():
    """
    获取已应用的飞书机器人列表（供报告列表推送按钮使用）。
    仅返回 id 和 name，无需认证。
    """
    bots = get_applied_bots_for_push()
    return {"bots": [{"id": b["id"], "name": b["name"]} for b in bots]}


@app.get("/api/report-view-config")
def api_report_view_config(view: str = Query(..., description="视图名称（机器人名称）")):
    """
    根据 view 名称获取该机器人的 indicator_blocks，用于定制报告页渲染。
    无需认证。
    """
    blocks = get_indicator_blocks_by_view_name(view)
    if blocks is None:
        raise HTTPException(status_code=404, detail="未找到该视图配置")
    return {"indicator_blocks": blocks}


@app.post("/api/push/{month}")
def api_push_report(month: str, body: dict = Body(...)):
    """
    将指定月份的报告推送到飞书。
    body: { "bot_ids": ["id1", "id2"] } 或 { "bot_ids": "all" }
    """
    bot_ids = body.get("bot_ids")
    if bot_ids == "all":
        target_bots = get_applied_bots_for_push()
    elif isinstance(bot_ids, list) and bot_ids:
        target_bots = []
        for bid in bot_ids:
            b = get_bot_by_id(bid)
            if b and b.get("applied"):
                target_bots.append(b)
    else:
        raise HTTPException(status_code=400, detail="请提供 bot_ids 数组或 'all'")

    if not target_bots:
        raise HTTPException(status_code=400, detail="没有可用的飞书机器人")

    month_safe = month.replace("-", "_")
    output_path = OUTPUT_DIR / month_safe
    if not output_path.exists():
        raise HTTPException(status_code=404, detail=f"未找到 {month} 的报告")

    metrics_file = output_path / f"metrics_result_{month_safe}.json"
    if not metrics_file.exists():
        raise HTTPException(status_code=404, detail="报告数据文件不存在")

    llm_insights = None
    llm_file = output_path / "llm_insights" / f"insights_{month_safe}.md"
    if llm_file.exists():
        with open(llm_file, "r", encoding="utf-8") as f:
            llm_insights = f.read()

    tables_dir = output_path / "tables"
    table_paths = {}
    for name, filename in [
        ("new_opened_list", f"new_opened_list_{month_safe}.csv"),
        ("new_called_list", f"new_called_list_{month_safe}.csv"),
        ("long_test_records", f"long_test_records_{month_safe}.csv"),
        ("intent_not_opened", f"intent_not_opened_{month_safe}.csv"),
        ("completed_no_intent", f"completed_no_intent_{month_safe}.csv"),
        ("opened_not_called", f"opened_not_called_{month_safe}.csv"),
    ]:
        p = tables_dir / filename
        if p.exists():
            table_paths[name] = p

    report_dir = output_path / "report"
    pdf_path = report_dir / f"report_{month_safe}.pdf"
    md_path = report_dir / f"report_{month_safe}.md"
    report_path = pdf_path if pdf_path.exists() else md_path

    base_url = get_report_base_url()

    original_cwd = os.getcwd()
    results = []
    try:
        os.chdir(PROJECT_ROOT)
        for bot in target_bots:
            blocks = bot.get("indicator_blocks") if isinstance(bot.get("indicator_blocks"), list) else None
            if base_url:
                if blocks and len(blocks) > 0:
                    view_slug = quote((bot.get("name") or "未命名").strip(), safe="")
                    bot_report_url = f"{base_url.rstrip('/')}/reports/{month}/{view_slug}"
                else:
                    bot_report_url = f"{base_url.rstrip('/')}/reports/{month}"
            else:
                bot_report_url = None
            ok = push_report(
                month=month,
                report_file_path=report_path if report_path.exists() else None,
                report_url=bot_report_url,
                webhook_url=bot["webhook_url"],
                webhook_secret=bot.get("webhook_secret"),
                base_url=base_url,
                llm_insights=llm_insights,
                upload_to_oss=False,
                table_paths=table_paths if table_paths else None,
                indicator_blocks=blocks,
            )
            results.append({"id": bot["id"], "name": bot["name"], "success": ok})
    finally:
        os.chdir(original_cwd)

    return {"results": results}


@app.get("/api/config")
def api_get_config(x_admin_token: Optional[str] = Header(None)):
    """
    获取运行时配置（脱敏）。
    需要在请求头中传递 X-Admin-Token（值为 ADMIN_SECRET）。
    """
    _verify_admin_token(x_admin_token)
    return get_config()


@app.put("/api/config")
def api_put_config(
    updates: dict = Body(...),
    x_admin_token: Optional[str] = Header(None),
):
    """
    更新运行时配置。
    需要在请求头中传递 X-Admin-Token（值为 ADMIN_SECRET）。
    """
    _verify_admin_token(x_admin_token)
    try:
        return save_config(updates)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/demo-files")
def list_demo_files():
    """列出 data-demo 目录下的测试文件"""
    if not DATA_DEMO_DIR.exists():
        return {"files": []}

    files = []
    for p in sorted(DATA_DEMO_DIR.iterdir()):
        if p.is_file() and p.suffix.lower() in (".xlsx", ".xls"):
            files.append({"name": p.name, "path": str(p)})
    return {"files": files}
