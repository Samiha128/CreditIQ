const BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

// Demo mode: every browser gets an anonymous id, so each visitor only sees their own applications.
export function sessionId() {
  if (typeof window === "undefined") return "";
  let id = window.localStorage.getItem("creditiq_session");
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem("creditiq_session", id);
  }
  return id;
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", "X-Session-Id": sessionId(), ...(options.headers || {}) },
    });
  } catch {
    throw new Error("Cannot reach the CreditIQ API. Is the server running?");
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") detail = body.detail;
      else if (Array.isArray(body.detail)) detail = body.detail.map((d) => d.msg).join("; ");
    } catch {}
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  stats: () => request("/stats?days=14"),
  seed: () => request("/demo/seed", { method: "POST" }),
  predict: (form) => request("/predict", { method: "POST", body: JSON.stringify(form) }),
  application: (id) => request(`/applications/${id}`),
  applications: ({ q = "", status = "", limit = 10, offset = 0 } = {}) => {
    const p = new URLSearchParams({ limit, offset });
    if (q) p.set("q", q);
    if (status) p.set("status", status);
    return request(`/applications?${p}`);
  },
  model: () => request("/model"),
};
