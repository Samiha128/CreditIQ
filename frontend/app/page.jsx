import Link from "next/link";
import Logo from "../components/Logo";

export default function Landing() {
  return (
    <div className="landing">
      <div className="head">
        <Logo />
        <Link className="b s" href="/dashboard">Open the demo</Link>
      </div>
      <div className="hero">
        <div className="txt">
          <h2>Mortgage pre-screening you can explain.</h2>
          <p>
            CreditIQ scores a home-purchase application, auto-approves the clear cases and sends the rest to a loan
            officer. It never denies on its own, shows the reasons behind every score, and publishes how its decisions
            differ across groups.
          </p>
          <div className="btns">
            <Link className="b p" href="/applications/new">Try an application</Link>
            <Link className="b s" href="/model">See the fairness report</Link>
          </div>
          <p className="disc">Portfolio project · trained on public HMDA data (Georgia, 2022) · not for real lending decisions.</p>
        </div>
        <div className="panel">
          <span className="chip">Auto-approved</span>
          <div className="big2" style={{ marginTop: 14 }}>96.5%<small>threshold 92.2%</small></div>
          <div className="bar"><div className="fill" style={{ width: "96.5%" }} /><div className="th" style={{ left: "92.2%" }} /><div className="pt" style={{ left: "96.5%" }} /></div>
          <div className="scale"><span>0%</span><span>50%</span><span>100%</span></div>
        </div>
      </div>
      <div className="feats">
        <div className="feat"><h4>Explainable</h4><p>Every decision lists the factors that pushed the score up or down, computed with TreeSHAP.</p></div>
        <div className="feat"><h4>Human in the loop</h4><p>The model only auto-approves. Everything uncertain or outside policy goes to a loan officer, with a reason.</p></div>
        <div className="feat"><h4>Fairness reported</h4><p>Gaps by race, sex, ethnicity and age are measured on a held-out year, with confidence intervals and limits.</p></div>
      </div>
    </div>
  );
}
