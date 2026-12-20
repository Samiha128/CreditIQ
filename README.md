---
title: CreditIQ API
emoji: 🏦
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# CreditIQ

Explainable, fairness-aware mortgage pre-screening. A model trained on public HMDA data (Georgia, home purchases)
auto-approves clear cases and refers everything else to a loan officer with the reasons. **It never denies on its own.**

- **Model:** monotonic XGBoost, trained on 2022, tested once on 2023 (ROC-AUC 0.789, 67% automation, 4.8% wrong auto-approvals).
- **Explanations:** TreeSHAP factors on every decision.
- **Fairness:** gaps by race, sex, ethnicity and age with confidence intervals, a fairness gate and documented limits.
- **Stack:** FastAPI + SQLAlchemy (SQLite locally, PostgreSQL in production) and Next.js.

Educational project. Not for real lending decisions.

## Run locally

```bash
# API (http://localhost:8000)
python -m venv .venv
.venv\Scripts\activate            # Windows
pip install -r requirements-api.txt
uvicorn src.api:app --reload

# Frontend (http://localhost:3000), in a second terminal
cd frontend
copy .env.example .env.local
npm install
npm run dev
```

Tests: `pytest tests`.

## Deploy

1. **Database:** create a free PostgreSQL project on Neon and copy its connection string.
2. **API:** create a Render web service from this repo (`render.yaml` is included). Set `DATABASE_URL` and `ALLOWED_ORIGINS` (your Vercel URL).
3. **Frontend:** import the repo on Vercel, set the root directory to `frontend` and `NEXT_PUBLIC_API_URL` to the Render URL.

## Demo mode

There is no login. Each browser gets an anonymous session id, so every visitor only sees their own applications.
The first visit is filled with 30 sample applications scored by the real model.

## Data

Raw HMDA files are not committed. See `notebooks/` and `src/data.py` for how to download and prepare them.
