"""CreditIQ API: scores a mortgage application, explains the decision and keeps a history.

Pipeline: policy rules -> XGBoost score -> auto-approve above the threshold, otherwise refer to a
loan officer. The model never denies.
"""
import datetime as dt
import json
import os
import re
from contextlib import asynccontextmanager
from typing import Literal, Optional

import xgboost as xgb
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import func, or_
from sqlalchemy.orm import Session
from xgboost import XGBClassifier

from src.db import Application, get_db, init_db, utcnow
from src.demo import random_forms, spread_dates
from src.serving import FEATURES, application_to_frame, estimated_dti, monthly_payment

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_APPLICATIONS_PER_VISITOR = 300

# ---------- model, card and fairness report are loaded once ----------
model = XGBClassifier()
model.load_model(os.path.join(ROOT, "models", "creditiq_v1.json"))


def _load(name):
    with open(os.path.join(ROOT, "models", name), encoding="utf-8") as f:
        return json.load(f)


CARD = _load("creditiq_v1_card.json")
FAIRNESS = _load("creditiq_v1_fairness.json")
THRESHOLD = CARD["threshold"]

LABELS = {
    "dti": "Debt-to-income ratio", "ltv": "Loan-to-value ratio",
    "property_value": "Property value", "loan_amount": "Loan amount",
    "loan_type": "Loan type", "loan_to_income": "Loan relative to income",
    "has_coapplicant": "Co-applicant", "income": "Household income",
    "log_income": "Household income", "loan_term": "Loan term",
    "conforming_loan_limit": "Conforming loan limit",
}

@asynccontextmanager
async def lifespan(_app):
    init_db()
    yield


app = FastAPI(title="CreditIQ API", version="1.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip().rstrip("/") for o in
                   os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


# ---------- who is calling (demo mode: anonymous visitor id) ----------
SESSION_RE = re.compile(r"^[A-Za-z0-9-]{8,64}$")


def owner_id(x_session_id: Optional[str] = Header(default=None)) -> str:
    if not x_session_id or not SESSION_RE.match(x_session_id):
        raise HTTPException(status_code=400, detail="Missing or invalid X-Session-Id header")
    return x_session_id


# ---------- request schema ----------
class LoanApplication(BaseModel):
    applicant_name: str = Field(min_length=2, max_length=100)
    loan_amount: float = Field(gt=0, le=10_000_000)
    property_value: float = Field(gt=0, le=20_000_000)
    annual_income: float = Field(gt=0, le=10_000_000)
    monthly_debts: float = Field(ge=0, le=1_000_000)
    loan_term: int = Field(ge=60, le=480)                    # months
    loan_type: Literal["Conventional", "FHA", "VA", "USDA"]
    has_coapplicant: bool


# ---------- decision logic ----------
def policy_reasons(form, dti, ltv):
    """Lending-policy rules. A broken rule refers the application to an officer; it never denies."""
    reasons = []
    if form["annual_income"] < 10_000:
        reasons.append("Household income is below the minimum of $10,000 a year")
    if ltv > 100:
        reasons.append(f"Loan-to-value {ltv:.1f}% exceeds 100% (the loan is larger than the property)")
    if dti > 60:
        reasons.append(f"Estimated debt-to-income {dti:.1f}% exceeds 60%")
    return reasons


def explain(X, top_n=4):
    """Largest contributions to this decision (TreeSHAP, in log-odds)."""
    dm = xgb.DMatrix(X, enable_categorical=True)
    contribs = model.get_booster().predict(dm, pred_contribs=True)[0][:-1]
    by_label = {}
    for name, value in zip(FEATURES, contribs):
        by_label[LABELS[name]] = by_label.get(LABELS[name], 0.0) + float(value)
    factors = [{"label": k, "impact": round(v, 3), "direction": "positive" if v > 0 else "negative"}
               for k, v in by_label.items() if abs(v) >= 1e-3]
    factors.sort(key=lambda f: abs(f["impact"]), reverse=True)
    return factors[:top_n]


def decide(form: dict) -> dict:
    dti = estimated_dti(form)
    ltv = 100 * form["loan_amount"] / form["property_value"]
    derived = {"dti": round(dti, 1), "ltv": round(ltv, 1),
               "monthly_payment": round(monthly_payment(form["loan_amount"], form["loan_term"]), 2)}
    X = application_to_frame(form)
    probability = float(model.predict_proba(X)[0, 1])
    reasons = policy_reasons(form, dti, ltv)

    if reasons:
        status = "REFERRED"
        message = "Outside lending policy: referred to a loan officer"
    elif probability >= THRESHOLD:
        status, message = "AUTO_APPROVED", "Meets the auto-approval threshold"
    else:
        status = "REFERRED"
        message = (f"Approval probability {probability:.1%} is below the {THRESHOLD:.1%} "
                   "auto-approval threshold: a loan officer will review")
    return {"status": status, "message": message, "policy_reasons": reasons,
            "probability": round(probability, 4), "derived": derived, "explanation": explain(X)}


def iso(ts):
    if ts is None:
        return None
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=dt.timezone.utc)
    return ts.isoformat()


def serialize(row: Application, full=True):
    out = {
        "id": row.id, "created_at": iso(row.created_at), "applicant_name": row.applicant_name,
        "loan_amount": row.loan_amount, "status": row.status, "probability": row.probability,
        "model_version": row.model_version, "threshold": THRESHOLD,
    }
    if full:
        out.update({"message": row.message, "inputs": row.inputs, "derived": row.derived,
                    "explanation": row.explanation, "policy_reasons": row.policy_reasons})
    return out


def save(db: Session, owner: str, form: dict, result: dict, created_at=None) -> Application:
    row = Application(
        owner_id=owner, applicant_name=form["applicant_name"], loan_amount=form["loan_amount"],
        status=result["status"], probability=result["probability"], message=result["message"],
        model_version=CARD["model_version"], inputs=form, derived=result["derived"],
        explanation=result["explanation"], policy_reasons=result["policy_reasons"],
        created_at=created_at or utcnow())
    db.add(row)
    db.commit()
    return row


# ---------- routes ----------
@app.get("/health")
def health():
    return {"status": "healthy"}


@app.get("/model")
def model_info():
    """Model card plus the 2023 fairness report."""
    return {"card": CARD, "fairness": FAIRNESS}


@app.post("/predict")
def predict(application: LoanApplication, owner: str = Depends(owner_id), db: Session = Depends(get_db)):
    count = db.query(func.count(Application.id)).filter(Application.owner_id == owner).scalar()
    if count >= MAX_APPLICATIONS_PER_VISITOR:
        raise HTTPException(status_code=429, detail="Demo limit reached for this visitor")
    form = application.model_dump()
    result = decide(form)
    row = save(db, owner, form, result)
    return {**serialize(row), "model_version": CARD["model_version"]}


@app.get("/applications")
def list_applications(owner: str = Depends(owner_id), db: Session = Depends(get_db),
                      status: Optional[Literal["AUTO_APPROVED", "REFERRED"]] = None,
                      q: Optional[str] = Query(default=None, max_length=100),
                      limit: int = Query(default=20, ge=1, le=100), offset: int = Query(default=0, ge=0)):
    query = db.query(Application).filter(Application.owner_id == owner)
    if status:
        query = query.filter(Application.status == status)
    if q:
        query = query.filter(or_(Application.applicant_name.ilike(f"%{q}%")))
    total = query.count()
    rows = query.order_by(Application.created_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "items": [serialize(r, full=False) for r in rows]}


@app.get("/applications/{application_id}")
def get_application(application_id: str, owner: str = Depends(owner_id), db: Session = Depends(get_db)):
    row = db.query(Application).filter(Application.id == application_id,
                                       Application.owner_id == owner).first()
    if not row:
        raise HTTPException(status_code=404, detail="Application not found")
    return serialize(row)


@app.get("/stats")
def stats(owner: str = Depends(owner_id), db: Session = Depends(get_db), days: int = 14):
    since = utcnow() - dt.timedelta(days=days)
    rows = (db.query(Application).filter(Application.owner_id == owner, Application.created_at >= since)
            .order_by(Application.created_at.desc()).all())
    total = len(rows)
    approved = sum(r.status == "AUTO_APPROVED" for r in rows)
    per_day = {}
    for i in range(days):
        day = (utcnow() - dt.timedelta(days=days - 1 - i)).date().isoformat()
        per_day[day] = 0
    for r in rows:
        key = (r.created_at if r.created_at.tzinfo else r.created_at.replace(tzinfo=dt.timezone.utc)).date().isoformat()
        if key in per_day:
            per_day[key] += 1
    return {
        "days": days, "total": total, "auto_approved": approved, "referred": total - approved,
        "auto_rate": round(approved / total, 4) if total else 0.0,
        "avg_probability": round(sum(r.probability for r in rows) / total, 4) if total else 0.0,
        "threshold": THRESHOLD, "per_day": [{"date": d, "count": c} for d, c in per_day.items()],
        "recent": [serialize(r, full=False) for r in rows[:5]],
    }


@app.post("/demo/seed")
def seed_demo(owner: str = Depends(owner_id), db: Session = Depends(get_db)):
    """Fill an empty visitor history with realistic demo applications scored by the real model."""
    existing = db.query(func.count(Application.id)).filter(Application.owner_id == owner).scalar()
    if existing:
        return {"created": 0}
    forms = random_forms(30)
    for form, when in zip(forms, spread_dates(len(forms))):
        save(db, owner, form, decide(form), created_at=when)
    return {"created": len(forms)}
