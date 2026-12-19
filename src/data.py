import numpy as np
import pandas as pd

LEVELS = {
    "loan_type": ["Conventional", "FHA", "VA", "USDA", "Other"],
    "conforming_loan_limit": ["C", "NC", "Unknown"],
}
LOAN_TYPES = {"1": "Conventional", "2": "FHA", "3": "VA", "4": "USDA"}
NUM_COLS = ["loan_amount", "income", "dti", "ltv", "property_value",
            "loan_term", "log_income", "loan_to_income", "has_coapplicant"]
CAT_COLS = ["loan_type", "conforming_loan_limit"]
FEATURES = NUM_COLS + CAT_COLS
FAIR_COLS = ["derived_sex", "derived_race", "derived_ethnicity", "applicant_age"]


def to_number(s):
    return pd.to_numeric(s.where(~s.isin(["NA", "Exempt", ""])), errors="coerce")


def parse_dti(v):
    bands = {"<20%": 15.0, "20%-<30%": 25.0, "30%-<36%": 33.0, "50%-60%": 55.0, ">60%": 65.0}
    if v in bands:
        return bands[v]
    try:
        n = float(v)
    except ValueError:
        return np.nan
    return n if 36 <= n <= 49 else np.nan


def load_raw(path):
    return pd.read_csv(path, dtype=str, keep_default_na=False, low_memory=False)


def build_table(raw):
    """كتاخد الملف الخام (نصوص) وكترجع: جدول الميزات، وجدول العدالة."""
    # --- الفلاتر ---
    d = raw[(raw["debt_to_income_ratio"] != "Exempt") & (raw["applicant_credit_score_type"] != "1111")]
    d = d[d["lien_status"] == "1"]
    d = d[d["occupancy_type"] == "1"]
    d = d[d["business_or_commercial_purpose"] == "2"]
    d = d[(d["reverse_mortgage"] == "2") & (d["open-end_line_of_credit"] == "2")]
    d = d[d["derived_dwelling_category"] == "Single Family (1-4 Units):Site-Built"].copy()

    # --- الميزات ---
    t = pd.DataFrame(index=d.index)
    t["approved"] = d["action_taken"].isin(["1", "2"]).astype(int)
    t["loan_amount"] = to_number(d["loan_amount"])
    income = to_number(d["income"]) * 1000                 # كان بالآلاف
    t["income"] = income.where(income > 0)
    t["dti"] = d["debt_to_income_ratio"].map(parse_dti)
    t["ltv"] = to_number(d["loan_to_value_ratio"]).clip(upper=150)
    t["property_value"] = to_number(d["property_value"])
    t["loan_term"] = to_number(d["loan_term"])
    t["log_income"] = np.log1p(t["income"])
    t["loan_to_income"] = (t["loan_amount"] / t["income"]).clip(upper=20)
    t["has_coapplicant"] = (d["co-applicant_sex"] != "5").astype(int)
    t["loan_type"] = d["loan_type"].map(LOAN_TYPES).fillna("Other")
    t["conforming_loan_limit"] = d["conforming_loan_limit"].where(
        d["conforming_loan_limit"].isin(["C", "NC"]), "Unknown")
    for col, cats in LEVELS.items():                       # قوائم ثابتة
        t[col] = pd.Categorical(t[col], categories=cats)

    return t, d[FAIR_COLS].copy()