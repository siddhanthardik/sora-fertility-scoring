import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata(
    "/book-appointment",
    "Book a Fertility Consultation | SORA Fertility",
    "Request a priority fertility consultation with a verified SORA specialist to review your cycle history, assessments, and next steps."
  );
}

export default function BookAppointmentLayout({ children }) {
  return children;
}
