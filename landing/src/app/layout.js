import "./globals.css";
import MarketingScripts from "./components/MarketingScripts";

export const metadata = {
  metadataBase: new URL("https://www.sorafertility.com"),
  title: "SORA Fertility | Your Reproductive-Health Companion",
  description:
    "Understand your reproductive health, explore free fertility planning tools, and keep your personal fertility journey organised in one place.",
  keywords:
    "fertility journey, fertility assessment, PCOS assessment, ovulation calculator, period calculator, egg freezing planner, reproductive health companion",
  openGraph: {
    title: "SORA Fertility | Your Reproductive-Health Companion",
    description:
      "Free fertility planning tools, PCOS and fertility awareness assessments, and reproductive-health education.",
    url: "https://www.sorafertility.com",
    siteName: "SORA Fertility",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SORA Fertility | Your Reproductive-Health Companion",
    description:
      "Free fertility planning tools, PCOS and fertility awareness assessments, and reproductive-health education.",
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
