import QuizWizard from "../components/QuizWizard";
import { getClinic } from "../lib/clinicRegistry";
import styles from "./widget.module.css";

export default async function WidgetPage({ searchParams }) {
  const resolvedSearchParams = await searchParams;
  const clinicId = resolvedSearchParams?.clinicId;
  const clinic = await getClinic(clinicId);

  const reportSettings = clinic?.reportSettings || {
    allowPremium: false,
    whiteLabel: false,
    customLogoUrl: null,
    forceReportType: "basic",
  };

  return (
    <main className={styles.pageShell}>
      <div className={styles.widgetCard}>
        <header className={styles.widgetHeader}>
          <div className={styles.clinicBrand}>
            {reportSettings.customLogoUrl ? (
              <img
                src={reportSettings.customLogoUrl}
                alt={clinic?.name || "Partner Fertility Clinic"}
                className={styles.clinicLogoImg}
              />
            ) : (
              <span className={styles.clinicIcon} aria-hidden="true">
                +
              </span>
            )}
            <span className={styles.clinicName}>
              {clinic?.name || "SORA Fertility Assessment"}
            </span>
          </div>
          <span className={styles.poweredBy}>
            Powered by <strong>SORA</strong>
          </span>
        </header>

        <div className={styles.wizardBody}>
          <QuizWizard
            clinicId={clinicId}
            reportSettings={reportSettings}
            inline={true}
          />
        </div>
      </div>
    </main>
  );
}
