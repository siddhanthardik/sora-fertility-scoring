"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, X } from "lucide-react";
import styles from "./Navbar.module.css";

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const closeMobile = () => setIsMobileMenuOpen(false);

  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.logo} aria-label="SORA Fertility Home">
          <Image
            src="/sora-logo.png"
            alt="SORA Fertility"
            width={148}
            height={42}
            className={styles.logoImage}
            priority
          />
        </Link>

        <nav className={styles.nav} aria-label="Primary consumer navigation">
          <div className={styles.dropdownContainer}>
            <Link href="/fertility-assessment" className={styles.navLink}>
              Fertility Journey <ChevronDown size={14} aria-hidden="true" />
            </Link>
            <div className={styles.dropdownMenu}>
              <Link href="/fertility-assessment" className={styles.dropdownItem}>
                Fertility Assessment
              </Link>
              <Link href="/sample-report" className={styles.dropdownItem}>
                Sample Fertility Report
              </Link>
              <Link href="/#personal-journey" className={styles.dropdownItem}>
                Personal Journey (Upcoming)
              </Link>
            </div>
          </div>

          <div className={styles.dropdownContainer}>
            <Link href="/pcos-assessment" className={styles.navLink}>
              PCOS <ChevronDown size={14} aria-hidden="true" />
            </Link>
            <div className={styles.dropdownMenu}>
              <Link href="/pcos-assessment" className={styles.dropdownItem}>
                PCOS Assessment
              </Link>
              <Link href="/pcos-assessment/sample" className={styles.dropdownItem}>
                Sample PCOS Report
              </Link>
            </div>
          </div>

          <div className={styles.dropdownContainer}>
            <Link href="/tools/egg-freezing-planner" className={styles.navLink}>
              Fertility Planning <ChevronDown size={14} aria-hidden="true" />
            </Link>
            <div className={styles.dropdownMenu}>
              <Link href="/tools/egg-freezing-planner" className={styles.dropdownItem}>
                Egg Freezing Planner
              </Link>
              <Link href="/tools/period-calculator" className={styles.dropdownItem}>
                Period Calculator
              </Link>
              <Link href="/tools/ovulation-calculator" className={styles.dropdownItem}>
                Ovulation Calculator
              </Link>
              <Link href="/tools/due-date-calculator" className={styles.dropdownItem}>
                Due Date Calculator
              </Link>
              <Link href="/tools/bmi-calculator" className={styles.dropdownItem}>
                BMI Calculator
              </Link>
            </div>
          </div>

          <Link href="/tools" className={styles.navLink}>
            Free Tools
          </Link>

          <Link href="/blog" className={styles.navLink}>
            Learn
          </Link>

          <Link href="/#membership" className={styles.navLink}>
            Guides &amp; Membership
          </Link>
        </nav>

        <div className={styles.desktopCta}>
          <Link href="/#personal-journey" className={styles.btnNavCta}>
            My Journey (Coming Soon)
          </Link>
        </div>

        <button
          type="button"
          className={styles.mobileMenuBtn}
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-expanded={isMobileMenuOpen}
          aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
        >
          {isMobileMenuOpen ? (
            <X size={24} color="#242124" />
          ) : (
            <Menu size={24} color="#242124" />
          )}
        </button>
      </div>

      {isMobileMenuOpen && (
        <nav className={styles.mobileNav} aria-label="Mobile consumer navigation">
          <Link href="/fertility-assessment" className={styles.mobileNavLink} onClick={closeMobile}>
            Fertility Journey
          </Link>
          <Link href="/pcos-assessment" className={styles.mobileNavLink} onClick={closeMobile}>
            PCOS
          </Link>
          <Link href="/tools/egg-freezing-planner" className={styles.mobileNavLink} onClick={closeMobile}>
            Fertility Planning
          </Link>
          <Link href="/tools" className={styles.mobileNavLink} onClick={closeMobile}>
            Free Tools
          </Link>
          <Link href="/blog" className={styles.mobileNavLink} onClick={closeMobile}>
            Learn
          </Link>
          <Link href="/#membership" className={styles.mobileNavLink} onClick={closeMobile}>
            Guides &amp; Membership
          </Link>
          <div className={styles.mobileCtaWrapper}>
            <Link href="/#personal-journey" className={styles.btnNavCtaMobile} onClick={closeMobile}>
              My Journey (Coming Soon)
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
