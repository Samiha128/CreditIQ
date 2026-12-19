import os
import tempfile

os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(tempfile.mkdtemp(), "test.db")

from fastapi.testclient import TestClient  # noqa: E402

from src.api import app  # noqa: E402

H = {"X-Session-Id": "test-session-0001"}
STRONG = {"applicant_name": "Strong", "loan_amount": 250000, "property_value": 400000, "annual_income": 150000,
          "monthly_debts": 300, "loan_term": 360, "loan_type": "Conventional", "has_coapplicant": True}
WEAK = {"applicant_name": "Weak", "loan_amount": 380000, "property_value": 400000, "annual_income": 60000,
        "monthly_debts": 1500, "loan_term": 360, "loan_type": "FHA", "has_coapplicant": False}


def client():
    return TestClient(app)


def test_health_and_model():
    with client() as c:
        assert c.get("/health").json() == {"status": "healthy"}
        info = c.get("/model").json()
        assert info["card"]["threshold"] == 0.922
        assert "derived_race" in info["fairness"]["attributes"]


def test_requires_session_header():
    with client() as c:
        assert c.get("/applications").status_code == 400
        assert c.post("/predict", json=STRONG).status_code == 400


def test_strong_is_auto_approved_and_saved():
    with client() as c:
        r = c.post("/predict", json=STRONG, headers=H).json()
        assert r["status"] == "AUTO_APPROVED"
        assert r["probability"] > 0.922
        assert r["derived"]["monthly_payment"] == 1629.81
        assert len(r["explanation"]) == 4
        got = c.get(f"/applications/{r['id']}", headers=H).json()
        assert got["applicant_name"] == "Strong"


def test_weak_is_referred_with_policy_reason():
    with client() as c:
        r = c.post("/predict", json=WEAK, headers=H).json()
        assert r["status"] == "REFERRED"
        assert any("debt-to-income" in x for x in r["policy_reasons"])


def test_validation_errors():
    with client() as c:
        assert c.post("/predict", json={**STRONG, "loan_term": 10}, headers=H).status_code == 422
        assert c.post("/predict", json={**STRONG, "loan_type": "Mortgage"}, headers=H).status_code == 422


def test_history_is_private_per_visitor():
    with client() as c:
        r = c.post("/predict", json=STRONG, headers=H).json()
        other = {"X-Session-Id": "other-visitor-9999"}
        assert c.get(f"/applications/{r['id']}", headers=other).status_code == 404
        assert c.get("/applications", headers=other).json()["total"] == 0


def test_seed_stats_and_filters():
    with client() as c:
        h = {"X-Session-Id": "seed-visitor-12345"}
        assert c.post("/demo/seed", headers=h).json()["created"] == 30
        assert c.post("/demo/seed", headers=h).json()["created"] == 0
        s = c.get("/stats", headers=h).json()
        assert s["total"] == 30 and len(s["per_day"]) == 14
        approved = c.get("/applications?status=AUTO_APPROVED", headers=h).json()
        assert approved["total"] == s["auto_approved"]
        assert c.get("/applications?q=Applicant 1", headers=h).json()["total"] >= 1
