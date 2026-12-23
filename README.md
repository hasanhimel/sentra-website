# sentra-website

Static website for [Sentra](https://github.com/hasanhimel/sentra), an open-source pre-payment risk engine that checks a mobile-money payment before confirmation and decides **allow**, **warn**, or **hold** with plain reasons in বাংলা and English.

## What's inside

- **Zero-dependency static site**: semantic HTML5 (`index.html`), vanilla CSS (`css/styles.css`), and modular ES JavaScript (`js/sentra-sim.js`, `js/main.js`).
- **Generic wallet decision preview**: interactive `allow`, `warn`, and `hold` states matching Sentra's README example and thresholds (`0.35` / `0.70`, 60-minute cooling-off).
- **Client-side simulation workbench**:
  - Payment risk simulator running Sentra's exact noisy-OR weights and log-scale amount unusualness formula (`sentra/risk.py`).
  - Bangla / Banglish / English message signal checker running all 8 named regex signals plus the safe OTP warning guard (`sentra/messages.py` signal-only mode).
  - Mule-ring scorer running the fan-in, pass-through, and speed formula (`sentra/graph.py`) with a simulated ring vs. busy-shop contrast.
- **Architecture, local synthetic results, API reference, client snippets (cURL, Swift, Kotlin), quick start (`uv` & Docker), and roadmap** — sourced strictly from [`hasanhimel/sentra`](https://github.com/hasanhimel/sentra).

## Run locally

Any static file server works. Since Sentra uses Python, the quickest way is:

```bash
python3 -m http.server 4173
```

Then open <http://127.0.0.1:4173> in your browser.

Or with Node.js:

```bash
npx serve -l 4173 .
```
