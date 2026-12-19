"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/applications/new", label: "New application" },
  { href: "/applications", label: "Applications" },
  { href: "/model", label: "Model & fairness" },
];

export default function Shell({ title, children, action, tag = true }) {
  const path = usePathname();
  const active = (href) =>
    href === "/applications" ? path === "/applications" || (/^\/applications\/(?!new)/.test(path)) : path === href;
  return (
    <div className="shell">
      <aside className="side">
        <Link href="/"><Logo /></Link>
        <nav className="nav">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={active(n.href) ? "on" : ""}>{n.label}</Link>
          ))}
        </nav>
        <div className="foot">
          Demo mode · educational data.<br />Not for real lending decisions.
        </div>
      </aside>
      <main className="main">
        {tag && <div className="tag">Loan officer · Demo</div>}
        {title && (
          <div className="top">
            <h1>{title}</h1>
            {action}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
