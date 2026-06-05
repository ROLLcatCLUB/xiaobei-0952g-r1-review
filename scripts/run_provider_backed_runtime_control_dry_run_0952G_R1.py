#!/usr/bin/env python3
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import run_agent_capability_spike_0952B as provider_base  # noqa: E402


STAGE_ID = "0952G_R1_PROVIDER_BACKED_RUNTIME_CONTROL_DRY_RUN_SPIKE"
STAGE_TYPE = "provider_dry_run_spike_only"
TARGET_CARD_ID = "qinglv_color_rule"
TARGET_CARD_TITLE = "青绿设色规律"
PROVIDER_INTENT = "provider_refine_single_card_with_teacher_instruction"
TEACHER_INSTRUCTION = "把青绿设色规律改得更适合三年级学生理解，突出石青、石绿、藤黄、赭石的分布节奏，并给出一句学生能记住的口诀。"

EXPERIMENT_DIR = ROOT / "docs" / "experiments" / "provider_backed_runtime_control_dry_run_0952G_R1"
PATCH_JSON = EXPERIMENT_DIR / "provider_candidate_patch_0952G_R1.json"
README = EXPERIMENT_DIR / "README.md"
FRONTEND_FIXTURE = ROOT / "frontend" / "workbench" / "fixtures" / "provider_candidate_patch_0952G_R1.js"
RESULT_JSON = ROOT / "docs" / "audit" / "provider_backed_runtime_control_dry_run_0952G_R1_result.json"


ORIGINAL_CARD_SUMMARY = "当前规则是远山淡、近山浓，以及赭石打底、石绿罩染、石青点染、藤黄提亮。"


def write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def sanitize_provider_text(text: str) -> str:
    cleaned = provider_base.redact_sensitive(text or "")
    cleaned = re.sub(r"(?is)```.*?```", lambda m: m.group(0)[:1200], cleaned)
    cleaned = re.sub(r"(?i)(raw[_ -]?prompt|api[_ -]?key|authorization|bearer|token|secret)\s*[:：].*", "<REDACTED>", cleaned)
    cleaned = cleaned.strip()
    if len(cleaned) > 1200:
        cleaned = cleaned[:1200].rstrip() + "\n[TRUNCATED_SANITIZED_PROVIDER_TEXT]"
    return cleaned


def build_prompt() -> tuple[str, str]:
    system_prompt = (
        "你是小备 Agent 的 provider dry-run。"
        "只为一张备课卡生成候选修改，不要输出系统实现、raw prompt、token、secret、memory、Feishu、导出或部署信息。"
        "候选内容必须面向三年级美术老师，可直接放入卡片，但仍需要教师确认。"
    )
    user_prompt = f"""
请只改写一张卡片的教师可见内容。

卡片标题：{TARGET_CARD_TITLE}
原卡内容：{ORIGINAL_CARD_SUMMARY}
教师指令：{TEACHER_INSTRUCTION}

输出要求：
1. 先给 1 句候选摘要。
2. 再给 120-220 字的候选修改文本。
3. 必须包含石青、石绿、藤黄、赭石。
4. 必须给出一句三年级学生能记住的口诀。
5. 不要输出任何密钥、raw prompt、token、后端、memory、Feishu、导出或部署内容。
""".strip()
    return system_prompt, user_prompt


def call_provider_candidate(config: dict, system_prompt: str, user_prompt: str) -> tuple[str, int, int]:
    max_tokens = int(os.environ.get("XIAOBEI_AGENT_SPIKE_MAX_TOKENS") or "3000")
    timeout_seconds = int(os.environ.get("XIAOBEI_AGENT_SPIKE_TIMEOUT_SECONDS") or "240")
    body = {
        "model": config["model"],
        "temperature": 0.25,
        "max_tokens": max_tokens,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    request = urllib.request.Request(
        f"{config['base_url']}{provider_base.resolve_endpoint(config['base_url'])}",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {config['api_key']}",
        },
        method="POST",
    )
    started = time.perf_counter()
    try:
        with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
            response_body = response.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:800]
        raise RuntimeError(f"provider_http_{exc.code}: {provider_base.redact_sensitive(detail)}") from exc
    except Exception as exc:
        message = str(exc)
        if "timed out" in message.lower() or isinstance(exc, TimeoutError):
            raise TimeoutError("provider_timeout: The read operation timed out") from exc
        raise RuntimeError(f"provider_request_failed: {provider_base.redact_sensitive(message)}") from exc

    latency_ms = round((time.perf_counter() - started) * 1000)
    parsed = json.loads(response_body)
    base_resp = parsed.get("base_resp")
    if isinstance(base_resp, dict) and str(base_resp.get("status_code", "0")) not in {"", "0", "None"}:
        raise RuntimeError(f"provider_business_error: {provider_base.redact_sensitive(str(base_resp))}")
    choice = (parsed.get("choices") or [{}])[0] or {}
    message = choice.get("message") or {}
    content = (message.get("content") or "").strip()
    if not content:
        content = (message.get("reasoning_content") or "").strip()
    if not content:
        raise RuntimeError("provider_empty_response")
    return content, latency_ms, 1


def build_patch(provider_text: str, provider_called: bool, config: dict, latency_ms=None, attempts_used=0, failure_reason="") -> dict:
    candidate_text = sanitize_provider_text(provider_text)
    if not candidate_text:
        candidate_text = "provider dry-run 未生成可用候选内容。"
    first_line = next((line.strip("#：: ") for line in candidate_text.splitlines() if line.strip()), "")
    candidate_summary = first_line[:120] or "小备给出了一版青绿设色规律候选修改。"
    return {
        "stage_id": STAGE_ID,
        "stage_type": STAGE_TYPE,
        "provider_intent": PROVIDER_INTENT,
        "target_card_id": TARGET_CARD_ID,
        "target_card_title": TARGET_CARD_TITLE,
        "candidate_patch_id": "provider-candidate-patch-0952G-R1-qinglv-color-rule",
        "candidate_summary": candidate_summary,
        "original_teacher_visible_text": ORIGINAL_CARD_SUMMARY,
        "proposed_teacher_visible_text": candidate_text,
        "changed_fields": [
            "teacher_visible_summary",
            "色彩规律",
            "学生可理解口诀"
        ],
        "teacher_instruction_summary": "面向三年级学生精修青绿设色规律，突出石青、石绿、藤黄、赭石分布节奏和记忆口诀。",
        "teacher_confirmation_required": True,
        "mutates_card_immediately": False,
        "provider_called": provider_called,
        "provider_call_count": 1 if provider_called else 0,
        "provider_family": config.get("provider_family") or "",
        "model_name": config.get("model") or "",
        "latency_ms": latency_ms,
        "attempts_used": attempts_used,
        "failure_reason": provider_base.redact_sensitive(failure_reason),
        "provider_raw_prompt_included": False,
        "provider_raw_response_included": False,
        "tokens_exposed": False,
        "secrets_exposed": False,
        "memory_write": False,
        "memory_read": False,
        "feishu_writeback": False,
        "formal_scoring": False,
        "formal_export": False,
        "server_deploy": False,
        "seal_allowed": False,
        "locked_card_protection": "请先解锁再采纳候选",
        "accepted_card_protection": "是否用候选替换已采纳内容",
        "rejected_card_protection": "请先恢复或采纳新候选"
    }


def write_frontend_fixture(patch: dict) -> None:
    payload = json.dumps(patch, ensure_ascii=False, indent=2)
    text = f"""(function (root) {{
  "use strict";

  root.XIAOBEI_PROVIDER_CANDIDATE_PATCH_0952G_R1 = {payload};
}})(window);
"""
    write_text(FRONTEND_FIXTURE, text)


def write_readme(result: dict) -> None:
    write_text(README, f"""# 0952G_R1 Provider Backed Runtime Control Dry Run

This experiment performs one minimal provider dry-run for a single workbench card.

- target_card_id={TARGET_CARD_ID}
- provider_intent={PROVIDER_INTENT}
- provider_called={str(result['provider_called']).lower()}
- provider_call_count={result['provider_call_count']}
- final_status={result['final_status']}

The package stores only a sanitized candidate patch. It does not store raw prompt, raw provider response, token, secret, .env, memory, Feishu, export, deploy, or seal data.
""")


def main() -> None:
    os.environ.setdefault("XIAOBEI_AGENT_SPIKE_MAX_TOKENS", "3000")
    os.environ.setdefault("XIAOBEI_AGENT_SPIKE_TIMEOUT_SECONDS", "240")
    os.environ.setdefault("XIAOBEI_AGENT_SPIKE_RETRIES", "0")
    provider_base.load_dotenv_without_override()
    config = provider_base.resolve_provider_config()
    provider_text = ""
    latency_ms = None
    attempts_used = 0
    failure_reason = ""
    provider_called = False

    if not config.get("provider_configured"):
        final_status = "HOLD_PROVIDER_DRY_RUN_CONFIG_MISSING"
        failure_reason = "provider_config_missing"
    else:
        system_prompt, user_prompt = build_prompt()
        try:
            provider_text, latency_ms, attempts_used = call_provider_candidate(config, system_prompt, user_prompt)
            provider_called = True
            final_status = "PROVIDER_DRY_RUN_CANDIDATE_PATCH_READY"
        except Exception as exc:
            final_status = "HOLD_PROVIDER_DRY_RUN_CANDIDATE_PATCH_FAILED"
            failure_reason = str(exc)

    patch = build_patch(provider_text, provider_called, config, latency_ms, attempts_used, failure_reason)
    write_json(PATCH_JSON, patch)
    write_frontend_fixture(patch)

    result = {
        "stage_id": STAGE_ID,
        "stage_type": STAGE_TYPE,
        "previous_stage": "0952G_PROVIDER_BACKED_RUNTIME_CONTROL_GATE",
        "previous_status": "PROVIDER_BACKED_RUNTIME_CONTROL_GATE_READY",
        "provider_dry_run_attempted": True,
        "provider_called": provider_called,
        "provider_call_count": 1 if provider_called else 0,
        "provider_intent": PROVIDER_INTENT,
        "target_card_id": TARGET_CARD_ID,
        "candidate_patch_created": provider_called,
        "candidate_patch_visible": False,
        "teacher_confirmation_required": True,
        "mutates_card_immediately": False,
        "original_card_preserved_before_confirmation": True,
        "candidate_apply_confirmation_supported": False,
        "candidate_reject_supported": False,
        "locked_card_protection_verified": False,
        "accepted_card_protection_verified": False,
        "rejected_card_protection_verified": False,
        "browser_provider_request_observed": False,
        "backend_modified": False,
        "endpoint_created": False,
        "memory_read": False,
        "memory_write": False,
        "feishu_writeback": False,
        "formal_scoring": False,
        "formal_export": False,
        "server_deploy": False,
        "seal_performed": False,
        "seal_allowed": False,
        "provider_raw_prompt_packaged": False,
        "provider_raw_response_packaged": False,
        "tokens_exposed": False,
        "secrets_exposed": False,
        "env_file_packaged": False,
        "mock_used": False,
        "hardcoded_response_used": False,
        "provider_family": config.get("provider_family") or "",
        "model_name": config.get("model") or "",
        "latency_ms": latency_ms,
        "attempts_used": attempts_used,
        "failure_reason": provider_base.redact_sensitive(failure_reason),
        "candidate_patch_file": PATCH_JSON.relative_to(ROOT).as_posix(),
        "frontend_fixture_file": FRONTEND_FIXTURE.relative_to(ROOT).as_posix(),
        "final_status": final_status,
        "recommended_next_stage": "0952G_R2_PROVIDER_CANDIDATE_PATCH_BROWSER_SMOKE" if final_status == "PROVIDER_DRY_RUN_CANDIDATE_PATCH_READY" else "0952G_R1_R1_PROVIDER_DRY_RUN_FIX"
    }
    write_json(RESULT_JSON, result)
    write_readme(result)
    print(f"PROVIDER_CALLED={str(provider_called).lower()}")
    print(f"PROVIDER_CALL_COUNT={result['provider_call_count']}")
    print(f"FINAL_STATUS={final_status}")


if __name__ == "__main__":
    main()
