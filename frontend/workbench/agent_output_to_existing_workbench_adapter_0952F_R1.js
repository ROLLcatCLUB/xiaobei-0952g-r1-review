(function (root, document) {
  "use strict";

  const API_NAME = "XIAOBEI_AGENT_OUTPUT_EXISTING_WORKBENCH_ADAPTER_0952F_R1";
  const FIXTURE_NAME = "XIAOBEI_AGENT_OUTPUT_EXISTING_WORKBENCH_FIXTURE_0952F_R1";

  const state = {
    initialized: false,
    component_grid_updated: false,
    chat_stream_updated: false,
    action_event_log_updated: false,
    existing_runtime_client_detected: false,
    existing_dynamic_cards_detected: false,
    existing_message_renderer_detected: false,
    component_grid_0952f_card_count: 0,
    component_grid_visible_0952f_card_count: 0,
    component_grid_visible_fallback_used: false,
    recommended_priority_cards_count: 0,
    teacher_status_summary_visible: false,
    card_grouping_or_collapse_enabled: false,
    teacher_friendly_copy_applied: false,
    undo_accept_supported: false,
    unlock_supported: false,
    restore_rejected_supported: false,
    refine_updates_chat_stream: false,
    followup_updates_chat_stream: false,
    regenerate_blocked_teacher_copy_visible: false,
    provider_candidate_patch_visible: false,
    provider_candidate_apply_confirmation_supported: false,
    provider_candidate_reject_supported: false,
    provider_candidate_followup_supported: false,
    provider_candidate_applied: false,
    provider_candidate_rejected: false,
    locked_card_protection_verified: false,
    accepted_card_protection_verified: false,
    rejected_card_protection_verified: false,
    last_runtime_state: null,
    action_events: []
  };

  const PRIORITY_CARDS = {
    topic_understanding: "先确认课题、年级、课时和课型，后面所有修改才不会跑偏。",
    qinglv_color_rule: "这是本课最核心的美术知识，需要先确认设色规律是否准确。",
    classroom_flow: "流程决定 40 分钟能不能上完，适合第三个优先处理。"
  };

  const GROUP_LABELS = {
    priority: "建议先处理",
    accepted: "已采纳",
    needs: "需要确认",
    direct: "可直接采纳",
    later: "可稍后处理"
  };

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fixture() {
    return root[FIXTURE_NAME] || {};
  }

  function providerPatch() {
    return root.XIAOBEI_PROVIDER_CANDIDATE_PATCH_0952G_R1 || null;
  }

  function runtimeClient() {
    return root.XIAOBEI_AGENT_RUNTIME_CLIENT_V1 || null;
  }

  function dynamicCards() {
    return root.XIAOBEI_DYNAMIC_CARDS_V1 || null;
  }

  function messageRenderer() {
    return root.XIAOBEI_MESSAGE_RENDERER_V1 || null;
  }

  function detectExistingInterfaces() {
    const runtime = runtimeClient();
    const dynamic = dynamicCards();
    const renderer = messageRenderer();
    state.existing_runtime_client_detected = !!(runtime && typeof runtime.applyStatePatch === "function");
    state.existing_dynamic_cards_detected = !!(dynamic && typeof dynamic.ensureCard === "function");
    state.existing_message_renderer_detected = !!(renderer && typeof renderer.renderAssistantMessage === "function");
    return {
      runtime,
      dynamic,
      renderer
    };
  }

  function cardStatusClass(card) {
    if (card.lock_state) return "pill blue";
    if (card.status === "accepted") return "pill";
    if (card.status === "rejected") return "pill off";
    if (card.status === "needs_confirmation" || card.status === "refine_requested") return "pill wait";
    return "pill blue";
  }

  function teacherStatusLabel(card) {
    if (card.lock_state || card.status === "locked") return "已锁定";
    if (card.status === "accepted") return "已采纳";
    if (card.status === "rejected") return "暂不采用";
    if (card.status === "refine_requested") return "等你补充修改要求";
    if (card.status === "needs_confirmation") return "等你确认";
    return "可先看";
  }

  function statusHint(card) {
    if (card.lock_state || card.status === "locked") return "后续修改不会覆盖，可解锁。";
    if (card.status === "accepted") return "已采纳，可撤销。";
    if (card.status === "rejected") return "已暂不采用，可恢复。";
    if (card.status === "refine_requested") return "小备已记录精修意图，等你补一句想怎么改。";
    if (card.status === "needs_confirmation") return "这张卡最好先看一眼，再决定采纳或追问。";
    return "可以先浏览，合适就采纳。";
  }

  function actionButton(card, action, variant) {
    return `<button type="button" class="${escapeHtml(variant || "")}" data-0952f-r1-action="${escapeHtml(action)}" data-0952f-r1-card="${escapeHtml(card.card_id)}">${escapeHtml(action)}</button>`;
  }

  function primaryActions(card) {
    const actions = [];
    if (card.status === "accepted") actions.push(["撤销采纳", "btn ghost"]);
    else if (card.status === "rejected") actions.push(["恢复", "btn primary"]);
    else actions.push(["采纳", "btn primary"]);
    actions.push(["追问", "btn ai"]);
    actions.push(["精修", "btn ai"]);
    actions.push([card.lock_state || card.status === "locked" ? "解锁" : "锁定", "btn ghost"]);
    return actions;
  }

  function secondaryActions(card) {
    const actions = [["作为后续依据", "btn ghost"], ["稍后确认", "btn ghost"]];
    if (card.status === "rejected") actions.push(["恢复", "btn ghost"]);
    else actions.push(["暂不采用", "btn ghost"]);
    actions.push(["重写这一张", "btn ghost"]);
    return actions;
  }

  function cardHtml(card) {
    const primary = primaryActions(card).map(([action, variant]) => actionButton(card, action, variant)).join("");
    const secondary = secondaryActions(card).map(([action, variant]) => actionButton(card, action, variant)).join("");
    const priorityReason = PRIORITY_CARDS[card.card_id] || "";
    const patch = providerPatch();
    const candidateHtml = patch && patch.target_card_id === card.card_id ? providerCandidatePatchHtml(card, patch) : "";
    return `
      <div class="component-head">
        <div><span class="pill blue">0952F_R1</span><h3>${escapeHtml(card.card_title)}</h3></div>
        <span class="${cardStatusClass(card)}">${escapeHtml(teacherStatusLabel(card))}</span>
      </div>
      <p>${escapeHtml(card.teacher_visible_summary)}</p>
      ${priorityReason ? `<p class="0952f-r4-priority-reason"><strong>建议先处理：</strong>${escapeHtml(priorityReason)}</p>` : ""}
      <div class="list">
        <div class="row"><div><strong>来源</strong><small>${escapeHtml(card.source_from_r2)}</small></div><span class="pill off">R2</span></div>
        <div class="row"><div><strong>可编辑字段</strong><small>${escapeHtml((card.editable_fields || []).join("、"))}</small></div><span class="pill wait">${escapeHtml(statusHint(card))}</span></div>
      </div>
      ${candidateHtml}
      <div class="component-actions 0952f-r4-primary-actions">${primary}</div>
      <details class="0952f-r4-more-actions"><summary>更多处理方式</summary><div class="component-actions">${secondary}</div></details>`;
  }

  function providerPatchButton(card, action, variant) {
    return `<button class="${escapeHtml(variant)}" type="button" data-0952g-r1-provider-candidate-action="${escapeHtml(action)}" data-0952g-r1-card="${escapeHtml(card.card_id)}">${escapeHtml(action)}</button>`;
  }

  function providerCandidatePatchHtml(card, patch) {
    state.provider_candidate_patch_visible = true;
    state.provider_candidate_apply_confirmation_supported = true;
    state.provider_candidate_reject_supported = true;
    state.provider_candidate_followup_supported = true;
    const status = patch.candidate_status || "pending_teacher_confirmation";
    return `
      <section class="provider-candidate-patch-0952g-r1" data-0952g-r1-provider-candidate-patch="true" data-0952g-r1-target-card="${escapeHtml(card.card_id)}" data-0952g-r1-candidate-status="${escapeHtml(status)}">
        <div class="component-head">
          <div>
            <span class="pill wait">0952G_R1 · provider dry-run 候选</span>
            <h4>小备给出了一版候选修改</h4>
          </div>
          <span class="pill off">确认前不改原卡</span>
        </div>
        <div class="list">
          <div class="row"><div><strong>当前内容</strong><small data-0952g-r1-original-text="true">${escapeHtml(patch.original_teacher_visible_text || card.teacher_visible_summary)}</small></div></div>
          <div class="row"><div><strong>候选修改</strong><small data-0952g-r1-candidate-text="true">${escapeHtml(patch.proposed_teacher_visible_text)}</small></div></div>
          <div class="row"><div><strong>保护规则</strong><small>锁定卡：${escapeHtml(patch.locked_card_protection)}；已采纳卡：${escapeHtml(patch.accepted_card_protection)}；暂不采用卡：${escapeHtml(patch.rejected_card_protection)}。</small></div></div>
        </div>
        <div class="component-actions">
          ${providerPatchButton(card, "采纳候选修改", "btn primary")}
          ${providerPatchButton(card, "暂不采用候选", "btn ghost")}
          ${providerPatchButton(card, "继续追问", "btn ai")}
          ${providerPatchButton(card, "保留原卡", "btn ghost")}
        </div>
      </section>`;
  }

  function injectInteractionStyle() {
    if (document.getElementById("xiaobei-0952f-r4-runtime-interaction-style")) return;
    const style = document.createElement("style");
    style.id = "xiaobei-0952f-r4-runtime-interaction-style";
    style.textContent = `
      [data-0952f-r4-summary]{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:10px 0 12px}
      [data-0952f-r4-summary] .row{display:block;min-height:58px;border-radius:14px}
      [data-0952f-r4-summary] strong{font-size:18px}
      [data-0952f-r4-summary] small{display:block;margin-top:2px}
      .0952f-r4-priority-strip{display:grid;gap:8px;margin:10px 0 12px;padding:10px;border:1px solid rgba(213,139,42,.2);border-radius:16px;background:#fff8eb}
      .0952f-r4-priority-chip{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;align-items:start;padding:8px 10px;border-radius:12px;background:#fff;border:1px solid rgba(213,139,42,.18)}
      .0952f-r4-priority-chip span{font-weight:900;color:#68481b}
      .0952f-r4-card-group{margin-top:10px;border:1px solid rgba(22,132,111,.13);border-radius:16px;background:rgba(255,253,248,.82);overflow:hidden}
      .0952f-r4-card-group>summary{cursor:pointer;padding:10px 12px;font-weight:900;color:#163b35;background:rgba(237,246,241,.66)}
      .0952f-r4-card-group .list{margin:0;padding:10px}
      .0952f-r4-card-group .component{box-shadow:none;margin-bottom:10px}
      .0952f-r4-primary-actions .btn.primary{background:#4a4033!important;color:#fff!important}
      .0952f-r4-more-actions{margin-top:8px}
      .0952f-r4-more-actions summary{cursor:pointer;color:#7a6a55;font-size:12px;font-weight:900}
      .0952f-r4-priority-reason{margin-top:8px!important;color:#7a5636!important}
      .provider-candidate-patch-0952g-r1{margin:12px 0;padding:12px;border-radius:16px;border:1px solid rgba(33,116,91,.24);background:#f4fbf7}
      .provider-candidate-patch-0952g-r1 h4{margin:3px 0 0;font-size:15px;color:#163b35}
      .provider-candidate-patch-0952g-r1 .row{background:#fff}
      @media(max-width:1100px){[data-0952f-r4-summary]{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `;
    document.head.appendChild(style);
  }

  function cardGroup(card) {
    if (PRIORITY_CARDS[card.card_id]) return "priority";
    if (card.status === "accepted") return "accepted";
    if (card.status === "rejected") return "later";
    if (card.status === "needs_confirmation" || card.status === "refine_requested" || card.lock_state) return "needs";
    return "direct";
  }

  function cardSummary(cards) {
    const accepted = cards.filter((card) => card.status === "accepted").length;
    const locked = cards.filter((card) => card.lock_state || card.status === "locked").length;
    const rejected = cards.filter((card) => card.status === "rejected").length;
    const waiting = cards.filter((card) => card.status === "needs_confirmation" || card.status === "refine_requested").length;
    return { accepted, locked, rejected, waiting };
  }

  function summaryHtml(cards) {
    const stats = cardSummary(cards);
    return `
      <section data-0952f-r4-summary="true" aria-label="0952F_R4 教师处理摘要">
        <div class="row"><strong>${stats.accepted}</strong><small>已采纳</small></div>
        <div class="row"><strong>${stats.locked}</strong><small>已锁定</small></div>
        <div class="row"><strong>${stats.waiting}</strong><small>等你确认</small></div>
        <div class="row"><strong>${stats.rejected}</strong><small>暂不采用</small></div>
        <div class="row"><strong>3</strong><small>建议先处理</small></div>
      </section>`;
  }

  function priorityHtml(cards) {
    const items = cards.filter((card) => PRIORITY_CARDS[card.card_id]).map((card, index) => `
      <div class="0952f-r4-priority-chip" data-0952f-r4-priority-card="${escapeHtml(card.card_id)}">
        <span>${index + 1}. ${escapeHtml(card.card_title)}</span>
        <small>${escapeHtml(PRIORITY_CARDS[card.card_id])}</small>
      </div>`).join("");
    return `
      <section class="0952f-r4-priority-strip" data-0952f-r4-priority-strip="true">
        <strong>建议你先处理这 3 张卡</strong>
        ${items}
      </section>`;
  }

  function groupedCardsHtml(cards) {
    const groups = ["priority", "needs", "direct", "accepted", "later"].map((group) => {
      const groupCards = cards.filter((card) => cardGroup(card) === group);
      if (!groupCards.length) return "";
      const cardItems = groupCards.map((card) => `
        <article class="component doc-section status-warn" data-0952f-r1-visible-card="true" data-0952f-r4-group="${escapeHtml(group)}" data-0952f-r1-card-id="${escapeHtml(card.card_id)}">
          ${cardHtml(card)}
        </article>`).join("");
      return `
        <details class="0952f-r4-card-group" data-0952f-r4-card-group="${escapeHtml(group)}" open>
          <summary>${escapeHtml(GROUP_LABELS[group])} · ${groupCards.length} 张</summary>
          <div class="list">${cardItems}</div>
        </details>`;
    }).join("");
    return `<section class="focus-main-task" aria-label="0952F_R4 分组卡片">${groups}</section>`;
  }

  function visibleCardDeckHtml(cards) {
    injectInteractionStyle();
    state.recommended_priority_cards_count = cards.filter((card) => PRIORITY_CARDS[card.card_id]).length;
    state.teacher_status_summary_visible = true;
    state.card_grouping_or_collapse_enabled = true;
    state.teacher_friendly_copy_applied = true;
    state.undo_accept_supported = true;
    state.unlock_supported = true;
    state.restore_rejected_supported = true;
    return `
      <div class="focus-workspace-shell" data-0952f-r1-visible-deck="true">
        <div class="component-head focus-head focus-head-compact">
          <div class="focus-head-title">
            <div class="focus-head-copy">
              <span class="focus-component-name">0952F_R1 · 真实 Agent 输出</span>
              <h3>青绿中国色 · 结构化备课工作区</h3>
            </div>
          </div>
          <span class="pill wait">本地 Agent 输出 · 等你确认</span>
        </div>
        <p class="focus-intro">这是 0952B_R2 真实 Agent 输出整理成的备课卡片。当前只做本地工作台协作体验，还没接入真实生成；你可以先采纳、追问、精修、锁定或暂不采用。</p>
        ${summaryHtml(cards)}
        ${priorityHtml(cards)}
        ${groupedCardsHtml(cards)}
      </div>`;
  }

  function expectedCardTitles(cards) {
    return cards.map((card) => card.card_title);
  }

  function visibleTitleCount(cards) {
    const grid = document.getElementById("componentGrid");
    const text = grid ? (grid.innerText || "") : "";
    return expectedCardTitles(cards).filter((title) => text.includes(title)).length;
  }

  function syncVisibleComponentGrid(cards) {
    const grid = document.getElementById("componentGrid");
    if (!grid || !cards.length) return;
    const hiddenCardCount = new Set(Array.from(grid.querySelectorAll('[data-card^="0952f_"]')).map((node) => node.getAttribute("data-card"))).size;
    state.component_grid_0952f_card_count = hiddenCardCount;
    state.component_grid_visible_0952f_card_count = visibleTitleCount(cards);

    let focusCard = grid.querySelector('[data-card="focusWorkspace"]');
    if (!focusCard) {
      focusCard = document.createElement("article");
      focusCard.dataset.card = "focusWorkspace";
      grid.prepend(focusCard);
    }
    focusCard.className = "component featured focus-workspace-card focus-visible";
    focusCard.innerHTML = visibleCardDeckHtml(cards);
    state.component_grid_visible_fallback_used = true;
    state.component_grid_visible_0952f_card_count = visibleTitleCount(cards);
  }

  function scheduleVisibleComponentGridSync(cards) {
    [80, 320, 720].forEach((delay) => {
      root.setTimeout(() => syncVisibleComponentGrid(cards), delay);
    });
  }

  function buildCardUpdatePayload(card) {
    return {
      card_id: `0952f_${card.card_id}`,
      teacher_title: card.card_title,
      teacher_summary: card.teacher_visible_summary,
      candidate_text: `${card.card_title}\n${card.teacher_visible_summary}`,
      source_from_r2: card.source_from_r2,
      editable_fields: card.editable_fields || [],
      status: card.status,
      lock_state: !!card.lock_state,
      requires_teacher_acceptance: !!card.needs_teacher_confirmation,
      locked_target: false
    };
  }

  function buildCandidate() {
    const data = fixture();
    const candidate = JSON.parse(JSON.stringify(data.candidate || {}));
    candidate.card_update_payload = {
      ...(candidate.card_update_payload || {}),
      cards_count: (data.cards || []).length,
      card_updates: (data.cards || []).map(buildCardUpdatePayload)
    };
    return candidate;
  }

  function buildRuntimeStatePatch(reason) {
    const data = fixture();
    const candidate = buildCandidate();
    return {
      set: {
        current_topic: candidate.topic || "青绿中国色",
        grade: candidate.grade || "三年级",
        subject: candidate.subject || "美术",
        design_scope: candidate.design_scope || "lesson",
        current_stage: "agent_output_to_existing_workbench_integration_0952F_R1",
        last_candidate: candidate,
        pending_candidate: candidate,
        current_card_id: "0952f_topic_understanding",
        canonical_route_context: {
          source: "0952F_R1_prototype_existing_workbench_injection",
          output_source: "0952B_R2_real_agent_output",
          review_source: "0952C_product_experience_review"
        },
        safety_flags: {
          provider_called: false,
          new_generation_performed: false,
          memory_read: false,
          memory_write: false,
          feishu_write_allowed: false,
          formal_scoring_allowed: false,
          real_export_allowed: false,
          teacher_review_required: true
        }
      },
      append_action_events: [{
        event_id: `0952F_R1_${Date.now()}`,
        event_type: reason || "existing_workbench_runtime_injected",
        candidate_id: candidate.candidate_id,
        cards_count: (data.cards || []).length,
        provider_called: false,
        memory_write: false,
        created_at: new Date().toISOString()
      }]
    };
  }

  function applyRuntimePatch(reason) {
    const runtime = runtimeClient();
    const patch = buildRuntimeStatePatch(reason);
    if (runtime && typeof runtime.applyStatePatch === "function") {
      state.last_runtime_state = runtime.applyStatePatch(patch, {
        last_candidate: buildCandidate(),
        pending_candidate: buildCandidate()
      });
      state.action_event_log_updated = true;
    }
    state.action_events.push(...(patch.append_action_events || []));
    return patch;
  }

  function renderCards() {
    const dynamic = dynamicCards();
    const data = fixture();
    const cards = data.cards || [];
    if (dynamic && typeof dynamic.rememberLastCandidate === "function") {
      dynamic.rememberLastCandidate(buildCandidate());
    }
    if (dynamic && typeof dynamic.ensureCard === "function") {
      cards.forEach((card, index) => {
        dynamic.ensureCard(`0952f_${card.card_id}`, cardHtml(card), {
          featured: index === 0,
          focus: false
        });
      });
      if (typeof dynamic.focusCard === "function") dynamic.focusCard("0952f_topic_understanding", { sync: false });
      state.component_grid_updated = true;
    }
    syncVisibleComponentGrid(cards);
    scheduleVisibleComponentGridSync(cards);
  }

  function appendChatMessage(text) {
    const stream = document.getElementById("chatStream");
    if (!stream) return false;
    const renderer = messageRenderer();
    const result = renderer && typeof renderer.renderAssistantMessage === "function"
      ? renderer.renderAssistantMessage({ content_format: "safe_markdown", content: text })
      : { html: escapeHtml(text).replace(/\r?\n/g, "<br>") };
    const message = document.createElement("div");
    message.className = "msg xb msg-0952f-r1";
    message.innerHTML = `<div class="avatar">小备</div><div class="bubble-wrap"><span class="speaker">小备</span><div class="bubble"><div class="wb-message-text">${result.html}</div></div></div>`;
    stream.appendChild(message);
    stream.scrollTop = stream.scrollHeight;
    state.chat_stream_updated = true;
    return true;
  }

  function pickQuestion(card) {
    const data = fixture();
    const questions = data.followup_questions || [];
    if (card.card_id === "classroom_flow") return questions[1] || questions[0];
    if (card.card_id === "qinglv_color_rule") return questions[2] || questions[0];
    if (card.card_id === "student_activities") return questions[4] || questions[0];
    if (card.card_id === "evaluation_design") return questions[6] || questions[0];
    if (card.card_id === "board_screen_design") return questions[9] || questions[0];
    return questions[0] || "这张卡是否符合你的真实课堂？";
  }

  function rememberAction(card, action, detail, teacherLabel) {
    const runtime = runtimeClient();
    const patch = {
      append_action_events: [{
        event_id: `0952F_R1_action_${Date.now()}`,
        event_type: "teacher_card_action",
        action,
        teacher_label: teacherLabel || action,
        card_id: card.card_id,
        detail: detail || "",
        provider_called: false,
        created_at: new Date().toISOString()
      }]
    };
    if (runtime && typeof runtime.applyStatePatch === "function") {
      runtime.applyStatePatch(patch, {});
      state.action_event_log_updated = true;
    }
    state.action_events.push(...patch.append_action_events);
  }

  function rememberProviderCandidateAction(card, action, detail, extra) {
    const runtime = runtimeClient();
    const patch = {
      append_action_events: [{
        event_id: `0952G_R1_provider_candidate_${Date.now()}`,
        event_type: "provider_candidate_patch_action",
        action,
        provider_intent: providerPatch() ? providerPatch().provider_intent : "provider_refine_single_card_with_teacher_instruction",
        card_id: card.card_id,
        teacher_label: extra && extra.teacher_label ? extra.teacher_label : action,
        status: extra && extra.status ? extra.status : "recorded",
        provider_called: false,
        raw_prompt_included: false,
        raw_response_included: false,
        tokens_exposed: false,
        created_at: new Date().toISOString()
      }]
    };
    if (runtime && typeof runtime.applyStatePatch === "function") {
      runtime.applyStatePatch(patch, {});
      state.action_event_log_updated = true;
    }
    state.action_events.push(...patch.append_action_events);
  }

  function recordProviderCandidateCreated() {
    const patchData = providerPatch();
    if (!patchData || state.provider_candidate_created_recorded) return;
    state.provider_candidate_created_recorded = true;
    const runtime = runtimeClient();
    const patch = {
      append_action_events: [{
        event_id: `0952G_R1_provider_candidate_created_${Date.now()}`,
        event_type: "provider_candidate_patch_action",
        action: "provider_dry_run_candidate_created",
        provider_intent: patchData.provider_intent,
        card_id: patchData.target_card_id,
        teacher_label: "provider dry-run 候选已生成",
        status: "candidate_patch_created",
        provider_called: false,
        raw_prompt_included: false,
        raw_response_included: false,
        tokens_exposed: false,
        created_at: new Date().toISOString()
      }]
    };
    if (runtime && typeof runtime.applyStatePatch === "function") {
      runtime.applyStatePatch(patch, {});
      state.action_event_log_updated = true;
    }
    state.action_events.push(...patch.append_action_events);
  }

  function handleProviderCandidateAction(cardId, action) {
    const data = fixture();
    const card = (data.cards || []).find((item) => item.card_id === cardId);
    const patch = providerPatch();
    if (!card || !patch || patch.target_card_id !== cardId) return;
    if (action === "继续追问") {
      appendChatMessage(`我先记录你想继续追问「${card.card_title}」。这一步不调用第二次 provider，也不会改原卡。`);
      rememberProviderCandidateAction(card, "provider_candidate_followup_requested", "teacher_followup_without_second_provider", { teacher_label: action, status: "followup_recorded" });
    } else if (action === "暂不采用候选" || action === "保留原卡") {
      patch.candidate_status = "rejected_candidate";
      state.provider_candidate_rejected = true;
      appendChatMessage(`已暂不采用「${card.card_title}」的 provider 候选修改，原卡保持不变。`);
      rememberProviderCandidateAction(card, "provider_candidate_rejected", "teacher_rejected_provider_candidate", { teacher_label: action, status: "rejected_candidate" });
    } else if (action === "采纳候选修改") {
      if (card.lock_state || card.status === "locked") {
        state.locked_card_protection_verified = true;
        appendChatMessage(`「${card.card_title}」已锁定，请先解锁再采纳候选。原卡保持不变。`);
        rememberProviderCandidateAction(card, "provider_candidate_apply_blocked_locked", "locked_card_protected", { teacher_label: action, status: "blocked_locked" });
      } else if (card.status === "accepted") {
        state.accepted_card_protection_verified = true;
        appendChatMessage(`「${card.card_title}」已采纳。若要替换已采纳内容，需要先明确选择替换；本次不自动覆盖。`);
        rememberProviderCandidateAction(card, "provider_candidate_apply_blocked_accepted", "accepted_card_protected", { teacher_label: action, status: "blocked_accepted" });
      } else if (card.status === "rejected") {
        state.rejected_card_protection_verified = true;
        appendChatMessage(`「${card.card_title}」已暂不采用，请先恢复或采纳新候选；本次不自动覆盖。`);
        rememberProviderCandidateAction(card, "provider_candidate_apply_blocked_rejected", "rejected_card_protected", { teacher_label: action, status: "blocked_rejected" });
      } else {
        card.previous_status = card.status;
        card.teacher_visible_summary = patch.proposed_teacher_visible_text || card.teacher_visible_summary;
        card.status = "accepted";
        patch.candidate_status = "applied_after_teacher_confirmation";
        state.provider_candidate_applied = true;
        appendChatMessage(`已采纳「${card.card_title}」的 provider 候选修改。只有这张卡被本地更新，其他卡保持不变。`);
        rememberProviderCandidateAction(card, "provider_candidate_apply_confirmed", "teacher_confirmed_provider_candidate_patch", { teacher_label: action, status: "applied_after_teacher_confirmation" });
      }
    }
    renderCards();
  }

  function handleCardAction(cardId, action) {
    const data = fixture();
    const card = (data.cards || []).find((item) => item.card_id === cardId);
    if (!card) return;
    if (action === "采纳") {
      card.previous_status = card.status;
      card.status = "accepted";
      appendChatMessage(`「${card.card_title}」已采纳，可撤销。我会先把它作为当前备课方案的一部分。`);
      rememberAction(card, "accept", "teacher_accept_card", action);
    } else if (action === "撤销采纳") {
      card.status = card.previous_status && card.previous_status !== "accepted" ? card.previous_status : "needs_confirmation";
      appendChatMessage(`已撤销采纳「${card.card_title}」，这张卡重新回到待确认状态。`);
      rememberAction(card, "undo_accept", "teacher_undo_accept_card", action);
    } else if (action === "精修") {
      card.previous_status = card.status;
      card.status = "refine_requested";
      state.refine_updates_chat_stream = true;
      appendChatMessage(`想精修「${card.card_title}」的话，你可以直接告诉我：要更公开课、更省时间，还是更适合三年级学生？我先记录精修意图，暂不调用真实生成。`);
      rememberAction(card, "refine_request", "teacher_refine_request_recorded", action);
    } else if (action === "追问") {
      card.previous_status = card.status;
      card.status = "needs_confirmation";
      state.followup_updates_chat_stream = true;
      appendChatMessage(`围绕「${card.card_title}」，建议先确认：${pickQuestion(card)}`);
      rememberAction(card, "followup_request", "teacher_followup_question_requested", action);
    } else if (action === "重写这一张") {
      state.regenerate_blocked_teacher_copy_visible = true;
      appendChatMessage(`这一步还没接入真实生成，我先记下你想重写「${card.card_title}」。你也可以先告诉我想怎么改。`);
      rememberAction(card, "regenerate_blocked", "provider_call_blocked_teacher_copy", action);
    } else if (action === "锁定") {
      card.lock_state = true;
      card.status = "locked";
      appendChatMessage(`「${card.card_title}」已锁定，后续修改不会覆盖它；需要时可以解锁。`);
      rememberAction(card, "lock", "teacher_lock_card", action);
    } else if (action === "解锁") {
      card.lock_state = false;
      card.status = card.previous_status && card.previous_status !== "locked" ? card.previous_status : "needs_confirmation";
      appendChatMessage(`「${card.card_title}」已解锁，可以继续修改或采纳。`);
      rememberAction(card, "unlock", "teacher_unlock_card", action);
    } else if (action === "作为后续依据") {
      appendChatMessage(`已把「${card.card_title}」作为后续修改依据：${card.teacher_visible_summary}`);
      applyRuntimePatch("card_backfilled_to_context");
      rememberAction(card, "context_backfill", "teacher_context_backfill", action);
    } else if (action === "稍后确认") {
      card.previous_status = card.status;
      card.status = "needs_confirmation";
      appendChatMessage(`「${card.card_title}」已放到稍后确认。`);
      rememberAction(card, "mark_later_confirmation", "teacher_mark_later_confirmation", action);
    } else if (action === "暂不采用") {
      card.previous_status = card.status;
      card.status = "rejected";
      appendChatMessage(`「${card.card_title}」已暂不采用，可恢复。`);
      rememberAction(card, "reject", "teacher_reject_card", action);
    } else if (action === "恢复") {
      card.status = card.previous_status && card.previous_status !== "rejected" ? card.previous_status : "needs_confirmation";
      appendChatMessage(`已恢复「${card.card_title}」，重新放回待确认列表。`);
      rememberAction(card, "restore", "teacher_restore_card", action);
    }
    renderCards();
  }

  function bindActions() {
    document.addEventListener("click", (event) => {
      const providerButton = event.target && event.target.closest && event.target.closest("[data-0952g-r1-provider-candidate-action]");
      if (providerButton) {
        event.preventDefault();
        event.stopPropagation();
        handleProviderCandidateAction(providerButton.getAttribute("data-0952g-r1-card"), providerButton.getAttribute("data-0952g-r1-provider-candidate-action"));
        return;
      }
      const button = event.target && event.target.closest && event.target.closest("[data-0952f-r1-action]");
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      handleCardAction(button.getAttribute("data-0952f-r1-card"), button.getAttribute("data-0952f-r1-action"));
    }, true);
  }

  function inject() {
    detectExistingInterfaces();
    renderCards();
    applyRuntimePatch("existing_workbench_runtime_injected");
    recordProviderCandidateCreated();
    appendChatMessage("我已把 0952B_R2 的真实 Agent 输出接入现有小备工作台右侧卡片区。当前是 prototype：不调用 provider、不写 memory、不写飞书、不导出、不 seal。");
    const firstQuestion = (fixture().followup_questions || [])[0];
    if (firstQuestion) appendChatMessage(`建议先确认：${firstQuestion}`);
    state.initialized = true;
    root.XIAOBEI_0952F_R1_INTEGRATION_STATE = state;
    document.dispatchEvent(new CustomEvent("xiaobei:0952f-r1-existing-workbench-injected", {
      detail: getStatus()
    }));
  }

  function getStatus() {
    return {
      initialized: state.initialized,
      existing_runtime_client_detected: state.existing_runtime_client_detected,
      existing_dynamic_cards_detected: state.existing_dynamic_cards_detected,
      existing_message_renderer_detected: state.existing_message_renderer_detected,
      component_grid_updated: state.component_grid_updated,
      component_grid_0952f_card_count: state.component_grid_0952f_card_count,
      component_grid_visible_0952f_card_count: state.component_grid_visible_0952f_card_count,
      component_grid_visible_fallback_used: state.component_grid_visible_fallback_used,
      recommended_priority_cards_count: state.recommended_priority_cards_count,
      teacher_status_summary_visible: state.teacher_status_summary_visible,
      card_grouping_or_collapse_enabled: state.card_grouping_or_collapse_enabled,
      teacher_friendly_copy_applied: state.teacher_friendly_copy_applied,
      undo_accept_supported: state.undo_accept_supported,
      unlock_supported: state.unlock_supported,
      restore_rejected_supported: state.restore_rejected_supported,
      refine_updates_chat_stream: state.refine_updates_chat_stream,
      followup_updates_chat_stream: state.followup_updates_chat_stream,
      regenerate_blocked_teacher_copy_visible: state.regenerate_blocked_teacher_copy_visible,
      chat_stream_updated: state.chat_stream_updated,
      action_event_log_updated: state.action_event_log_updated,
      cards_count: (fixture().cards || []).length,
      provider_called: false,
      new_generation_performed: false,
      endpoint_created: false,
      memory_read: false,
      memory_write: false,
      provider_candidate_patch_visible: state.provider_candidate_patch_visible,
      provider_candidate_apply_confirmation_supported: state.provider_candidate_apply_confirmation_supported,
      provider_candidate_reject_supported: state.provider_candidate_reject_supported,
      provider_candidate_followup_supported: state.provider_candidate_followup_supported,
      provider_candidate_applied: state.provider_candidate_applied,
      provider_candidate_rejected: state.provider_candidate_rejected,
      locked_card_protection_verified: state.locked_card_protection_verified,
      accepted_card_protection_verified: state.accepted_card_protection_verified,
      rejected_card_protection_verified: state.rejected_card_protection_verified
    };
  }

  root[API_NAME] = {
    detectExistingInterfaces,
    buildCandidate,
    buildRuntimeStatePatch,
    buildCardUpdatePayload,
    inject,
    getStatus,
    handleCardAction
  };

  bindActions();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(inject, 0));
  } else {
    setTimeout(inject, 0);
  }
})(window, document);
