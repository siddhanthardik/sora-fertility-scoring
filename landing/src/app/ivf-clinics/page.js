import ClientIvfClinics from "./ClientIvfClinics";
import { buildMetadata, getStructuredData } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata(
    "/ivf-clinics",
    "SORA for IVF Clinics | Fertility Clinic CRM & Patient Intake",
    "Clinic-focused lead management, embeddable fertility assessment integration, cycle workflow coordination, and reporting for IVF and reproductive-health practices."
  );
}

export default async function IvfClinicsPage() {
  const jsonLd = await getStructuredData("/ivf-clinics");

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      <ClientIvfClinics />
    </>
  );
}
