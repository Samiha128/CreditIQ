import { STATUS } from "../lib/format";

export function StatusPill({ status }) {
  const s = STATUS[status] || STATUS.REFERRED;
  return <span className={`st ${s.cls}`}>{s.label}</span>;
}

export function StatusChip({ status }) {
  const s = STATUS[status] || STATUS.REFERRED;
  return <span className={`chip ${s.cls === "rf" ? "rf" : ""}`}>{s.label}</span>;
}
