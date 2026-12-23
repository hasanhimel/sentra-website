# sentra-website

Static website for [Sentra](https://github.com/hasanhimel/sentra), an open-source pre-payment risk engine that checks a mobile-money payment before confirmation and decides **allow**, **warn**, or **hold** with plain reasons in বাংলা and English.

## What's inside

- **Zero-dependency static site**: semantic HTML5 (`index.html`), vanilla CSS (`css/styles.css`, self-hosted Familjen Grotesk in `css/font.css` with `css/OFL.txt`, responsive popover nav in `css/menu.css` and `js/menu.js`), and modular ES JavaScript (`js/sentra-sim.js`, `js/main.js`).
- **Lead decision specimen**: shows the real API hold output from Sentra's README example (`৳15,000` to `X013`, risk `0.905`, 60-minute hold) in a generic wallet mock-up (not any provider's app).
- **Client-side simulations**:
  - Interactive payment risk simulator running Sentra's exact noisy-OR weights and log-scale amount unusualness formula (`sentra/risk.py`).
  - Bangla / Banglish / English message signal checker running all 8 named regex signals plus the safe OTP warning guard (`sentra/messages.py` signal-only mode).
  - Mule-ring scorer running the fan-in, pass-through, and speed formula (`sentra/graph.py`) with a simulated ring vs. busy-shop contrast.
- **Reference & setup**: all 7 risk weights, 8 named message signals, local synthetic test results (clearly marked as synthetic and not production accuracy), 6 FastAPI endpoints, copyable `uv`, Docker, `cURL`, Swift, and Kotlin snippets, privacy limits, and roadmap sourced strictly from [`hasanhimel/sentra`](https://github.com/hasanhimel/sentra).
- **Installed design skills**: `.agents/skills/` contains `design-taste-frontend`, `impeccable`, and `web-design-guidelines` with their upstream licence files (excluded from Vercel static deploys via `.vercelignore`).

## Run locally

Any static HTTP server works. Since Sentra uses Python:

```bash
python3 -m http.server 4173
```

Then open <http://127.0.0.1:4173> in your browser (or run `npx serve -l 4173 .`).
