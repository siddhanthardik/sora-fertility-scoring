import Link from "next/link";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { createConsumerAuthedClient, getConsumerSession, getSupabaseAnonClient } from "@/lib/consumer-auth";
import { getActiveMembershipPlans, getConsumerMembershipState } from "@/lib/membership/service";
import styles from "./membership.module.css";

export const metadata = {
  title: "SORA Membership | Private Fertility Journey & Member Guides",
  description:
    "Explore SORA Free Account and SORA+ Membership benefits, access rules, and private fertility journey tools.",
  alternates: {
    canonical: "https://www.sorafertility.com/membership",
  },
  robots: { index: true, follow: true },
};

export const dynamic = "force-dynamic";

export default async function MembershipOverviewPage() {
  const anon = getSupabaseAnonClient();
  const plans = await getActiveMembershipPlans(anon);

  const session = await getConsumerSession();
  let membershipState = null;
  if (session.user && session.accessToken) {
    const authed = createConsumerAuthedClient(session.accessToken);
    if (authed) {
      membershipState = await getConsumerMembershipState({
        client: authed,
        userId: session.user.id,
      });
    }
  }

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.main}>
        <section className={styles.hero}>
          <span className={styles.eyebrow}>SORA Membership</span>
          <h1 className={styles.title}>
            A calm, private space for your fertility journey — with expandable member insights
          </h1>
          <p className={styles.subtitle}>
            Every SORA account starts free with private cycle logging, daily check-ins, medication
            logs, document storage, and educational tools. SORA+ Membership unlocks server-verified
            cycle pattern summaries, appointment preparation briefs, and member-only guides.
          </p>
          <div className={styles.actions}>
            <Link href="/membership/plans" className={styles.primaryBtn}>
              Compare Plans &amp; Access Rules
            </Link>
            <Link
              href={session.user ? "/my-journey/membership" : "/my-account/register"}
              className={styles.secondaryBtn}
            >
              {session.user ? "View My Membership Status" : "Create Free Account"}
            </Link>
          </div>
        </section>

        {membershipState && (
          <section className={styles.statusBanner} aria-label="Your current membership status">
            <div>
              <strong>Your Current Status:</strong>{" "}
              <span style={{ textTransform: "capitalize" }}>
                {membershipState.access.effectiveStatus}
              </span>
              {membershipState.currentMembership?.expires_at && (
                <span style={{ marginLeft: 10, color: "#5c5155", fontSize: "0.9rem" }}>
                  (Expires: {membershipState.currentMembership.expires_at.slice(0, 10)})
                </span>
              )}
            </div>
            <Link href="/my-journey/membership" className={styles.secondaryBtn}>
              Open My Journey Membership
            </Link>
          </section>
        )}

        <section className={styles.grid} aria-label="Available membership tiers">
          {plans.map((plan) => {
            const isPremium = plan.tier_code === "premium";
            const benefits = Array.isArray(plan.benefits) ? plan.benefits : [];
            return (
              <article
                key={plan.slug}
                className={`${styles.card} ${isPremium ? styles.cardPremium : ""}`}
              >
                <div>
                  <span
                    className={`${styles.tierPill} ${isPremium ? styles.tierPillPremium : ""}`}
                  >
                    {plan.tier_code}
                  </span>
                  <h2 className={styles.cardTitle}>{plan.name}</h2>
                  <p className={styles.cardDesc}>{plan.description}</p>
                  <ul className={styles.benefitList}>
                    {benefits.map((b) => (
                      <li key={b} className={styles.benefitItem}>
                        <span aria-hidden="true">•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <Link
                    href={isPremium ? "/my-journey/membership" : "/my-account/register"}
                    className={isPremium ? styles.primaryBtn : styles.secondaryBtn}
                  >
                    {isPremium ? "Check Member Access" : "Start Free"}
                  </Link>
                </div>
              </article>
            );
          })}
        </section>

        <section className={styles.noteBox}>
          <strong>Transparent Staging Notice:</strong> Online subscription billing is deferred to the
          final release phase. During staging, SORA+ Membership access is granted and audited
          server-side by authorized SORA administrators, with all premium features enforced on the
          server.
        </section>
      </main>
      <Footer />
    </div>
  );
}
