import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata(
    "/pcos-assessment/sample",
    "Sample PCOS Assessment Report | SORA Fertility",
    "Preview an example SORA PCOS Assessment report showing symptom pattern breakdown, contributing factors, and clinical discussion guidance."
  );
}

export default function SamplePcosReportLayout({ children }) {
  return children;
}
