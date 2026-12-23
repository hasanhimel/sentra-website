import {
  MESSAGE_PRESETS,
  MULE_EXPLORER_NODES,
  assessPayment,
  scoreMessageSignalsOnly,
  scoreMuleAccount,
} from './sentra-sim.js';

function initTabs() {
  const params = new URLSearchParams(window.location.search);

  document.querySelectorAll('[data-tabs]').forEach((group) => {
    const paramName = group.dataset.tabs;
    const tabs = Array.from(group.querySelectorAll('[role="tab"]'));
    const panels = Array.from(group.querySelectorAll('[role="tabpanel"]'));
    if (!tabs.length) return;

    function activate(target, { focus = false, syncUrl = false } = {}) {
      tabs.forEach((tab, idx) => {
        const selected = tab === target;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        const panel = panels[idx];
        if (panel) {
          panel.hidden = !selected;
          if (selected) panel.tabIndex = 0;
          else panel.removeAttribute('tabindex');
        }
      });

      if (focus) target.focus();
      if (syncUrl && paramName && target.dataset.tabKey) {
        const url = new URL(window.location.href);
        url.searchParams.set(paramName, target.dataset.tabKey);
        window.history.replaceState(null, '', url);
      }
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activate(tab, { syncUrl: true }));
      tab.addEventListener('keydown', (event) => {
        let next = null;
        if (event.key === 'ArrowRight') next = (idx + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next !== null) {
          event.preventDefault();
          activate(tabs[next], { focus: true, syncUrl: true });
        }
      });
    });

    const initial = paramName ? params.get(paramName) : null;
    if (initial) {
      const found = tabs.find((t) => t.dataset.tabKey === initial);
      if (found) activate(found);
    }
  });
}

const PAY_PRESETS = {
  normal: { amount: 650, newRecipient: false, onCall: false, useBaseline: true, reports: 0, age: 180, mule: 0, message: '' },
  callNew: { amount: 5000, newRecipient: true, onCall: true, useBaseline: false, reports: 0, age: 90, mule: 0, message: '' },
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
  reported: { amount: 2500, newRecipient: true, onCall: false, useBaseline: false, reports: 3, age: 10, mule: 0, message: '' },
};

function initPaymentSim() {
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
    eq: document.getElementById('sim-eq'),
    reasons: document.getElementById('sim-reasons'),
    json: document.getElementById('sim-json'),
  };

  const presets = document.querySelectorAll('[data-pay-preset]');

  function update() {
    const amount = Math.max(1, Number(inputs.amount.value) || 0);
    const reports = Number(inputs.reports.value) || 0;
    const muleScore = Number(inputs.mule.value) || 0;
    const ageRaw = inputs.age.value.trim();
    const recipientAccountAgeDays = ageRaw === '' ? null : Math.max(0, Number(ageRaw));

    out.reportsVal.textContent = String(reports);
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

    const labels = { allow: 'Allow', warn: 'Warn', hold: 'Hold · 60\u00A0min' };
    out.verdict.dataset.action = decision.action;
    out.verdict.textContent = labels[decision.action];
    out.score.textContent = decision.risk.toFixed(3);
    out.meter.dataset.action = decision.action;
    out.meter.style.width = `${Math.round(decision.risk * 100)}%`;

    if (decision.reasons.length === 0) {
      out.eq.textContent = 'risk = 0.000 (below 0.35)';
      out.reasons.innerHTML = '<li><p class="sim-reason-en">No warning factors fired.</p></li>';
    } else {
      const terms = decision.reasons.map((r) => `(1 − ${r.weight.toFixed(3)})`).join('');
      out.eq.textContent = `1 − ${terms} = ${decision.risk.toFixed(3)}`;
      out.reasons.innerHTML = decision.reasons
        .map(
          (r) => `
          <li>
            <div class="sim-reason-top"><span translate="no">${escapeHtml(r.code)}</span><span>${r.weight.toFixed(3)}</span></div>
            <div class="sim-reason-bn">${escapeHtml(r.bn)}</div>
            <div class="sim-reason-en">${escapeHtml(r.en)}</div>
          </li>`
        )
        .join('');
    }

    out.json.textContent = JSON.stringify(decision, null, 2);
  }

  function load(key) {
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
    presets.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.payPreset === key)));
    update();
  }

  presets.forEach((b) => b.addEventListener('click', () => load(b.dataset.payPreset)));
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', () => {
    presets.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    update();
  });

  load('scamHold');
}

function initMessageSim() {
  const input = document.getElementById('msg-input');
  const presetsWrap = document.getElementById('msg-presets');
  const verdict = document.getElementById('msg-verdict');
  const score = document.getElementById('msg-score');
  const meter = document.getElementById('msg-meter');
  const safe = document.getElementById('msg-safe');
  const signals = document.getElementById('msg-signals');
  const json = document.getElementById('msg-json');
  if (!input || !presetsWrap) return;

  MESSAGE_PRESETS.forEach((preset, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pill-btn';
    btn.textContent = preset.label;
    btn.setAttribute('aria-pressed', String(idx === 0));
    btn.addEventListener('click', () => {
      input.value = preset.text;
      presetsWrap.querySelectorAll('.pill-btn').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      evaluate();
    });
    presetsWrap.appendChild(btn);
  });

  function evaluate() {
    const res = scoreMessageSignalsOnly(input.value);
    const action = res.is_scam ? 'hold' : 'allow';

    verdict.dataset.action = action;
    verdict.textContent = res.is_scam ? 'Flagged as scam' : 'Not flagged';
    score.textContent = res.scam_probability.toFixed(4);
    meter.dataset.action = action;
    meter.style.width = `${Math.round(res.scam_probability * 100)}%`;
    safe.hidden = !res.safe_context_triggered;

    if (res.signals.length === 0) {
      signals.innerHTML = '<li><p class="sim-reason-en">No named scam signals matched.</p></li>';
    } else {
      signals.innerHTML = res.signals
        .map(
          (s) => `
          <li>
            <div class="sim-reason-top"><span translate="no">${escapeHtml(s.code)}</span><span>${s.weight.toFixed(2)}</span></div>
            <div class="sim-reason-bn">${escapeHtml(s.reason_bn)}</div>
            <div class="sim-reason-en">${escapeHtml(s.reason_en)}</div>
          </li>`
        )
        .join('');
    }

    json.textContent = JSON.stringify(
      {
        scam_probability: res.scam_probability,
        is_scam: res.is_scam,
        signals: res.signals.map(({ code, reason_en, reason_bn }) => ({ code, reason_en, reason_bn })),
      },
      null,
      2
    );
  }

  input.addEventListener('input', () => {
    presetsWrap.querySelectorAll('.pill-btn').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    evaluate();
  });

  input.value = MESSAGE_PRESETS[0].text;
  evaluate();
}

function initMuleSim() {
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
    desc: document.getElementById('mule-node-desc'),
  };

  const buttons = document.querySelectorAll('[data-mule-node]');

  function render() {
    const uniqueSenders = Number(senders.value);
    const passThrough = Number(pass.value) / 100;
    const medianHoldMinutes = Number(hold.value);

    out.sendersVal.textContent = String(uniqueSenders);
    out.passVal.textContent = `${Math.round(passThrough * 100)}%`;
    out.holdVal.textContent = `${medianHoldMinutes}\u00A0min`;

    const res = scoreMuleAccount({ uniqueSenders, passThrough, medianHoldMinutes });
    const action = res.flagged ? 'hold' : 'allow';

    out.verdict.dataset.action = action;
    out.verdict.textContent = res.flagged ? 'Flagged as mule' : 'Not flagged';
    out.score.textContent = res.score.toFixed(3);
    out.meter.dataset.action = action;
    out.meter.style.width = `${Math.round(res.score * 100)}%`;

    const pen = res.penalties.length ? ` · ${res.penalties.join(', ')}` : '';
    out.formula.textContent = `0.45×${res.fan_in.toFixed(2)} + 0.30×${res.pass_through.toFixed(2)} + 0.25×${res.speed.toFixed(2)}${pen} = ${res.score.toFixed(3)}`;
  }

  function select(id) {
    const node = MULE_EXPLORER_NODES[id];
    if (!node) return;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.muleNode === id)));
    out.desc.textContent = node.summary;
    senders.value = String(node.uniqueSenders);
    pass.value = String(Math.round(node.passThrough * 100));
    hold.value = String(node.medianHoldMinutes);
    render();
  }

  buttons.forEach((b) => b.addEventListener('click', () => select(b.dataset.muleNode)));
  [senders, pass, hold].forEach((el) =>
    el.addEventListener('input', () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      out.desc.textContent = 'Accounts with pass-through below 50% or fewer than 6 unique senders have their score halved.';
      render();
    })
  );

  select('X013');
}

function initCopyLinks() {
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      try {
        await navigator.clipboard.writeText((target.textContent || '').trim());
        btn.textContent = 'Copied';
        setTimeout(() => {
          btn.textContent = 'Copy';
        }, 1500);
      } catch {
        btn.textContent = 'Select';
        setTimeout(() => {
          btn.textContent = 'Copy';
        }, 1500);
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
  initTabs();
  initPaymentSim();
  initMessageSim();
  initMuleSim();
  initCopyLinks();
});
