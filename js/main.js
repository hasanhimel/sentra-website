import {
  MESSAGE_PRESETS,
  MULE_EXPLORER_NODES,
  assessPayment,
  scoreMessageSignalsOnly,
  scoreMuleAccount,
} from './sentra-sim.js';

/* ==========================================================================
   1. Responsive Popover Navigation (Modern Web Guidance)
   ========================================================================== */
function initNavbar() {
  const header = document.querySelector('.site-header');
  const inner = header?.querySelector('.header-inner');
  const menu = document.getElementById('site-menu');
  if (!header || !inner || !menu) return;

  // Progressive fallback if Popover API is unavailable
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    const btn = header.querySelector('.menu-button');
    if (btn) {
      btn.addEventListener('click', () => {
        const open = menu.classList.toggle(':popover-open');
        btn.setAttribute('aria-expanded', String(open));
      });
    }
  }

  let lastCollapsedWidth = 0;

  function syncNavLayout() {
    const wasWide = header.classList.contains('is-wide');
    const currentWidth = header.clientWidth;

    if (!wasWide && currentWidth <= lastCollapsedWidth && lastCollapsedWidth > 0) {
      return;
    }

    const wasOpen = menu.matches(':popover-open');
    header.classList.add('is-measuring');
    header.classList.add('is-wide');
    menu.removeAttribute('popover');

    const fitsInline = inner.scrollWidth <= inner.clientWidth + 1;

    if (fitsInline) {
      lastCollapsedWidth = 0;
    } else {
      header.classList.remove('is-wide');
      menu.setAttribute('popover', 'auto');
      lastCollapsedWidth = currentWidth;
      if (wasOpen && typeof menu.showPopover === 'function') {
        try {
          menu.showPopover();
        } catch {
          // Ignore if already open or unsupported
        }
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  }

  // Close mobile popover when clicking an in-page link
  menu.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link && !header.classList.contains('is-wide') && typeof menu.hidePopover === 'function') {
      try {
        menu.hidePopover();
      } catch {
        menu.classList.remove(':popover-open');
      }
    }
  });

  const ro = new ResizeObserver(() => syncNavLayout());
  ro.observe(header);
  ro.observe(menu);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncNavLayout);
  }
  syncNavLayout();
}

/* ==========================================================================
   2. Accessible Tabs (Modern Web Guidance)
   ========================================================================== */
function initTabGroups() {
  document.querySelectorAll('[data-tabs]').forEach((group) => {
    const tablist = group.querySelector('[role="tablist"]');
    const tabs = Array.from(group.querySelectorAll('[role="tab"]'));
    const panels = Array.from(group.querySelectorAll('[role="tabpanel"]'));
    if (!tablist || !tabs.length) return;

    function activateTab(targetTab, { moveFocus = false } = {}) {
      tabs.forEach((tab, idx) => {
        const selected = tab === targetTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        tab.toggleAttribute('focusgroupstart', selected);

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
      if (moveFocus) {
        targetTab.focus();
      }
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activateTab(tab));

      tab.addEventListener('keydown', (event) => {
        let nextIdx = null;
        if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') nextIdx = 0;
        else if (event.key === 'End') nextIdx = tabs.length - 1;

        if (nextIdx !== null) {
          event.preventDefault();
          activateTab(tabs[nextIdx], { moveFocus: true });
        }
      });

      // Sync tab selection if browser find-in-page reveals a hidden="until-found" panel
      const panel = panels[idx];
      if (panel) {
        panel.addEventListener('beforematch', () => activateTab(tab));
      }
    });
  });
}

/* ==========================================================================
   3. Hero 3-State Generic Wallet Preview (README factual examples)
   ========================================================================== */
const HERO_SCENARIOS = {
  allow: {
    decision: 'allow',
    badge: '○ ALLOW',
    risk: 0.0,
    onCall: false,
    amount: '৳650',
    recipient: 'Mom (saved contact)',
    titleBn: 'স্বাভাবিক পেমেন্ট',
    titleEn: 'No warning signs found.',
    reasons: [],
    holdNote: false,
    primaryCta: 'Confirm Payment',
    secondaryCta: 'Normal confirm screen — Sentra stays out of the way',
    equation: 'risk = 0.000 (< 0.35 allow threshold)',
    caption: 'Generic wallet mock-up — based on test_known_recipient_normal_amount_is_allowed().',
  },
  warn: {
    decision: 'warn',
    badge: '◐ WARN',
    risk: 0.533,
    onCall: true,
    amount: '৳5,000',
    recipient: '01999 999999 (new)',
    titleBn: 'একটু থামুন',
    titleEn: 'Pause and check before sending.',
    reasons: [
      { bn: 'আপনি এখন ফোন কলে আছেন', en: 'You are on a phone call right now (0.45)' },
      { bn: 'এই নম্বরে আগে কখনো টাকা পাঠাননি', en: 'You have never sent money to this number (0.15)' },
    ],
    holdNote: false,
    primaryCta: "Don't Send",
    secondaryCta: 'Send Anyway — customer can override a warning',
    equation: 'risk = 1 − (1 − 0.45)(1 − 0.15) = 0.533 (0.35–0.70 warn)',
    caption: 'Generic wallet mock-up — exact noisy-OR weights from sentra/risk.py.',
  },
  hold: {
    decision: 'hold',
    badge: '● HOLD · 60 MIN',
    risk: 0.905,
    onCall: true,
    amount: '৳15,000',
    recipient: 'X013 (new · flagged mule)',
    titleBn: 'পেমেন্ট আটকে রাখা হয়েছে',
    titleEn: 'Wait. This looks like a scam.',
    reasons: [
      { bn: 'এই একাউন্ট অনেক অপরিচিত মানুষের কাছ থেকে টাকা নিয়ে দ্রুত সরিয়ে ফেলে', en: 'Mule pattern (0.581)' },
      { bn: 'যে মেসেজের কারণে টাকা পাঠাচ্ছেন সেটি প্রতারণার মতো: ভুল করে টাকা পাঠানোর দাবি করছে', en: 'Scam message (0.517)' },
      { bn: 'আপনি এখন ফোন কলে আছেন', en: 'On a phone call right now (0.450)' },
      { bn: 'এই নম্বরে আগে কখনো টাকা পাঠাননি', en: 'Never paid this number (0.150)' },
    ],
    holdNote: true,
    primaryCta: 'Cancel Payment',
    secondaryCta: '60-minute cooling-off · money stays in wallet',
    equation: 'risk = 1 − (1−0.581)(1−0.517)(1−0.450)(1−0.150) = 0.905 (≥ 0.70 hold)',
    caption: "Generic wallet mock-up (not any provider's app) — real API output from Sentra's README example.",
  },
};

function initHeroPreview() {
  const buttons = document.querySelectorAll('[data-hero-state]');
  if (!buttons.length) return;

  const els = {
    callPill: document.getElementById('hero-call-pill'),
    titleBn: document.getElementById('hero-phone-title-bn'),
    titleEn: document.getElementById('hero-phone-title-en'),
    amount: document.getElementById('hero-phone-amount'),
    recipient: document.getElementById('hero-phone-recipient'),
    reasons: document.getElementById('hero-phone-reasons'),
    holdBox: document.getElementById('hero-phone-hold'),
    ctaPrimary: document.getElementById('hero-phone-cta-primary'),
    ctaSecondary: document.getElementById('hero-phone-cta-secondary'),
    badge: document.getElementById('hero-decision-badge'),
    riskNum: document.getElementById('hero-risk-num'),
    meterFill: document.getElementById('hero-meter-fill'),
    equation: document.getElementById('hero-equation'),
    caption: document.getElementById('hero-stage-caption'),
  };

  function renderHero(key) {
    const s = HERO_SCENARIOS[key];
    if (!s) return;

    buttons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.heroState === key));
    });

    els.callPill.hidden = !s.onCall;
    els.titleBn.textContent = s.titleBn;
    els.titleEn.textContent = s.titleEn;
    els.amount.textContent = s.amount;
    els.recipient.textContent = s.recipient;
    els.holdBox.hidden = !s.holdNote;
    els.ctaPrimary.textContent = s.primaryCta;
    els.ctaSecondary.textContent = s.secondaryCta;

    els.reasons.innerHTML = '';
    if (s.reasons.length === 0) {
      els.reasons.hidden = true;
    } else {
      els.reasons.hidden = false;
      s.reasons.forEach((r, i) => {
        const li = document.createElement('li');
        li.innerHTML = `
          <span class="phone-reason-idx" aria-hidden="true">${i + 1}</span>
          <div>
            <div class="phone-reason-bn">${escapeHtml(r.bn)}</div>
            <div class="phone-reason-en">${escapeHtml(r.en)}</div>
          </div>
        `;
        els.reasons.appendChild(li);
      });
    }

    els.badge.dataset.decision = s.decision;
    els.badge.textContent = s.badge;
    els.riskNum.textContent = s.risk.toFixed(3);
    els.meterFill.dataset.decision = s.decision;
    els.meterFill.style.inlineSize = `${Math.round(s.risk * 100)}%`;
    els.equation.textContent = s.equation;
    els.caption.textContent = s.caption;
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => renderHero(btn.dataset.heroState));
  });

  renderHero('hold');
}

/* ==========================================================================
   4. Interactive Payment Risk Simulator
   ========================================================================== */
const PAYMENT_PRESETS = {
  normal: {
    amount: 650,
    newRecipient: false,
    onCall: false,
    usePastBaseline: true,
    reports: 0,
    accountAge: 180,
    muleScore: 0,
    promptMessage: '',
  },
  callNew: {
    amount: 5000,
    newRecipient: true,
    onCall: true,
    usePastBaseline: false,
    reports: 0,
    accountAge: 90,
    muleScore: 0,
    promptMessage: '',
  },
  scamHold: {
    amount: 15000,
    newRecipient: true,
    onCall: true,
    usePastBaseline: true,
    reports: 0,
    accountAge: 120,
    muleScore: 0.97,
    promptMessage: 'ভাই ভুল করে আপনার নাম্বারে টাকা চলে গেছে, ফেরত দিন',
  },
  reported: {
    amount: 2500,
    newRecipient: true,
    onCall: false,
    usePastBaseline: false,
    reports: 3,
    accountAge: 10,
    muleScore: 0,
    promptMessage: '',
  },
};

function initPaymentSimulator() {
  const form = document.getElementById('payment-sim-form');
  if (!form) return;

  const inputs = {
    amount: document.getElementById('sim-amount'),
    newRecipient: document.getElementById('sim-new-recipient'),
    onCall: document.getElementById('sim-on-call'),
    usePastBaseline: document.getElementById('sim-baseline'),
    reports: document.getElementById('sim-reports'),
    accountAge: document.getElementById('sim-account-age'),
    muleScore: document.getElementById('sim-mule-score'),
    promptMessage: document.getElementById('sim-message'),
  };

  const outputs = {
    reportsVal: document.getElementById('sim-reports-val'),
    muleVal: document.getElementById('sim-mule-val'),
    badge: document.getElementById('sim-decision-badge'),
    score: document.getElementById('sim-score-num'),
    meterFill: document.getElementById('sim-meter-fill'),
    equation: document.getElementById('sim-equation'),
    reasons: document.getElementById('sim-reasons-list'),
    json: document.getElementById('sim-json-out'),
    coolingNote: document.getElementById('sim-cooling-note'),
  };

  const presetBtns = document.querySelectorAll('[data-payment-preset]');

  function update() {
    const amount = Math.max(1, Number(inputs.amount.value) || 0);
    const reports = Number(inputs.reports.value) || 0;
    const muleScore = Number(inputs.muleScore.value) || 0;
    const ageRaw = inputs.accountAge.value.trim();
    const recipientAccountAgeDays = ageRaw === '' ? null : Math.max(0, Number(ageRaw));

    outputs.reportsVal.textContent = `${reports} report${reports === 1 ? '' : 's'}`;
    outputs.muleVal.textContent = muleScore.toFixed(2);

    const decision = assessPayment({
      amount,
      newRecipient: inputs.newRecipient.checked,
      onCall: inputs.onCall.checked,
      usePastBaseline: inputs.usePastBaseline.checked,
      pastAmounts: [500, 700, 600, 800],
      reports,
      recipientAccountAgeDays,
      muleScore,
      promptMessage: inputs.promptMessage.value,
    });

    const labelMap = {
      allow: '○ ALLOW',
      warn: '◐ WARN',
      hold: '● HOLD · 60 MIN',
    };

    outputs.badge.dataset.decision = decision.action;
    outputs.badge.textContent = labelMap[decision.action];
    outputs.score.textContent = decision.risk.toFixed(3);
    outputs.meterFill.dataset.decision = decision.action;
    outputs.meterFill.style.inlineSize = `${Math.round(decision.risk * 100)}%`;

    if (decision.action === 'hold') {
      outputs.coolingNote.textContent = `Simulated decision: 60-minute cooling-off period with Cancel button (risk ≥ 0.70).`;
    } else if (decision.action === 'warn') {
      outputs.coolingNote.textContent = `Simulated decision: pause screen showing reasons; customer can still go ahead (0.35–0.70).`;
    } else {
      outputs.coolingNote.textContent = `Simulated decision: payment goes through normally without interruption (risk < 0.35).`;
    }

    if (decision.reasons.length === 0) {
      outputs.equation.textContent = 'risk = 0.000 (no warning factors fired)';
      outputs.reasons.innerHTML =
        '<li class="sim-empty">No risk factors triggered. Sentra allows the payment with no pause screen.</li>';
    } else {
      const terms = decision.reasons.map((r) => `(1 − ${r.weight.toFixed(3)})`).join('');
      outputs.equation.textContent = `risk = 1 − ${terms} = ${decision.risk.toFixed(3)}`;
      outputs.reasons.innerHTML = decision.reasons
        .map(
          (r) => `
          <li class="reason-item">
            <div class="reason-item-top">
              <span class="reason-code">${escapeHtml(r.code)}</span>
              <span class="reason-weight">weight ${r.weight.toFixed(3)}</span>
            </div>
            <div class="reason-bar-track" aria-hidden="true">
              <div class="reason-bar-fill" style="inline-size: ${Math.round(r.weight * 100)}%"></div>
            </div>
            <div class="reason-bn">${escapeHtml(r.bn)}</div>
            <div class="reason-en">${escapeHtml(r.en)}</div>
          </li>`
        )
        .join('');
    }

    outputs.json.textContent = JSON.stringify(decision, null, 2);
  }

  function applyPreset(key) {
    const p = PAYMENT_PRESETS[key];
    if (!p) return;
    inputs.amount.value = String(p.amount);
    inputs.newRecipient.checked = p.newRecipient;
    inputs.onCall.checked = p.onCall;
    inputs.usePastBaseline.checked = p.usePastBaseline;
    inputs.reports.value = String(p.reports);
    inputs.accountAge.value = String(p.accountAge);
    inputs.muleScore.value = String(p.muleScore);
    inputs.promptMessage.value = p.promptMessage;

    presetBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.paymentPreset === key));
    });
    update();
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.paymentPreset));
  });

  form.addEventListener('input', () => {
    presetBtns.forEach((btn) => btn.setAttribute('aria-pressed', 'false'));
    update();
  });

  applyPreset('scamHold');
}

/* ==========================================================================
   5. Interactive Scam-Message Signal Checker
   ========================================================================== */
function initMessageChecker() {
  const textarea = document.getElementById('msg-sim-input');
  const presetWrap = document.getElementById('msg-presets');
  const badge = document.getElementById('msg-decision-badge');
  const scoreEl = document.getElementById('msg-score-num');
  const meterFill = document.getElementById('msg-meter-fill');
  const safeNote = document.getElementById('msg-safe-note');
  const signalsList = document.getElementById('msg-signals-list');
  const jsonOut = document.getElementById('msg-json-out');

  if (!textarea || !presetWrap) return;

  MESSAGE_PRESETS.forEach((preset, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn';
    btn.textContent = preset.label;
    btn.setAttribute('aria-pressed', String(i === 0));
    btn.addEventListener('click', () => {
      textarea.value = preset.text;
      presetWrap.querySelectorAll('.preset-btn').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      evaluateText();
    });
    presetWrap.appendChild(btn);
  });

  function evaluateText() {
    const verdict = scoreMessageSignalsOnly(textarea.value);
    const pct = Math.round(verdict.scam_probability * 100);

    badge.dataset.decision = verdict.is_scam ? 'hold' : 'allow';
    badge.textContent = verdict.is_scam ? '● SCAM LIKELY (≥ 0.50)' : '○ NOT FLAGGED (< 0.50)';
    scoreEl.textContent = verdict.scam_probability.toFixed(4);
    meterFill.dataset.decision = verdict.is_scam ? 'hold' : 'allow';
    meterFill.style.inlineSize = `${pct}%`;

    safeNote.hidden = !verdict.safe_context_triggered;

    if (verdict.signals.length === 0) {
      signalsList.innerHTML =
        '<li class="sim-empty">No named scam signals matched in this message.</li>';
    } else {
      signalsList.innerHTML = verdict.signals
        .map(
          (s) => `
          <li class="reason-item">
            <div class="reason-item-top">
              <span class="reason-code">${escapeHtml(s.code)}</span>
              <span class="reason-weight">signal weight ${s.weight.toFixed(2)}</span>
            </div>
            <div class="reason-bar-track" aria-hidden="true">
              <div class="reason-bar-fill" style="inline-size: ${Math.round(s.weight * 100)}%"></div>
            </div>
            <div class="reason-bn">${escapeHtml(s.reason_bn)}</div>
            <div class="reason-en">${escapeHtml(s.reason_en)}</div>
          </li>`
        )
        .join('');
    }

    const apiShape = {
      scam_probability: verdict.scam_probability,
      is_scam: verdict.is_scam,
      signals: verdict.signals.map(({ code, reason_en, reason_bn }) => ({
        code,
        reason_en,
        reason_bn,
      })),
    };
    jsonOut.textContent = JSON.stringify(apiShape, null, 2);
  }

  textarea.addEventListener('input', () => {
    presetWrap.querySelectorAll('.preset-btn').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    evaluateText();
  });

  textarea.value = MESSAGE_PRESETS[0].text;
  evaluateText();
}

/* ==========================================================================
   6. Interactive Mule-Ring Detection Explorer
   ========================================================================== */
function initMuleExplorer() {
  const sendersInput = document.getElementById('mule-senders');
  const passInput = document.getElementById('mule-passthrough');
  const holdInput = document.getElementById('mule-hold');
  if (!sendersInput || !passInput || !holdInput) return;

  const vals = {
    senders: document.getElementById('mule-senders-val'),
    pass: document.getElementById('mule-passthrough-val'),
    hold: document.getElementById('mule-hold-val'),
    score: document.getElementById('mule-score-num'),
    badge: document.getElementById('mule-decision-badge'),
    meterFill: document.getElementById('mule-meter-fill'),
    breakdown: document.getElementById('mule-breakdown'),
    nodeTitle: document.getElementById('mule-node-title'),
    nodeSummary: document.getElementById('mule-node-summary'),
  };

  const nodeButtons = document.querySelectorAll('[data-mule-node]');

  function renderMuleScore() {
    const uniqueSenders = Number(sendersInput.value);
    const passThrough = Number(passInput.value) / 100;
    const medianHoldMinutes = Number(holdInput.value);

    vals.senders.textContent = `${uniqueSenders} unique senders`;
    vals.pass.textContent = `${Math.round(passThrough * 100)}% leaves`;
    vals.hold.textContent = `${medianHoldMinutes} min median hold`;

    const res = scoreMuleAccount({ uniqueSenders, passThrough, medianHoldMinutes });

    vals.score.textContent = res.score.toFixed(3);
    vals.badge.dataset.decision = res.flagged ? 'hold' : 'allow';
    vals.badge.textContent = res.flagged ? '● FLAGGED AS MULE (≥ 0.60)' : '○ NOT FLAGGED (< 0.60)';
    vals.meterFill.dataset.decision = res.flagged ? 'hold' : 'allow';
    vals.meterFill.style.inlineSize = `${Math.round(res.score * 100)}%`;

    const penaltyText = res.penalties.length ? ` → penalties: ${res.penalties.join(', ')}` : '';
    vals.breakdown.textContent =
      `0.45 × ${res.fan_in.toFixed(2)} (fan-in) + 0.30 × ${res.pass_through.toFixed(2)} (pass-through) + 0.25 × ${res.speed.toFixed(2)} (speed)${penaltyText} = ${res.score.toFixed(3)}`;
  }

  function selectNode(nodeId) {
    const node = MULE_EXPLORER_NODES[nodeId];
    if (!node) return;
    nodeButtons.forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.muleNode === nodeId));
    });
    vals.nodeTitle.textContent = `${node.id} · ${node.role}`;
    vals.nodeSummary.textContent = node.summary;

    sendersInput.value = String(node.uniqueSenders);
    passInput.value = String(Math.round(node.passThrough * 100));
    holdInput.value = String(node.medianHoldMinutes);
    renderMuleScore();
  }

  nodeButtons.forEach((btn) => {
    btn.addEventListener('click', () => selectNode(btn.dataset.muleNode));
    btn.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectNode(btn.dataset.muleNode);
      }
    });
  });

  [sendersInput, passInput, holdInput].forEach((input) => {
    input.addEventListener('input', () => {
      nodeButtons.forEach((el) => el.setAttribute('aria-pressed', 'false'));
      vals.nodeTitle.textContent = 'Custom simulated account';
      vals.nodeSummary.textContent =
        'Adjusting the sliders recalculates sentra/graph.py score_accounts() live. Accounts with pass-through < 50% or fewer than 6 unique senders have their score halved.';
      renderMuleScore();
    });
  });

  selectNode('X013');
}

/* ==========================================================================
   7. Copy-to-Clipboard Buttons
   ========================================================================== */
function initCopyButtons() {
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      const text = target.textContent || '';
      try {
        await navigator.clipboard.writeText(text.trim());
        const original = btn.textContent;
        btn.textContent = 'Copied';
        setTimeout(() => {
          btn.textContent = original;
        }, 1600);
      } catch {
        btn.textContent = 'Select to copy';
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
  initNavbar();
  initTabGroups();
  initHeroPreview();
  initPaymentSimulator();
  initMessageChecker();
  initMuleExplorer();
  initCopyButtons();
});
