"use client";
import { useEffect, useState } from "react";
import Shell from "../../components/Shell";
import { ErrorBox, Loading } from "../../components/Loading";
import { api } from "../../lib/api";
import { pct } from "../../lib/format";

const pts = (v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;

export default function ModelPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [attr, setAttr] = useState("derived_race");

  useEffect(() => { api.model().then(setData).catch((e) => setError(e.message)); }, []);

  if (error) return <Shell title="Model & fairness"><ErrorBox message={error} /></Shell>;
  if (!data) return <Shell title="Model & fairness"><Loading /></Shell>;

  const { card, fairness } = data;
  const t = card.test;
  const current = fairness.attributes[attr];

  return (
    <Shell title="Model & fairness">
      <p className="mut" style={{ maxWidth: 760, lineHeight: 1.65, marginTop: -10, marginBottom: 22 }}>
        {card.model_version} · trained on {card.trained_on}, tested once on {card.tested_on}. Policy: the model never denies. It
        auto-approves above a {pct(card.threshold)} probability and otherwise refers the application to a loan officer.
      </p>

      <div className="metrics kp">
        <div className="k4"><div className="t">ROC-AUC</div><div className="n">{t.roc_auc.toFixed(3)}</div><div className="d">How well it ranks approvals</div></div>
        <div className="k4"><div className="t">PR-AUC (denials)</div><div className="n">{t.pr_auc_denial.toFixed(3)}</div><div className="d">Base rate about 0.10</div></div>
        <div className="k4"><div className="t">Automation rate</div><div className="n">{pct(t.automation)}</div><div className="d">Share auto-approved</div></div>
        <div className="k4"><div className="t">Wrong auto-approvals</div><div className="n">{pct(t.wrong_auto_approval, 2)}</div><div className="d">Target at most 5%</div></div>
      </div>

      <div className="pn" style={{ marginBottom: 22 }}>
        <h4>How it works</h4>
        <ol style={{ paddingLeft: 18, fontSize: 13, lineHeight: 1.8, color: "#3a3f55" }}>
          <li>Policy rules run first (income, loan-to-value, debt-to-income). A broken rule refers the case with a reason.</li>
          <li>A monotonic XGBoost model scores the application. Higher debt or loan-to-value can only lower the score.</li>
          <li>Above the threshold the case is auto-approved. Anything else goes to a loan officer.</li>
          <li>TreeSHAP lists the factors behind every score.</li>
        </ol>
      </div>

      <div className="pn" style={{ marginBottom: 22 }}>
        <h4>Fairness on the {fairness.year} test year</h4>
        <p className="mut" style={{ fontSize: 12.5, lineHeight: 1.6, marginBottom: 14 }}>{fairness.note}</p>
        <div className="tabs">
          {Object.entries(fairness.attributes).map(([k, v]) => (
            <button key={k} className={attr === k ? "on" : ""} onClick={() => setAttr(k)}>{v.label}</button>
          ))}
        </div>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Group</th><th>Applications</th><th>Lenders approved</th><th>Model avg. probability</th><th>Auto-approved</th><th>Gap vs {current.reference} (pts)</th><th>Ratio</th></tr></thead>
            <tbody>
              {current.rows.map((r) => (
                <tr key={r.group}>
                  <td><b style={{ fontWeight: 600 }}>{r.group}</b></td>
                  <td>{r.n.toLocaleString("en-US")}</td>
                  <td>{pct(r.banks)}</td>
                  <td>{pct(r.model)}</td>
                  <td>{pct(r.auto)}</td>
                  <td style={{ color: r.auto_gap < -10 ? "#b4601c" : undefined, fontWeight: 600 }}>{r.group === current.reference ? "reference" : pts(r.auto_gap)}</td>
                  <td>{r.auto_ratio.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mut" style={{ fontSize: 11.5, marginTop: 12, lineHeight: 1.6 }}>
          Ratio below 0.80 is a warning sign under the four-fifths rule of thumb. It is shown for transparency, not as a legal finding.
          95% intervals for the largest gaps: {Object.entries(fairness.confidence_intervals).map(([g, [v, lo, hi]]) => `${g} ${pts(v)} [${lo}, ${hi}]`).join(" · ")}.
        </p>
      </div>

      <div className="g2">
        <div className="pn" style={{ flex: 1, minWidth: 280 }}>
          <h4>Fairness gate</h4>
          <div className="big2" style={{ fontSize: 26 }}>{fairness.gate.value.toFixed(3)}<small>limit {fairness.gate.limit.toFixed(2)}</small></div>
          <p style={{ marginTop: 10 }}><span className={`st ${fairness.gate.passed ? "ok" : "rf"}`}>{fairness.gate.passed ? "Passed" : "Failed"}</span></p>
          <p className="mut" style={{ fontSize: 12, lineHeight: 1.6, marginTop: 10 }}>{fairness.gate.metric}.</p>
        </div>
        <div className="pn" style={{ flex: 2, minWidth: 320 }}>
          <h4>Limitations</h4>
          <ul className="lim">{fairness.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      </div>
    </Shell>
  );
}
