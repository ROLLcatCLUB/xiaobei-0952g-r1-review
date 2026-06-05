#!/usr/bin/env python3
import argparse
import json
import sys
import zipfile
from pathlib import Path

REQUIRED = [
    'docs/experiments/provider_backed_runtime_control_dry_run_0952G_R1/README.md',
    'docs/experiments/provider_backed_runtime_control_dry_run_0952G_R1/provider_candidate_patch_0952G_R1.json',
    'docs/audit/provider_backed_runtime_control_dry_run_0952G_R1_result.json',
    'docs/audit/provider_backed_runtime_control_dry_run_0952G_R1_report.md',
    'docs/audit/provider_backed_runtime_control_dry_run_0952G_R1_checklist.json',
    'docs/audit/screenshots/0952G_R1_provider_candidate_patch_smoke.png',
    'docs/audit/screenshots/0952G_R1_provider_candidate_patch_dom_evidence.json',
    'scripts/run_provider_backed_runtime_control_dry_run_0952G_R1.py',
    'scripts/validate_provider_backed_runtime_control_dry_run_0952G_R1.py',
    'frontend/workbench/fixtures/provider_candidate_patch_0952G_R1.js',
    'frontend/workbench/index.html',
    'frontend/workbench/agent_output_to_existing_workbench_adapter_0952F_R1.js',
    'docs/audit_packages/provider_backed_runtime_control_dry_run_0952G_R1_manifest.json',
]
ZIP_REL = 'docs/audit_packages/provider_backed_runtime_control_dry_run_0952G_R1.zip'
EXPECTED_ACTIONS = {
    'provider_dry_run_candidate_created',
    'provider_candidate_apply_confirmed',
    'provider_candidate_rejected',
    'provider_candidate_followup_requested',
}
FORBIDDEN_ZIP_PREFIXES = ('backend/', 'provider/', 'memory/', 'endpoint/', 'server/')

def fail(msg):
    print(f'FAIL: {msg}')
    sys.exit(1)

def require(cond, msg):
    if not cond:
        fail(msg)

def load_json(path):
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except Exception as exc:
        fail(f'cannot parse json {path}: {exc}')

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', default='.')
    args = parser.parse_args()
    root = Path(args.root).resolve()
    for rel in REQUIRED:
        require((root / rel).exists(), f'missing required file: {rel}')
    result = load_json(root / 'docs/audit/provider_backed_runtime_control_dry_run_0952G_R1_result.json')
    patch = load_json(root / 'docs/experiments/provider_backed_runtime_control_dry_run_0952G_R1/provider_candidate_patch_0952G_R1.json')
    checklist = load_json(root / 'docs/audit/provider_backed_runtime_control_dry_run_0952G_R1_checklist.json')
    evidence = load_json(root / 'docs/audit/screenshots/0952G_R1_provider_candidate_patch_dom_evidence.json')['after']

    require(result.get('stage_id') == '0952G_R1_PROVIDER_BACKED_RUNTIME_CONTROL_DRY_RUN_SPIKE', 'stage_id mismatch')
    require(result.get('stage_type') == 'provider_dry_run_spike_only', 'stage_type mismatch')
    require(result.get('previous_status') == 'PROVIDER_BACKED_RUNTIME_CONTROL_GATE_READY', 'previous_status mismatch')
    require(result.get('provider_dry_run_attempted') is True, 'provider_dry_run_attempted must be true')
    require(result.get('provider_called') is True, 'provider_called must be true')
    require(result.get('provider_call_count') == 1, 'provider_call_count must be 1')
    require(result.get('provider_intent') == 'provider_refine_single_card_with_teacher_instruction', 'provider_intent mismatch')
    require(result.get('target_card_id') == 'qinglv_color_rule', 'target_card_id mismatch')
    require(result.get('candidate_patch_created') is True, 'candidate_patch_created must be true')
    require(result.get('candidate_patch_visible') is True, 'candidate_patch_visible must be true')
    require(result.get('teacher_confirmation_required') is True, 'teacher_confirmation_required must be true')
    require(result.get('mutates_card_immediately') is False, 'mutates_card_immediately must be false')
    require(result.get('original_card_preserved_before_confirmation') is True, 'original card not preserved before confirmation')
    require(result.get('candidate_apply_confirmation_supported') is True, 'candidate apply confirmation unsupported')
    require(result.get('candidate_reject_supported') is True, 'candidate reject unsupported')
    require(result.get('locked_card_protection_verified') is True, 'locked protection missing')
    require(result.get('accepted_card_protection_verified') is True, 'accepted protection missing')
    require(result.get('rejected_card_protection_verified') is True, 'rejected protection missing')
    require(result.get('target_card_updated_after_teacher_confirmation') is True, 'target card not updated after confirmation')
    require(result.get('only_target_card_updated') is True, 'non-target card update detected')
    require(result.get('browser_provider_request_observed') is False, 'browser provider request observed')
    for key in ['backend_modified','endpoint_created','memory_read','memory_write','feishu_writeback','formal_scoring','formal_export','server_deploy','seal_performed','seal_allowed','provider_raw_prompt_packaged','provider_raw_response_packaged','tokens_exposed','secrets_exposed','env_file_packaged','mock_used','hardcoded_response_used']:
        require(result.get(key) is False, f'{key} must be false')
    require(EXPECTED_ACTIONS.issubset(set(result.get('action_event_log_contains', []))), 'required provider action event missing')

    require(patch.get('provider_called') is True, 'patch provider_called must be true')
    require(patch.get('provider_call_count') == 1, 'patch provider_call_count must be 1')
    require(patch.get('target_card_id') == 'qinglv_color_rule', 'patch target mismatch')
    require(patch.get('teacher_confirmation_required') is True, 'patch confirmation flag missing')
    require(patch.get('mutates_card_immediately') is False, 'patch mutates immediately')
    require(len((patch.get('proposed_teacher_visible_text') or '').strip()) >= 80, 'candidate patch text too short')
    for key in ['provider_raw_prompt_included','provider_raw_response_included','tokens_exposed','secrets_exposed','memory_write','memory_read','feishu_writeback','formal_scoring','formal_export','server_deploy','seal_allowed']:
        require(patch.get(key) is False, f'patch {key} must be false')

    require(evidence.get('candidate_patch_visible') is True, 'evidence candidate patch not visible')
    require(evidence.get('candidate_patch_target_card') == 'qinglv_color_rule', 'evidence target card mismatch')
    require(evidence.get('patch_provider_called') is True, 'evidence patch provider_called mismatch')
    require(evidence.get('patch_provider_call_count') == 1, 'evidence patch provider_call_count mismatch')
    require(evidence.get('patch_raw_prompt_included') is False, 'evidence raw prompt included')
    require(evidence.get('patch_raw_response_included') is False, 'evidence raw response included')
    require(evidence.get('patch_tokens_exposed') is False, 'evidence token exposed')
    require(evidence.get('patch_secrets_exposed') is False, 'evidence secret exposed')
    require(checklist.get('final_status') == result.get('final_status'), 'checklist final status mismatch')
    require(result.get('final_status') == 'PROVIDER_DRY_RUN_CANDIDATE_PATCH_READY', 'final_status mismatch')
    require(result.get('recommended_next_stage') == '0952G_R2_PROVIDER_CANDIDATE_PATCH_BROWSER_SMOKE', 'recommended_next_stage mismatch')

    manifest = load_json(root / 'docs/audit_packages/provider_backed_runtime_control_dry_run_0952G_R1_manifest.json')
    entries = manifest.get('entries', [])
    require(entries == REQUIRED, 'manifest entries mismatch')
    zip_path = root / ZIP_REL
    require(zip_path.exists(), 'zip missing')
    with zipfile.ZipFile(zip_path, 'r') as zf:
        zip_entries = zf.namelist()
    for name in zip_entries:
        require('\\' not in name, f'zip backslash entry: {name}')
        require(not name.startswith('/') and not (len(name) > 1 and name[1] == ':'), f'zip absolute entry: {name}')
        require('..' not in Path(name).parts, f'zip traversal entry: {name}')
        low = name.lower()
        require(not low.startswith(FORBIDDEN_ZIP_PREFIXES), f'zip forbidden runtime entry: {name}')
        require('.env' not in low and 'token' not in low and 'secret' not in low, f'zip sensitive entry: {name}')
    require(zip_entries == entries, 'zip entries do not match manifest')
    require(len(zip_entries) == 13, 'ZIP_ENTRY_COUNT must be 13')
    print('ALL_0952G_R1_PROVIDER_BACKED_RUNTIME_CONTROL_DRY_RUN_SPIKE_CHECKS_OK')
    print('FINAL_STATUS=PROVIDER_DRY_RUN_CANDIDATE_PATCH_READY')
    print('RECOMMENDED_NEXT_STAGE=0952G_R2_PROVIDER_CANDIDATE_PATCH_BROWSER_SMOKE')

if __name__ == '__main__':
    main()
