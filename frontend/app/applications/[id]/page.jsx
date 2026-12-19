"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Shell from "../../../components/Shell";
import { StatusChip } from "../../../components/StatusChip";
import { ErrorBox, Loading } from "../../../components/Loading";
import { api } from "../../../lib/api";
import { money, money2, pct } from "../../../lib/format";

export default function Decision() {
  const { id } = useParams();
  const [app, setApp] = useState(null);
  const [fair, setFair] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.application(id).then(setApp).catch((e) => setError(e.message));
    api.model().then((m) => setFair(m.fairness)).catch(() => {});
  }, [id]);

  if (error) return <Shell title="Decision"><ErrorBox message={error} /><Link className="b s" href="/applications">Back to applications</Link></Shell>;
  if (!app) return <Shell title="Decision"><Loading /></Shell>;

  const referred = app.status === "REFERRED";
  const p = app.probability * 100;
  const maxImpact = Math.max(0.5, ...app.explanation.map((f) => Math.abs(f.impact)));
  const worst = fair?.confidence_intervals?.["Black or African American"];
  const checks = [
    ["Income at least $10,000", app.inputs.annual_income >= 10000],
    ["Loan-to-value at most 100%", app.derived.ltv <= 100],
    ["Debt-to-income at most 60%", app.derived.dti <= 60],
  ];

  return (
    <Shell title="Decision" action={<StatusChip status={app.status} />}>
      <div className="cols">
        <div className="l">
          {referred && app.policy_reasons.length > 0 && (
            <div className="reason"><b>Policy check failed.</b> {app.policy_reasons.join(". ")}. A loan officer will review this application.</div>
          )}
          <div className="sec">
            <h4>Approval probability vs auto-approval threshold</h4>
            <div className="big2">{pct(app.probability)}<small>threshold {pct(app.threshold)}</small></div>
            <div className="bar">
              <div className={`fill ${referred ? "rf" : ""}`} style={{ width: `${p}%` }} />
              <div className="th" style={{ left: `${app.threshold * 100}%` }}><span>Threshold {pct(app.threshold)}</span></div>
              <div className={`pt ${referred ? "rf" : ""}`} style={{ left: `${p}%` }} />
            </div>
            <div className="scale"><span>0%</span><span>50%</span><span>100%</span></div>
            <p className="mut" style={{ fontSize: 12.5, marginTop: 12, lineHeight: 1.6 }}>{app.message}.</p>
          </div>

          <div className="sec">
            <h4>Why this decision · top factors</h4>
            {app.explanation.map((f) => {
              const w = Math.min(50, (Math.abs(f.impact) / maxImpact) * 50);
              const pos = f.impact > 0;
              return (
                <div className="fx" key={f.label}>
                  <span className="n">{f.label}</span>
                  <div className="tr"><div className="v" style={{ left: pos ? "50%" : `${50 - w}%`, width: `${w}%`, background: pos ? "#2f5bff" : "#f08a4b" }} /></div>
                  <span className="num">{pos ? "+" : ""}{f.impact.toFixed(2)}</span>
                </div>
              );
            })}
            <p className="mut" style={{ fontSize: 11.5, marginTop: 6 }}>Blue pushes toward approval, orange toward referral (log-odds contribution, TreeSHAP).</p>
          </div>

          <div className="fair">
            <b>Fairness notice.</b> At the auto-approval threshold, some groups are referred to a loan officer more often than others
            {worst ? ` (2023 test: Black applicants ${worst[0]} points vs White applicants)` : ""}. Referral means review by a person, never a denial.{" "}
            <Link href="/model" style={{ textDecoration: "underline" }}>Read the full report</Link>.
          </div>

          <div className="btns" style={{ marginTop: 24 }}>
            <Link className="b s" href="/applications">View in history</Link>
            <Link className="b p" href="/applications/new">New application</Link>
          </div>
        </div>

        <aside className="card">
          <h3>Application</h3>
          <div className="k" style={{ marginTop: 0 }}>Applicant</div>
          <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>{app.applicant_name}</div>
          <div className="kv"><span>Loan amount</span><b>{money(app.loan_amount)}</b></div>
          <div className="kv"><span>Property value</span><b>{money(app.inputs.property_value)}</b></div>
          <div className="kv"><span>Est. monthly payment</span><b>{money2(app.derived.monthly_payment)}</b></div>
          <div className="kv"><span>Loan-to-value</span><b>{app.derived.ltv.toFixed(1)} %</b></div>
          <div className="kv"><span>Est. debt-to-income</span><b>{app.derived.dti.toFixed(1)} %</b></div>
          <h3 style={{ marginTop: 22 }}>Policy checks</h3>
          {checks.map(([label, ok]) => (
            <div key={label} className={`ck ${ok ? "" : "bad"}`}><span>{label}</span><i>{ok ? "✓" : "✗"}</i></div>
          ))}
          <div className="ck mut" style={{ fontSize: 11 }}><span>Model {app.model_version}</span><span /></div>
        </aside>
      </div>
    </Shell>
  );
}
