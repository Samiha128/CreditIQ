"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell from "../../components/Shell";
import { StatusPill } from "../../components/StatusChip";
import { ErrorBox, Loading } from "../../components/Loading";
import { api } from "../../lib/api";
import { money, pct, when } from "../../lib/format";

const PAGE = 10;

export default function History() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      api.applications({ q, status, limit: PAGE, offset: page * PAGE })
        .then((d) => { setData(d); setError(""); })
        .catch((e) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [q, status, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE)) : 1;

  return (
    <Shell title="Applications">
      <div className="toolbar">
        <input placeholder="Search by applicant name" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
          <option value="">All statuses</option>
          <option value="AUTO_APPROVED">Auto-approved</option>
          <option value="REFERRED">Referred</option>
        </select>
      </div>
      {error && <ErrorBox message={error} />}
      {!data && !error && <Loading />}
      {data && (data.items.length === 0 ? <div className="empty">No applications match.</div> : (
        <div className="tablewrap">
          <table>
            <thead><tr><th>Applicant</th><th>Loan</th><th>Status</th><th>Probability</th><th>When</th></tr></thead>
            <tbody>
              {data.items.map((r) => (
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
      ))}
      {data && (
        <div className="pager">
          <button className="b s" style={{ height: 34 }} disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page + 1} of {pages} · {data.total} applications</span>
          <button className="b s" style={{ height: 34 }} disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </Shell>
  );
}
