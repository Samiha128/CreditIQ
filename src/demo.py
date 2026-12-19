"""Realistic demo applications used to fill the dashboard in the public demo (scored by the real model)."""
import datetime as dt

import numpy as np

LOAN_TYPES = ["Conventional", "FHA", "VA", "USDA"]
LOAN_TYPE_P = [0.63, 0.21, 0.14, 0.02]
TERMS = [360, 180, 240, 300]
TERM_P = [0.85, 0.08, 0.05, 0.02]


def random_forms(n=30, seed=7):
    rng = np.random.default_rng(seed)
    forms = []
    for i in range(n):
        loan = float(np.clip(rng.lognormal(12.55, 0.45), 80_000, 750_000))
        ltv = float(rng.uniform(0.5, 0.97))
        lti = float(rng.uniform(1.5, 5.0))
        income = float(np.clip(loan / lti, 25_000, 600_000))
        forms.append({
            "applicant_name": f"Demo Applicant {i + 1}",
            "loan_amount": round(loan, -3),
            "property_value": round(loan / ltv, -3),
            "annual_income": round(income, -3),
            "monthly_debts": round(float(income / 12 * rng.uniform(0.0, 0.15)), -1),
            "loan_term": int(rng.choice(TERMS, p=TERM_P)),
            "loan_type": str(rng.choice(LOAN_TYPES, p=LOAN_TYPE_P)),
            "has_coapplicant": bool(rng.random() < 0.36),
        })
    return forms


def spread_dates(n, days=14, seed=7):
    """Timestamps spread over the last `days` days, newest first."""
    rng = np.random.default_rng(seed + 1)
    now = dt.datetime.now(dt.timezone.utc)
    offsets = sorted(rng.uniform(0, days * 24 * 60, n))
    return [now - dt.timedelta(minutes=float(m)) for m in offsets]
