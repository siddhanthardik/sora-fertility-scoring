import "./globals.css";
import MarketingScripts from "./components/MarketingScripts";

export const metadata = {
  title: "SORA Fertility | Your Reproductive-Health Companion",
  description:
    "Understand your reproductive health, explore free fertility planning tools, and keep your personal fertility journey organised in one place.",
  keywords:
    "fertility journey, fertility assessment, PCOS assessment, ovulation calculator, period calculator, egg freezing planner, reproductive health companion",
  openGraph: {
    title: "SORA Fertility | Your Reproductive-Health Companion",
    description:
      "Free fertility planning tools, PCOS and fertility awareness assessments, and reproductive-health education.",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="icon" href="/sora-logo.png" sizes="any" />
      </head>
      <body>
        <MarketingScripts />
        {children}
      </body>
    </html>
  );
}
