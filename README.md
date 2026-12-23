# sentra-website

Minimal static website for [Sentra](https://github.com/hasanhimel/sentra), which checks a mobile-money payment before confirmation and decides **allow**, **warn**, or **hold** with plain reasons in বাংলা and English.

## Pages

- `index.html` — Single-screen minimal landing page.
- `how-it-works.html` — How the three modules work, local synthetic test results, and current prototype limits.
- `simulation.html` — Client-side browser simulation of Sentra's noisy-OR risk rules, 8 named message signals, and mule score.
- `api.html` — FastAPI endpoints, `uv` / Docker quick start, and cURL / Swift / Kotlin snippets.

## Run locally

```bash
python3 -m http.server 4173
```

Open <http://127.0.0.1:4173> in your browser.
