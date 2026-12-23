import {
  MESSAGE_PRESETS,
  MULE_EXPLORER_NODES,
  assessPayment,
  scoreMessageSignalsOnly,
  scoreMuleAccount,
} from './sentra-sim.js';

const takaFormat = new Intl.NumberFormat('en-US');

/* ==========================================================================
   1. Accessible Tabs with URL Query-Param Sync
   ========================================================================== */
function initTabGroups() {
  const params = new URLSearchParams(window.location.search);

  document.querySelectorAll('[data-tabs]').forEach((group) => {
    const paramName = group.dataset.tabs;
    const tabs = Array.from(group.querySelectorAll('[role="tab"]'));
    const panels = Array.from(group.querySelectorAll('[role="tabpanel"]'));
    if (!tabs.length) return;

    function activate(targetTab, { moveFocus = false, updateUrl = false } = {}) {
      tabs.forEach((tab, idx) => {
        const selected = tab === targetTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        const panel = panels[idx];
        if (panel) {
          if (selected) {
            panel.removeAttribute('hidden');
            panel.tabIndex = 0;
          } else {
            panel.setAttribute('hidden', 'until-found');
            panel.removeAttribute('tabindex');
          }
        }
      });

      targetTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (moveFocus) targetTab.focus();

      if (updateUrl && paramName && targetTab.dataset.tabKey) {
        const url = new URL(window.location.href);
        url.searchParams.set(paramName, targetTab.dataset.tabKey);
        window.history.replaceState(null, '', url);
      }
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activate(tab, { updateUrl: true }));

      tab.addEventListener('keydown', (event) => {
        let next = null;
        if (event.key === 'ArrowRight') next = (idx + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;

        if (next !== null) {
          event.preventDefault();
          activate(tabs[next], { moveFocus: true, updateUrl: true });
        }
      });

      const panel = panels[idx];
      if (panel) {
        panel.addEventListener('beforematch', () => activate(tab));
      }
    });

    const initialKey = paramName ? params.get(paramName) : null;
    if (initialKey) {
      const matched = tabs.find((t) => t.dataset.tabKey === initialKey);
      if (matched) activate(matched);
    }
  });
}

/* ==========================================================================
   2. Interactive Payment Risk Simulator (Piece 3)
   ========================================================================== */
const PAY_PRESETS = {
  normal: {
    amount: 650,
    newRecipient: false,
    onCall: false,
    useBaseline: true,
    reports: 0,
    age: 180,
    mule: 0,
    message: '',
  },
  callNew: {
    amount: 5000,
    newRecipient: true,
    onCall: true,
    useBaseline: false,
    reports: 0,
    age: 90,
    mule: 0,
    message: '',
  },
  scamHold: {
    amount: 15000,
    newRecipient: true,
    onCall: true,
    useBaseline: true,
    reports: 0,
    age: 120,
    mule: 0.97,
    message: 'ভাই ভুল করে আপনার নাম্বারে টাকা চলে গেছে, ফেরত দিন',
  },
  reported: {
    amount: 2500,
    newRecipient: true,
    onCall: false,
    useBaseline: false,
    reports: 3,
    age: 10,
    mule: 0,
    message: '',
  },
};

function initPaymentSimulator() {
  const form = document.getElementById('pay-form');
  if (!form) return;

  const inputs = {
    newRecipient: document.getElementById('pay-new'),
    onCall: document.getElementById('pay-call'),
    amount: document.getElementById('pay-amount'),
    age: document.getElementById('pay-age'),
    useBaseline: document.getElementById('pay-baseline'),
    reports: document.getElementById('pay-reports'),
    mule: document.getElementById('pay-mule'),
    message: document.getElementById('pay-message'),
  };

  const out = {
    reportsVal: document.getElementById('pay-reports-val'),
    muleVal: document.getElementById('pay-mule-val'),
    verdict: document.getElementById('sim-verdict'),
    score: document.getElementById('sim-score'),
    meter: document.getElementById('sim-meter'),
    summary: document.getElementById('sim-summary'),
    eq: document.getElementById('sim-eq'),
    reasons: document.getElementById('sim-reasons'),
    json: document.getElementById('sim-json'),
  };

  const presetButtons = document.querySelectorAll('[data-pay-preset]');
  const resetBtn = document.getElementById('sim-reset');

  function update() {
    const amount = Math.max(1, Number(inputs.amount.value) || 0);
    const reports = Number(inputs.reports.value) || 0;
    const muleScore = Number(inputs.mule.value) || 0;
    const ageRaw = inputs.age.value.trim();
    const recipientAccountAgeDays = ageRaw === '' ? null : Math.max(0, Number(ageRaw));

    out.reportsVal.textContent = `${reports} report${reports === 1 ? '' : 's'}`;
    out.muleVal.textContent = muleScore.toFixed(2);

    const decision = assessPayment({
      amount,
      newRecipient: inputs.newRecipient.checked,
      onCall: inputs.onCall.checked,
      usePastBaseline: inputs.useBaseline.checked,
      pastAmounts: [500, 700, 600, 800],
      reports,
      recipientAccountAgeDays,
      muleScore,
      promptMessage: inputs.message.value,
    });

    const verdictLabels = {
      allow: 'Allow payment',
      warn: 'Warn before confirm',
      hold: 'Hold for 60\u00A0min',
    };

    out.verdict.dataset.action = decision.action;
    out.verdict.textContent = verdictLabels[decision.action];
    out.score.textContent = decision.risk.toFixed(3);
    out.meter.dataset.action = decision.action;
    out.meter.style.inlineSize = `${Math.round(decision.risk * 100)}%`;

    if (decision.action === 'hold') {
      out.summary.textContent = `Simulated 60\u00A0min cooling-off hold on ৳${takaFormat.format(amount)} (risk ≥ 0.70). The customer can cancel.`;
    } else if (decision.action === 'warn') {
      out.summary.textContent = `Simulated pause screen for ৳${takaFormat.format(amount)} (0.35–0.70). The customer sees the reasons and may still continue.`;
    } else {
      out.summary.textContent = `Simulated allow for ৳${takaFormat.format(amount)} (risk < 0.35). No interruption.`;
    }

    if (decision.reasons.length === 0) {
      out.eq.textContent = 'risk = 0.000 (no factors triggered)';
      out.reasons.innerHTML = '<li class="empty-state">No warning factors fired for these inputs.</li>';
    } else {
      const product = decision.reasons.map((r) => `(1 − ${r.weight.toFixed(3)})`).join('');
      out.eq.textContent = `1 − ${product} = ${decision.risk.toFixed(3)}`;
      out.reasons.innerHTML = decision.reasons
        .map(
          (r) => `
          <li>
            <div class="reason-head">
              <span class="reason-code" translate="no">${escapeHtml(r.code)}</span>
              <span class="reason-wt">weight ${r.weight.toFixed(3)}</span>
            </div>
            <div class="reason-bn">${escapeHtml(r.bn)}</div>
            <div class="reason-en">${escapeHtml(r.en)}</div>
          </li>`
        )
        .join('');
    }

    out.json.textContent = JSON.stringify(decision, null, 2);
  }

  function loadPreset(key) {
    const p = PAY_PRESETS[key];
    if (!p) return;
    inputs.amount.value = String(p.amount);
    inputs.newRecipient.checked = p.newRecipient;
    inputs.onCall.checked = p.onCall;
    inputs.useBaseline.checked = p.useBaseline;
    inputs.reports.value = String(p.reports);
    inputs.age.value = String(p.age);
    inputs.mule.value = String(p.mule);
    inputs.message.value = p.message;

    presetButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.payPreset === key)));
    update();
  }

  presetButtons.forEach((btn) => btn.addEventListener('click', () => loadPreset(btn.dataset.payPreset)));
  resetBtn?.addEventListener('click', () => loadPreset('scamHold'));

  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', () => {
    presetButtons.forEach((btn) => btn.setAttribute('aria-pressed', 'false'));
    update();
  });

  loadPreset('scamHold');
}

/* ==========================================================================
   4. Bangla / Banglish / English Message Signal Checker (Piece 4)
   ========================================================================== */
function initMessageChecker() {
  const input = document.getElementById('msg-input');
  const presetsWrap = document.getElementById('msg-presets');
  const verdictEl = document.getElementById('msg-verdict');
  const scoreEl = document.getElementById('msg-score');
  const meterEl = document.getElementById('msg-meter');
  const safeEl = document.getElementById('msg-safe');
  const signalsEl = document.getElementById('msg-signals');
  const jsonEl = document.getElementById('msg-json');
  if (!input || !presetsWrap) return;

  MESSAGE_PRESETS.forEach((preset, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-chip';
    btn.textContent = preset.label;
    btn.setAttribute('aria-pressed', String(idx === 0));
    btn.addEventListener('click', () => {
      input.value = preset.text;
      presetsWrap.querySelectorAll('.preset-chip').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      evaluate();
    });
    presetsWrap.appendChild(btn);
  });

  function evaluate() {
    const res = scoreMessageSignalsOnly(input.value);
    const action = res.is_scam ? 'hold' : 'allow';

    verdictEl.dataset.action = action;
    verdictEl.textContent = res.is_scam ? 'Flagged as scam (≥ 0.50)' : 'Not flagged (< 0.50)';
    scoreEl.textContent = res.scam_probability.toFixed(4);
    meterEl.dataset.action = action;
    meterEl.style.inlineSize = `${Math.round(res.scam_probability * 100)}%`;

    safeEl.hidden = !res.safe_context_triggered;

    if (res.signals.length === 0) {
      signalsEl.innerHTML = '<li class="empty-state">No named scam signals matched in this message.</li>';
    } else {
      signalsEl.innerHTML = res.signals
        .map(
          (s) => `
          <li>
            <div class="reason-head">
              <span class="reason-code" translate="no">${escapeHtml(s.code)}</span>
              <span class="reason-wt">weight ${s.weight.toFixed(2)}</span>
            </div>
            <div class="reason-bn">${escapeHtml(s.reason_bn)}</div>
            <div class="reason-en">${escapeHtml(s.reason_en)}</div>
          </li>`
        )
        .join('');
    }

    const shape = {
      scam_probability: res.scam_probability,
      is_scam: res.is_scam,
      signals: res.signals.map(({ code, reason_en, reason_bn }) => ({ code, reason_en, reason_bn })),
    };
    jsonEl.textContent = JSON.stringify(shape, null, 2);
  }

  input.addEventListener('input', () => {
    presetsWrap.querySelectorAll('.preset-chip').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    evaluate();
  });

  input.value = MESSAGE_PRESETS[0].text;
  evaluate();
}

/* ==========================================================================
   5. Simulated Mule-Ring Explorer (Piece 7)
   ========================================================================== */
function initMuleExplorer() {
  const senders = document.getElementById('mule-senders');
  const pass = document.getElementById('mule-pass');
  const hold = document.getElementById('mule-hold');
  if (!senders || !pass || !hold) return;

  const out = {
    sendersVal: document.getElementById('mule-senders-val'),
    passVal: document.getElementById('mule-pass-val'),
    holdVal: document.getElementById('mule-hold-val'),
    verdict: document.getElementById('mule-verdict'),
    score: document.getElementById('mule-score'),
    meter: document.getElementById('mule-meter'),
    formula: document.getElementById('mule-formula'),
    nodeName: document.getElementById('mule-node-name'),
    nodeDesc: document.getElementById('mule-node-desc'),
  };

  const nodeButtons = document.querySelectorAll('[data-mule-node]');
  const svgRings = {
    X013: document.getElementById('svg-ring-X013'),
    C01: document.getElementById('svg-ring-C01'),
    M012: document.getElementById('svg-ring-M012'),
  };

  function renderScore() {
    const uniqueSenders = Number(senders.value);
    const passThrough = Number(pass.value) / 100;
    const medianHoldMinutes = Number(hold.value);

    out.sendersVal.textContent = `${uniqueSenders} sender${uniqueSenders === 1 ? '' : 's'}`;
    out.passVal.textContent = `${Math.round(passThrough * 100)}% leaves`;
    out.holdVal.textContent = `${medianHoldMinutes}\u00A0min`;

    const res = scoreMuleAccount({ uniqueSenders, passThrough, medianHoldMinutes });
    const action = res.flagged ? 'hold' : 'allow';

    out.verdict.dataset.action = action;
    out.verdict.textContent = res.flagged ? 'Flagged as mule (≥ 0.60)' : 'Not flagged (< 0.60)';
    out.score.textContent = res.score.toFixed(3);
    out.meter.dataset.action = action;
    out.meter.style.inlineSize = `${Math.round(res.score * 100)}%`;

    const penaltyText = res.penalties.length ? ` · penalty: ${res.penalties.join(', ')}` : '';
    out.formula.textContent =
      `0.45×${res.fan_in.toFixed(2)} + 0.30×${res.pass_through.toFixed(2)} + 0.25×${res.speed.toFixed(2)}${penaltyText} = ${res.score.toFixed(3)}`;
  }

  function selectNode(id) {
    const node = MULE_EXPLORER_NODES[id];
    if (!node) return;

    nodeButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.muleNode === id)));

    Object.entries(svgRings).forEach(([key, circle]) => {
      if (!circle) return;
      if (key === id) {
        circle.setAttribute('stroke', key === 'M012' ? '#125c3a' : '#b92b00');
      } else {
        circle.setAttribute('stroke', 'transparent');
      }
    });

    out.nodeName.textContent = `${node.id} · ${node.role}`;
    out.nodeDesc.textContent = node.summary;

    senders.value = String(node.uniqueSenders);
    pass.value = String(Math.round(node.passThrough * 100));
    hold.value = String(node.medianHoldMinutes);
    renderScore();
  }

  nodeButtons.forEach((btn) => btn.addEventListener('click', () => selectNode(btn.dataset.muleNode)));

  [senders, pass, hold].forEach((input) => {
    input.addEventListener('input', () => {
      nodeButtons.forEach((btn) => btn.setAttribute('aria-pressed', 'false'));
      Object.values(svgRings).forEach((c) => c?.setAttribute('stroke', 'transparent'));
      out.nodeName.textContent = 'Custom simulated account';
      out.nodeDesc.textContent =
        'Recalculating sentra/graph.py score_accounts() live. Accounts with pass-through below 50% or fewer than 6 unique senders have their score halved.';
      renderScore();
    });
  });

  selectNode('X013');
}

/* ==========================================================================
   6. Copy Buttons
   ========================================================================== */
function initCopyButtons() {
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      try {
        await navigator.clipboard.writeText((target.textContent || '').trim());
        btn.textContent = 'Copied';
        setTimeout(() => {
          btn.textContent = 'Copy';
        }, 1600);
      } catch {
        btn.textContent = 'Select text';
        setTimeout(() => {
          btn.textContent = 'Copy';
        }, 1600);
      }
    });
  });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

document.addEventListener('DOMContentLoaded', () => {
  initTabGroups();
  initPaymentSimulator();
  initMessageChecker();
  initMuleExplorer();
  initCopyButtons();
});
