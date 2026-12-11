import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata(
    "/sample-report",
    "Sample Fertility Report | SORA Fertility",
    "Preview a sample SORA fertility awareness report showing how cycle history, medical flags, and next-step questions are organised."
  );
}

export default function SampleReportLayout({ children }) {
  return <>{children}</>;
}
