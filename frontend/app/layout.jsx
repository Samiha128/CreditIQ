import "./globals.css";

export const metadata = {
  title: "CreditIQ · Explainable mortgage decisions",
  description: "Portfolio project: an explainable, fairness-aware mortgage pre-screening tool trained on HMDA data.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
