import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import { getSupabaseAnonClient } from "@/lib/consumer-auth";
import { getActiveMembershipPlans } from "@/lib/membership/service";
import { buildMetadata } from "@/lib/seo";
import styles from "../membership.module.css";

export async function generateMetadata() {
  return buildMetadata(
    "/membership/plans",
    "Membership Plans | SORA Fertility",
    "Compare SORA Free Account and SORA+ Membership plans, including cycle insights, appointment prep briefs, and member-only guides."
  );
}

export const dynamic = "force-dynamic";

const COMPARISON_ROWS = [
  { label: "Cycle Records & Daily Journal", featureKey: "basic_cycle", freeDefault: true, plusDefault: true },
  { label: "Medications & Document Vault", featureKey: "basic_journal", freeDefault: true, plusDefault: true },
  { label: "Free Planning Calculators", featureKey: "free_guides", freeDefault: true, plusDefault: true },
  { label: "Server-Verified Cycle Pattern Summaries", featureKey: "advanced_cycle_insights", freeDefault: false, plusDefault: true },
  { label: "Appointment Preparation Briefs", featureKey: "appointment_prep_summary", freeDefault: false, plusDefault: true },
  { label: "Member-Only Guides", featureKey: "member_learning_guides", freeDefault: false, plusDefault: true },
  { label: "Full JSON Data Export & Account Deletion", featureKey: "basic_profile", freeDefault: true, plusDefault: true },
];

export default async function MembershipPlansPage() {
  const anon = getSupabaseAnonClient();
  const plans = await getActiveMembershipPlans(anon);

  const freePlan = plans.find((p) => p.tier_code !== "premium") || null;
  const plusPlan = plans.find((p) => p.tier_code === "premium") || null;

  const freeFeatures = Array.isArray(freePlan?.access_rules?.features)
    ? freePlan.access_rules.features
    : null;
  const plusFeatures = Array.isArray(plusPlan?.access_rules?.features)
    ? plusPlan.access_rules.features
    : null;

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.main}>
        <section className={styles.plansHeroCentered}>
          <span className={styles.eyebrow}>Plans &amp; Access Rules</span>
          <h1 className={styles.title}>Compare SORA Membership Tiers</h1>
          <p className={styles.subtitle}>
            Plan entitlements are verified on the server for accuracy and security. Your personal health records always remain yours to export or delete at any time.
          </p>
          <div className={styles.actions}>
            <Link href="/membership" className={styles.secondaryBtn}>
              Back to Membership Overview
            </Link>
            <Link href="/my-journey/membership" className={styles.primaryBtn}>
              Go to My Journey Membership
            </Link>
          </div>
        </section>

        <section className={styles.matrixCard} aria-label="Membership entitlement comparison">
          <div className={styles.matrixTableWrap}>
            <table className={styles.matrixTable}>
              <thead>
                <tr>
                  <th>Feature / Entitlement</th>
                  <th>
                    {freePlan?.name || "SORA Free Account"}
                    <div style={{ fontSize: "0.78rem", fontWeight: 500, color: "#5c5658" }}>
                      {Number.isInteger(freePlan?.access_rules?.monthly_price_inr)
                        ? `₹${freePlan.access_rules.monthly_price_inr}/mo`
                        : "Free"}
                    </div>
                  </th>
                  <th className={styles.premiumCol}>
                    {plusPlan?.name || "SORA+ Membership"}
                    <div style={{ fontSize: "0.78rem", fontWeight: 500, color: "#7d293b" }}>
                      {Number.isInteger(plusPlan?.access_rules?.monthly_price_inr)
                        ? `₹${plusPlan.access_rules.monthly_price_inr}/mo`
                        : "Configured by SORA Operations"}
                      {Number.isInteger(plusPlan?.access_rules?.quarterly_price_inr)
                        ? ` • ₹${plusPlan.access_rules.quarterly_price_inr} / 3 months`
                        : ""}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => {
                  const inFree = freeFeatures ? freeFeatures.includes(row.featureKey) : row.freeDefault;
                  const inPlus = plusFeatures ? plusFeatures.includes(row.featureKey) : row.plusDefault;
                  return (
                    <tr key={row.label}>
                      <td><strong>{row.label}</strong></td>
                      <td>
                        {inFree ? (
                          <span className={styles.matrixIncluded}>
                            <CheckCircle2 size={15} color="#5e7c6b" aria-hidden="true" />
                            <span>Included in Free</span>
                          </span>
                        ) : (
                          <span className={styles.matrixNotIncluded}>— Not included</span>
                        )}
                      </td>
                      <td>
                        {inPlus ? (
                          <span className={styles.matrixIncluded}>
                            <CheckCircle2 size={15} color="#b85d6f" aria-hidden="true" />
                            <span>Included in SORA+</span>
                          </span>
                        ) : (
                          <span className={styles.matrixNotIncluded}>— Not included</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <div className={styles.matrixFooterActions}>
          <Link href="/my-account/register" className={styles.secondaryBtn}>
            Get Started Free
          </Link>
          <Link href="/my-journey/membership" className={styles.primaryBtn}>
            Open Member Workspace
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
