"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import styles from "./ClinicNavbar.module.css";

export default function ClinicNavbar({ onBookDemo }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const closeMobile = () => setIsMobileMenuOpen(false);

  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <div className={styles.brandGroup}>
          <Link href="/ivf-clinics" className={styles.logo} aria-label="SORA for IVF Clinics">
            <Image
              src="/sora-logo.png"
              alt="SORA Fertility"
              width={136}
              height={38}
              className={styles.logoImage}
              priority
            />
          </Link>
          <span className={styles.b2bBadge}>For IVF Clinics</span>
        </div>

        <nav className={styles.nav} aria-label="Clinic product navigation">
          <Link href="/ivf-clinics#features" className={styles.navLink}>
            Platform Features
          </Link>
          <Link href="/ivf-clinics#workflow" className={styles.navLink}>
            Clinical Workflow
          </Link>
          <Link href="/ivf-clinics#portal" className={styles.navLink}>
            Patient Engagement
          </Link>
          <Link href="/clinic/login" className={styles.navLink}>
            Clinic Login
          </Link>
          <Link href="/" className={styles.navLinkMuted}>
            Consumer Site
          </Link>
        </nav>

        <div className={styles.desktopCta}>
          <Link href="/clinic/login" className={styles.btnOutline}>
            Clinic Login
          </Link>
          {onBookDemo ? (
            <button type="button" className={styles.btnPrimary} onClick={onBookDemo}>
              Book a Demo
            </button>
          ) : (
            <Link href="/ivf-clinics#demo" className={styles.btnPrimary}>
              Book a Demo
            </Link>
          )}
        </div>

        <button
          type="button"
          className={styles.mobileMenuBtn}
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-expanded={isMobileMenuOpen}
          aria-label={isMobileMenuOpen ? "Close clinic menu" : "Open clinic menu"}
        >
          {isMobileMenuOpen ? <X size={24} color="#0f172a" /> : <Menu size={24} color="#0f172a" />}
        </button>
      </div>

      {isMobileMenuOpen && (
        <nav className={styles.mobileNav} aria-label="Mobile clinic navigation">
          <Link href="/ivf-clinics#features" className={styles.mobileNavLink} onClick={closeMobile}>
            Platform Features
          </Link>
          <Link href="/ivf-clinics#workflow" className={styles.mobileNavLink} onClick={closeMobile}>
            Clinical Workflow
          </Link>
          <Link href="/ivf-clinics#portal" className={styles.mobileNavLink} onClick={closeMobile}>
            Patient Engagement
          </Link>
          <Link href="/clinic/login" className={styles.mobileNavLink} onClick={closeMobile}>
            Clinic Login
          </Link>
          <Link href="/" className={styles.mobileNavLink} onClick={closeMobile}>
            Consumer Site
          </Link>
          <div className={styles.mobileCtaWrapper}>
            {onBookDemo ? (
              <button
                type="button"
                className={styles.btnPrimaryFull}
                onClick={() => {
                  closeMobile();
                  onBookDemo();
                }}
              >
                Book a Demo
              </button>
            ) : (
              <Link href="/ivf-clinics#demo" className={styles.btnPrimaryFull} onClick={closeMobile}>
                Book a Demo
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
