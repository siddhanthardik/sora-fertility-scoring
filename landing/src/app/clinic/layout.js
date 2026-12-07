import ClinicShell from "./ClinicShell";

export const metadata = {
  title: "Clinic Portal | SORA Fertility",
  robots: { index: false, follow: false },
};

export default function ClinicDashboardLayout({ children }) {
  return <ClinicShell>{children}</ClinicShell>;
}
