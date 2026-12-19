import math
import numpy as np
import pandas as pd

LEVELS = {
    "loan_type": ["Conventional", "FHA", "VA", "USDA", "Other"],
    "conforming_loan_limit": ["C", "NC", "Unknown"],
}
FEATURES = ["loan_amount", "income", "dti", "ltv", "property_value", "loan_term",
            "log_income", "loan_to_income", "has_coapplicant", "loan_type", "conforming_loan_limit"]

ASSUMED_RATE = 0.068            # فائدة ثابتة مفترضة (30 سنة)
TAX_INSURANCE_RATE = 0.015      # ضرائب وتأمين سنوي، نسبة من قيمة الدار
CONFORMING_LIMIT = 726_200      # حد القروض المعتاد (2023)


def monthly_payment(loan_amount, term_months, rate=ASSUMED_RATE):
    """القسط الشهري (أصل + فائدة) لقرض بفائدة ثابتة."""
    r = rate / 12
    return loan_amount * r / (1 - (1 + r) ** -term_months)


def estimated_dti(form):
    """نسبة الديون للدخل التقريبية = (الديون + السكن الجديد) / الدخل الشهري."""
    monthly_income = form["annual_income"] / 12
    housing = (monthly_payment(form["loan_amount"], form["loan_term"])
               + form["property_value"] * TAX_INSURANCE_RATE / 12)
    return 100 * (form["monthly_debts"] + housing) / monthly_income


def hmda_dti(dti):
    """نفس ترميز HMDA اللي تدرب عليه الموديل: فئات تحت 36 وفوق 49، وأرقام صحيحة بينهم."""
    if dti < 20:  return 15.0
    if dti < 30:  return 25.0
    if dti < 36:  return 33.0
    if dti < 50:  return float(math.floor(dti))
    if dti <= 60: return 55.0
    return 65.0


def application_to_frame(form):
    """الاستمارة ← جدول بسطر واحد بنفس ميزات التدريب وبنفس الترتيب."""
    income = form["annual_income"]
    row = {
        "loan_amount": float(form["loan_amount"]),
        "income": float(income),
        "dti": hmda_dti(estimated_dti(form)),
        "ltv": min(100 * form["loan_amount"] / form["property_value"], 150.0),
        "property_value": float(form["property_value"]),
        "loan_term": float(form["loan_term"]),
        "log_income": float(np.log1p(income)),
        "loan_to_income": min(form["loan_amount"] / income, 20.0),
        "has_coapplicant": int(form["has_coapplicant"]),
        "loan_type": form["loan_type"],
        "conforming_loan_limit": "C" if form["loan_amount"] <= CONFORMING_LIMIT else "NC",
    }
    df = pd.DataFrame([row])[FEATURES]
    for col, cats in LEVELS.items():
        df[col] = pd.Categorical(df[col], categories=cats)
    return df