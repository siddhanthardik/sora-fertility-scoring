export const metadata = {
  title: "Sample Fertility Report | SORA Fertility",
  description:
    "Preview a sample SORA fertility awareness report showing how cycle history, medical flags, and next-step questions are organised.",
  alternates: {
    canonical: "https://www.sorafertility.com/sample-report",
  },
  robots: { index: true, follow: true },
};

export default function SampleReportLayout({ children }) {
  return <>{children}</>;
}
