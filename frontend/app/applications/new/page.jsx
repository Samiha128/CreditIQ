"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Shell from "../../../components/Shell";
import Art from "../../../components/Art";
import { ErrorBox } from "../../../components/Loading";
import { api } from "../../../lib/api";
import { money, money2 } from "../../../lib/format";
import { estimates } from "../../../lib/mortgage";

const STEPS = ["Borrower", "Loan", "Property", "Income & debts", "Review"];
const TERMS = [[120, "10 years"], [180, "15 years"], [240, "20 years"], [300, "25 years"], [360, "30 years"], [480, "40 years"]];

const EMPTY = {
  applicant_name: "", loan_amount: "", loan_term: 360, loan_type: "Conventional",
  property_value: "", annual_income: "", monthly_debts: "0", has_coapplicant: false,
};

function validate(step, f) {
  const e = {};
  const pos = (k, label) => { if (!(Number(f[k]) > 0)) e[k] = `${label} must be greater than 0`; };
  if (step === 0 && f.applicant_name.trim().length < 2) e.applicant_name = "Enter the applicant's name";
  if (step === 1) pos("loan_amount", "Loan amount");
  if (step === 2) pos("property_value", "Property value");
  if (step === 3) {
    pos("annual_income", "Annual income");
    if (f.monthly_debts === "" || Number(f.monthly_debts) < 0) e.monthly_debts = "Enter 0 or more";
  }
  return e;
}

function Money({ k, label, unit, form, set, errors }) {
  return (
    <div className="f">
      <label htmlFor={k}>{label}</label>
      <div className="unit">
        <input id={k} type="number" min="0" inputMode="decimal" value={form[k]} onChange={(e) => set(k, e.target.value)} />
        <span>{unit}</span>
      </div>
      {errors[k] && <div className="err">{errors[k]}</div>}
    </div>
  );
}

export default function NewApplication() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const est = estimates(form);
  const termLabel = TERMS.find((t) => t[0] === Number(form.loan_term))?.[1] || "";

  const next = () => {
    const e = validate(step, form);
    setErrors(e);
    if (Object.keys(e).length === 0) setStep(step + 1);
  };

  const submit = async () => {
    setBusy(true);
    setApiError("");
    try {
      const res = await api.predict({
        applicant_name: form.applicant_name.trim(),
        loan_amount: Number(form.loan_amount),
        property_value: Number(form.property_value),
        annual_income: Number(form.annual_income),
        monthly_debts: Number(form.monthly_debts),
        loan_term: Number(form.loan_term),
        loan_type: form.loan_type,
        has_coapplicant: form.has_coapplicant,
      });
      router.push(`/applications/${res.id}`);
    } catch (e) {
      setApiError(e.message);
      setBusy(false);
    }
  };

  const dots = STEPS.flatMap((_, i) => {
    const cls = i < step ? "done" : i === step ? "cur" : "";
    const d = <span key={`d${i}`} className={`dot ${cls}`} />;
    return i === 0 ? [d] : [<span key={`l${i}`} className={`ln ${i <= step ? "done" : ""}`} />, d];
  });

  return (
    <Shell title="New application" action={<div className="steps" aria-label={`Step ${step + 1} of ${STEPS.length}`}>{dots}</div>}>
      <div className="cols">
        <div className="form">
          <div className="sub">Step {step + 1} of {STEPS.length} · {STEPS[step]}</div>

          {step === 0 && (
            <div className="row"><div className="f">
              <label htmlFor="name">Applicant full name</label>
              <input id="name" value={form.applicant_name} onChange={(e) => set("applicant_name", e.target.value)} placeholder="e.g. Jane Smith" />
              {errors.applicant_name && <div className="err">{errors.applicant_name}</div>}
            </div></div>
          )}

          {step === 1 && (
            <>
              <div className="row">
                <Money k="loan_amount" label="Loan amount" unit="USD" form={form} set={set} errors={errors} />
              </div>
              <div className="row">
                <div className="f"><label htmlFor="term">Loan term</label>
                  <select id="term" value={form.loan_term} onChange={(e) => set("loan_term", Number(e.target.value))}>
                    {TERMS.map(([m, l]) => <option key={m} value={m}>{l}</option>)}
                  </select></div>
                <div className="f"><label htmlFor="type">Loan type</label>
                  <select id="type" value={form.loan_type} onChange={(e) => set("loan_type", e.target.value)}>
                    {["Conventional", "FHA", "VA", "USDA"].map((t) => <option key={t}>{t}</option>)}
                  </select></div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="row"><Money k="property_value" label="Property value (purchase price or appraisal)" unit="USD" form={form} set={set} errors={errors} /></div>
              <div className="note">The property must be a single-family home or a 1–4 unit building used as the borrower's primary residence. The model was trained on first-lien home purchases only.</div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="row">
                <Money k="annual_income" label="Household annual income (before tax)" unit="/ year" form={form} set={set} errors={errors} />
                <Money k="monthly_debts" label="Monthly debt payments" unit="/ month" form={form} set={set} errors={errors} />
              </div>
              <div className="note">Debt payments are the applicant's existing obligations (car, cards, student loans). The estimated debt-to-income ratio also includes the new housing cost, using an assumed 6.8% rate and 1.5% yearly tax and insurance.</div>
              <div className="lab">Is there a co-applicant?</div>
              <button type="button" className="tg" onClick={() => set("has_coapplicant", !form.has_coapplicant)} aria-pressed={form.has_coapplicant}>
                <span className={`sw ${form.has_coapplicant ? "on" : ""}`} />
                {form.has_coapplicant ? "Yes, there is a co-applicant" : "No co-applicant"}
              </button>
            </>
          )}

          {step === 4 && (
            <>
              <div className="pn" style={{ marginBottom: 18 }}>
                {[
                  ["Applicant", form.applicant_name], ["Loan amount", money(Number(form.loan_amount))],
                  ["Term and type", `${termLabel} · ${form.loan_type}`], ["Property value", money(Number(form.property_value))],
                  ["Annual income", money(Number(form.annual_income))], ["Monthly debts", money(Number(form.monthly_debts))],
                  ["Co-applicant", form.has_coapplicant ? "Yes" : "No"],
                ].map(([k, v], i) => (
                  <div key={k} className="kv" style={i === 0 ? { borderTop: 0, marginTop: 0 } : {}}><span>{k}</span><b>{v}</b></div>
                ))}
              </div>
              {apiError && <ErrorBox message={apiError} />}
            </>
          )}

          <div className="legal">By clicking Continue, I confirm that the information provided is current and accurate.</div>
          <div className="btns">
            {step > 0 && <button className="b s" onClick={() => { setErrors({}); setStep(step - 1); }} disabled={busy}>Previous step</button>}
            {step < 4 && <button className="b p" onClick={next}>Continue</button>}
            {step === 4 && <button className="b p" onClick={submit} disabled={busy}>{busy ? "Scoring…" : "Get decision"}</button>}
          </div>
        </div>

        <aside className="card">
          <Art />
          <h3>Loan summary</h3>
          <div className="k">Loan amount</div>
          <div className="big">{form.loan_amount ? money(Number(form.loan_amount)) : "—"}</div>
          <div className="kv"><span>Property value</span><b>{form.property_value ? money(Number(form.property_value)) : "—"}</b></div>
          <div className="kv"><span>Term</span><b>{termLabel} · {form.loan_type}</b></div>
          <div className="kv"><span>Est. monthly payment</span><b>{form.loan_amount ? money2(est.payment) : "—"}</b></div>
          <div className="kv"><span>Loan-to-value</span><b>{est.ltv != null && form.loan_amount ? `${est.ltv.toFixed(1)} %` : "—"}</b></div>
          <div className="kv"><span>Est. debt-to-income</span><b>{est.dti != null && form.loan_amount && form.property_value ? `${est.dti.toFixed(1)} %` : "—"}</b></div>
        </aside>
      </div>
    </Shell>
  );
}
