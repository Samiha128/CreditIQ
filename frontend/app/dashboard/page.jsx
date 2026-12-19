"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell from "../../components/Shell";
import { StatusPill } from "../../components/StatusChip";
import { ErrorBox, Loading } from "../../components/Loading";
import { api } from "../../lib/api";
import { money, pct, when } from "../../lib/format";

function Bars({ data }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const w = 400, h = 120, gap = w / data.length, bw = gap - 10;
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Applications per day">
      {data.map((d, i) => {
        const bh = (d.count / max) * 98;
        return (
          <rect key={d.date} x={i * gap + 4} y={104 - bh} width={bw} height={Math.max(bh, 2)} rx="5"
            fill={i === data.length - 1 ? "#2f5bff" : "#b9c6ff"}><title>{`${d.date}: ${d.count}`}</title></rect>
        );
      })}
      <line x1="0" y1="105" x2={w} y2="105" stroke="#dcdfe8" />
    </svg>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        let s = await api.stats();
        if (s.total === 0) {
          await api.seed(); // first visit: fill the demo with realistic applications
          s = await api.stats();
        }
        setStats(s);
      } catch (e) {
        setError(e.message);
      }
    })();
  }, []);

  const action = <Link className="b p" style={{ position: "absolute", right: 42, top: 28, height: 38 }} href="/applications/new">New application</Link>;

  return (
    <Shell title="Dashboard" tag={false} action={action}>
      {error && <ErrorBox message={error} />}
      {!stats && !error && <Loading />}
      {stats && (
        <>
          <div className="kp">
            <div className="k4"><div className="t">Applications (last {stats.days} days)</div><div className="n">{stats.total}</div><div className="d">Demo data</div></div>
            <div className="k4"><div className="t">Auto-approved</div><div className="n">{pct(stats.auto_rate, 0)}</div><div className="d">Model target: 67% (2023 test)</div></div>
            <div className="k4"><div className="t">Referred to an officer</div><div className="n">{pct(1 - stats.auto_rate, 0)}</div><div className="d">Reviewed by a person</div></div>
            <div className="k4"><div className="t">Average approval probability</div><div className="n">{pct(stats.avg_probability)}</div><div className="d">Threshold {pct(stats.threshold)}</div></div>
          </div>
          <div className="g2">
            <div className="pn" style={{ flex: 1.25, minWidth: 300 }}><h4>Applications per day</h4><Bars data={stats.per_day} /></div>
            <div className="pn" style={{ flex: 1, minWidth: 260 }}>
              <h4>Decision split</h4>
              <div className="split">
                <span style={{ width: `${stats.auto_rate * 100}%`, background: "#2f5bff" }} />
                <span style={{ width: `${(1 - stats.auto_rate) * 100}%`, background: "#f0a46b" }} />
              </div>
              <div className="lg">
                <span><i style={{ background: "#2f5bff" }} />Auto-approved {pct(stats.auto_rate, 0)}</span>
                <span><i style={{ background: "#f0a46b" }} />Referred {pct(1 - stats.auto_rate, 0)}</span>
              </div>
              <p className="mut" style={{ marginTop: 18, fontSize: 12, lineHeight: 1.6 }}>The model never denies. A referred application is reviewed by a loan officer.</p>
            </div>
          </div>
          <div className="pn">
            <h4>Recent decisions</h4>
            <div className="tablewrap">
              <table>
                <thead><tr><th>Applicant</th><th>Loan</th><th>Status</th><th>Probability</th><th>When</th></tr></thead>
                <tbody>
                  {stats.recent.map((r) => (
                    <tr key={r.id} className="click" onClick={() => router.push(`/applications/${r.id}`)}>
                      <td><b style={{ fontWeight: 600 }}>{r.applicant_name}</b></td>
                      <td>{money(r.loan_amount)}</td>
                      <td><StatusPill status={r.status} /></td>
                      <td>{pct(r.probability)}</td>
                      <td className="mut">{when(r.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </Shell>
  );
}
