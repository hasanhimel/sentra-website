/**
 * Client-side simulation of Sentra's core formulas.
 *
 * Ports the exact thresholds, noisy-OR risk math, 8 named message signals
 * (signal-only mode, equivalent to MessageDetector(None) in sentra/messages.py),
 * and mule scoring formula from https://github.com/hasanhimel/sentra.
 *
 * Note: The Python API additionally blends a trained TF-IDF char n-gram
 * logistic regression model (60% model, 40% signals). This browser module
 * runs rules and regex signals only and is labeled as a simulation.
 */

export const WARN_AT = 0.35;
export const HOLD_AT = 0.70;
export const COOLING_OFF_MINUTES = 60;

export const SIGNALS = [
  {
    code: 'SENT_BY_MISTAKE',
    weight: 0.55,
    pattern: /ভুল\s*(করে|ে)|ভুলে|\b(vul|bhul|vhul)\s*(kore|e)\b|by mistake|wrongly sent/i,
    reason_en: 'Claims money was sent to you by mistake',
    reason_bn: 'ভুল করে টাকা পাঠানোর দাবি করছে',
  },
  {
    code: 'ASKS_RETURN',
    weight: 0.35,
    pattern: /ফেরত|\bferot\b|send it back|return (the )?(extra )?(amount|money)/i,
    reason_en: 'Asks you to send money back',
    reason_bn: 'টাকা ফেরত পাঠাতে বলছে',
  },
  {
    code: 'ASKS_SECRET',
    weight: 0.75,
    pattern: /পিন|\bpin\b|\botp\b|কোড\s*(বলুন|দিন|পাঠান)|verification code|code\s*(ta|bolen|amake)/i,
    reason_en: 'Asks for your PIN or one-time code',
    reason_bn: 'আপনার পিন বা OTP কোড চাইছে',
  },
  {
    code: 'ACCOUNT_THREAT',
    weight: 0.45,
    pattern: /বন্ধ হয়ে যাবে|ব্লক|\bblock(ed)?\b|suspen(d|sion)|\bkyc\b/i,
    reason_en: 'Threatens to block or close your account',
    reason_bn: 'একাউন্ট বন্ধ বা ব্লক করার ভয় দেখাচ্ছে',
  },
  {
    code: 'PRIZE_FEE',
    weight: 0.55,
    pattern: /লটারি|জিতেছেন|\bjitechen\b|\bwon\b|congratulations|অভিনন্দন|\bovinondon\b|processing fee|প্রসেসিং ফি|registration fee|রেজিস্ট্রেশন ফি/i,
    reason_en: 'Promises a prize or job but asks for a fee first',
    reason_bn: 'পুরস্কার বা চাকরির কথা বলে আগে টাকা চাইছে',
  },
  {
    code: 'GUARANTEED_PROFIT',
    weight: 0.5,
    pattern: /profit guaranteed|guaranteed|ঘরে বসে|earn tk \d+ daily|দিনে \d+ টাকা আয়/i,
    reason_en: 'Promises easy or guaranteed income',
    reason_bn: 'সহজ বা নিশ্চিত আয়ের লোভ দেখাচ্ছে',
  },
  {
    code: 'URGENCY_SECRECY',
    weight: 0.35,
    pattern: /তাড়াতাড়ি|\burgent(ly)?\b|emergency|বিপদে|kauke bolo na|কাউকে বলো না|new number/i,
    reason_en: 'Creates panic or asks you to keep it secret',
    reason_bn: 'তাড়াহুড়া বা গোপন রাখার চাপ দিচ্ছে',
  },
  {
    code: 'IMPERSONATION',
    weight: 0.4,
    pattern: /এজেন্ট বলছি|agent bolchi|customer care theke|our officer|কাস্টমার কেয়ার/i,
    reason_en: 'Pretends to be an agent or company staff',
    reason_bn: 'এজেন্ট বা কোম্পানির কর্মী সেজে কথা বলছে',
  },
];

// Matches sentra/messages.py _SAFE_SECRET_CONTEXT
const SAFE_SECRET_CONTEXT =
  /do not share|don'?t share|never share|never ask|(বলবেন|দেবেন|দিবেন|শেয়ার করবেন) না|কখনো .{0,20}চায় না|(share|bolben|diben|deben) (korben |koiren )?na\b|kokhono .{0,20}chay na/i;

export function findSignals(text) {
  const input = String(text || '').trim();
  if (!input) {
    return { signals: [], safeContextTriggered: false };
  }
  const rawMatches = SIGNALS.filter((s) => s.pattern.test(input));
  const safeContextTriggered = SAFE_SECRET_CONTEXT.test(input);
  const signals = safeContextTriggered
    ? rawMatches.filter((s) => s.code !== 'ASKS_SECRET')
    : rawMatches;
  return { signals, safeContextTriggered };
}

export function scoreMessageSignalsOnly(text) {
  const { signals, safeContextTriggered } = findSignals(text);
  let prob = 1.0;
  for (const s of signals) {
    prob *= 1.0 - s.weight;
  }
  const scamProbability = roundTo(1.0 - prob, 4);
  return {
    scam_probability: scamProbability,
    is_scam: scamProbability >= 0.5,
    safe_context_triggered: safeContextTriggered,
    signals: signals.map((s) => ({
      code: s.code,
      weight: s.weight,
      reason_en: s.reason_en,
      reason_bn: s.reason_bn,
    })),
  };
}

/**
 * Exact log-scale unusualness from sentra/risk.py _amount_unusualness.
 */
export function amountUnusualness(amount, pastAmounts) {
  if (!pastAmounts || pastAmounts.length < 3 || amount <= 0) {
    return 0.0;
  }
  const logs = pastAmounts.map((a) => Math.log1p(a));
  const mean = logs.reduce((acc, x) => acc + x, 0) / logs.length;
  const variance = logs.reduce((acc, x) => acc + (x - mean) ** 2, 0) / logs.length;
  const sd = Math.sqrt(variance) || 0.25;
  const z = (Math.log1p(amount) - mean) / sd;
  return Math.max(0.0, Math.min((z - 1.5) / 2.5, 1.0));
}

/**
 * Exact noisy-OR assessment from sentra/risk.py RiskEngine.assess.
 */
export function assessPayment({
  amount = 1000,
  newRecipient = true,
  onCall = false,
  pastAmounts = [500, 700, 600, 800],
  usePastBaseline = true,
  reports = 0,
  recipientAccountAgeDays = null,
  muleScore = 0,
  promptMessage = '',
}) {
  const reasons = [];

  if (newRecipient) {
    reasons.push({
      code: 'NEW_RECIPIENT',
      weight: 0.15,
      en: 'You have never sent money to this number',
      bn: 'এই নম্বরে আগে কখনো টাকা পাঠাননি',
    });
  }

  if (onCall) {
    const w = newRecipient ? 0.45 : 0.2;
    reasons.push({
      code: 'ON_CALL',
      weight: w,
      en: 'You are on a phone call right now',
      bn: 'আপনি এখন ফোন কলে আছেন',
    });
  }

  if (usePastBaseline) {
    const unusual = amountUnusualness(amount, pastAmounts);
    if (unusual > 0) {
      reasons.push({
        code: 'UNUSUAL_AMOUNT',
        weight: 0.35 * unusual,
        en: 'This amount is much higher than you usually send',
        bn: 'আপনি সাধারণত এত বেশি টাকা পাঠান না',
      });
    }
  }

  if (reports > 0) {
    const w = Math.min(0.3 + 0.12 * reports, 0.9);
    reasons.push({
      code: 'REPORTED',
      weight: w,
      en: `This number was reported as a scam ${reports} time(s)`,
      bn: `এই নম্বরটি ${reports} বার প্রতারক হিসেবে রিপোর্ট করা হয়েছে`,
    });
  }

  if (recipientAccountAgeDays !== null && recipientAccountAgeDays !== '' && Number(recipientAccountAgeDays) < 30) {
    reasons.push({
      code: 'NEW_ACCOUNT',
      weight: 0.2,
      en: 'The receiving account was opened recently',
      bn: 'প্রাপকের একাউন্টটি সম্প্রতি খোলা হয়েছে',
    });
  }

  if (muleScore >= 0.4) {
    reasons.push({
      code: 'MULE_PATTERN',
      weight: 0.6 * muleScore,
      en: 'This account receives money from many strangers and moves it out fast',
      bn: 'এই একাউন্ট অনেক অপরিচিত মানুষের কাছ থেকে টাকা নিয়ে দ্রুত সরিয়ে ফেলে',
    });
  }

  if (promptMessage && promptMessage.trim().length > 0) {
    const verdict = scoreMessageSignalsOnly(promptMessage);
    if (verdict.scam_probability >= 0.5) {
      const detail = verdict.signals[0] || null;
      reasons.push({
        code: 'SCAM_MESSAGE',
        weight: 0.6 * verdict.scam_probability,
        en:
          'The message asking for this payment looks like a scam' +
          (detail ? `: ${detail.reason_en.toLowerCase()}` : ''),
        bn:
          'যে মেসেজের কারণে টাকা পাঠাচ্ছেন সেটি প্রতারণার মতো' +
          (detail ? `: ${detail.reason_bn}` : ''),
      });
    }
  }

  let survival = 1.0;
  for (const r of reasons) {
    survival *= 1.0 - r.weight;
  }
  const risk = 1.0 - survival;
  reasons.sort((a, b) => b.weight - a.weight);

  let action = 'allow';
  let coolingOff = 0;
  if (risk >= HOLD_AT) {
    action = 'hold';
    coolingOff = COOLING_OFF_MINUTES;
  } else if (risk >= WARN_AT) {
    action = 'warn';
  }

  return {
    action,
    risk: roundTo(risk, 3),
    cooling_off_minutes: coolingOff,
    reasons: reasons.map((r) => ({
      code: r.code,
      weight: roundTo(r.weight, 3),
      en: r.en,
      bn: r.bn,
    })),
  };
}

/**
 * Exact mule scoring formula from sentra/graph.py score_accounts.
 */
export function scoreMuleAccount({
  uniqueSenders = 14,
  passThrough = 0.97,
  medianHoldMinutes = 12,
  fanInRef = 12,
  fastMinutes = 60.0,
  minSenders = 6,
}) {
  const fanIn = Math.min(uniqueSenders / fanInRef, 1.0);
  const clampedPassThrough = Math.max(0.0, Math.min(passThrough, 1.0));
  const speed =
    medianHoldMinutes === null
      ? 0.0
      : Math.max(0.0, 1.0 - medianHoldMinutes / (fastMinutes * 4));

  let score = fanIn * 0.45 + clampedPassThrough * 0.3 + speed * 0.25;
  const penalties = [];
  if (clampedPassThrough < 0.5) {
    score *= 0.5;
    penalties.push('pass_through < 0.50 (×0.5)');
  }
  if (uniqueSenders < minSenders) {
    score *= 0.5;
    penalties.push(`unique_senders < ${minSenders} (×0.5)`);
  }

  return {
    score: roundTo(score, 3),
    flagged: score >= 0.6,
    fan_in: roundTo(fanIn, 3),
    pass_through: roundTo(clampedPassThrough, 3),
    speed: roundTo(speed, 3),
    penalties,
  };
}

// Synthetic presets pulled directly from sentra/synth_messages.py and README.md
export const MESSAGE_PRESETS = [
  {
    id: 'mistake-bn',
    label: 'Sent by mistake (বাংলা)',
    text: 'ভাই, ভুল করে আপনার নাম্বারে ১৫০০০ টাকা চলে গেছে। দয়া করে 01999999999 নাম্বারে ফেরত দিন।',
  },
  {
    id: 'otp-banglish',
    label: 'Account block + OTP (Banglish)',
    text: 'Apnar account block hoye jabe. OTP code ta amake bolen, ami customer care theke bolchi 01711111111',
  },
  {
    id: 'prize-en',
    label: 'Prize processing fee (English)',
    text: 'Congratulations! You won Tk 50000 in the Eid campaign. Pay Tk 500 processing fee to 01811111111 to claim.',
  },
  {
    id: 'safe-otp-bn',
    label: 'Genuine provider OTP warning (বাংলা)',
    text: 'আপনার OTP 482910। এই কোড কাউকে বলবেন না, কোম্পানির কর্মীকেও না।',
  },
  {
    id: 'safe-otp-en',
    label: 'Genuine provider OTP warning (English)',
    text: 'Your OTP is 123456. Do not share this code with anyone, including our staff.',
  },
  {
    id: 'normal-bn',
    label: 'Normal family message (বাংলা)',
    text: 'আম্মু, 2000 টাকা পাঠালাম, বাজার করে নিও।',
  },
];

// Simulated accounts for the Mule-Ring Explorer (modeled on sentra/simulate.py & docs/assets/mule-rings.svg)
export const MULE_EXPLORER_NODES = {
  X013: {
    id: 'X013',
    role: 'Layer-1 Mule Account (Simulated)',
    kind: 'mule',
    uniqueSenders: 16,
    passThrough: 0.97,
    medianHoldMinutes: 11,
    summary:
      'Receives person-to-person transfers from many unrelated senders and forwards ~97% to collector C01 within minutes. Crosses the 0.60 mule threshold.',
  },
  C01: {
    id: 'C01',
    role: 'Ring Collector (Simulated)',
    kind: 'collector',
    uniqueSenders: 4,
    passThrough: 1.0,
    medianHoldMinutes: 45,
    summary:
      'Receives at least 80% of its incoming money from flagged mule accounts (X010–X013) and splits cash-outs across agents. Grouped into the ring via _collectors().',
  },
  M012: {
    id: 'M012',
    role: 'Busy Shop (Simulated Contrast)',
    kind: 'shop',
    uniqueSenders: 22,
    passThrough: 0.18,
    medianHoldMinutes: 360,
    summary:
      'High fan-in from many customers, but keeps most of its balance (pass-through < 0.50 halves the score). Not flagged as a mule.',
  },
};

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
