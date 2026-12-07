"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import {
  isNavGroupActive,
  isNavItemActive,
  MY_JOURNEY_CTA,
  NAV_GROUPS,
} from "@/lib/navigation";
import styles from "./Navbar.module.css";

export default function Navbar() {
  const pathname = usePathname();
  const headerRef = useRef(null);
  const triggerRefs = useRef({});
  const closeTimerRef = useRef(null);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openMobileGroup, setOpenMobileGroup] = useState("fertility-journey");

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openGroup = (groupId) => {
    clearCloseTimer();
    setOpenDropdown(groupId);
  };

  const scheduleCloseGroup = (groupId) => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpenDropdown((prev) => (prev === groupId ? null : prev));
    }, 100);
  };

  const closeAll = () => {
    clearCloseTimer();
    setOpenDropdown(null);
    setIsMobileMenuOpen(false);
  };

  useEffect(() => () => clearCloseTimer(), []);

  // Close menus on outside pointer click or Escape key
  useEffect(() => {
    const handlePointerDown = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenDropdown(null);
        setIsMobileMenuOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (openDropdown) {
          const trigger = triggerRefs.current[openDropdown];
          setOpenDropdown(null);
          trigger?.focus();
        } else if (isMobileMenuOpen) {
          setIsMobileMenuOpen(false);
        }
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openDropdown, isMobileMenuOpen]);

  return (
    <header ref={headerRef} className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.logo} aria-label="SORA Fertility Home" onClick={closeAll}>
          <Image
            src="/sora-logo.png"
            alt="SORA Fertility"
            width={106}
            height={38}
            className={styles.logoImage}
            priority
          />
        </Link>

        <nav className={styles.nav} aria-label="Primary consumer navigation">
          {NAV_GROUPS.map((group) => {
            const isOpen = openDropdown === group.id;
            const isActive = isNavGroupActive(group, pathname);

            return (
              <div
                key={group.id}
                className={styles.dropdownContainer}
                onMouseEnter={() => openGroup(group.id)}
                onMouseLeave={() => scheduleCloseGroup(group.id)}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    setOpenDropdown((prev) => (prev === group.id ? null : prev));
                  }
                }}
              >
                <button
                  ref={(el) => {
                    triggerRefs.current[group.id] = el;
                  }}
                  type="button"
                  className={`${styles.navTrigger} ${isActive ? styles.navTriggerActive : ""}`}
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  aria-controls={`nav-menu-${group.id}`}
                  onClick={() => {
                    clearCloseTimer();
                    setOpenDropdown((prev) => (prev === group.id ? null : group.id));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      openGroup(group.id);
                    }
                  }}
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`}
                  />
                </button>

                {isOpen && (
                  <div className={styles.dropdownMenuWrap}>
                    <div
                      id={`nav-menu-${group.id}`}
                      role="menu"
                      className={styles.dropdownMenu}
                    >
                      {group.items.map((item) => {
                        const itemActive = isNavItemActive(item.href, pathname);
                        return (
                          <Link
                            key={`${group.id}-${item.href}`}
                            href={item.href}
                            role="menuitem"
                            className={`${styles.dropdownItem} ${itemActive ? styles.dropdownItemActive : ""}`}
                            onClick={closeAll}
                          >
                            <div className={styles.dropdownItemRow}>
                              <span>{item.label}</span>
                              {item.badge && (
                                <span className={styles.comingSoonBadge}>{item.badge}</span>
                              )}
                            </div>
                            {item.description && (
                              <span className={styles.dropdownItemDesc}>{item.description}</span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className={styles.desktopCta}>
          <Link
            href={MY_JOURNEY_CTA.href}
            className={`${styles.btnNavCta} ${
              pathname?.startsWith("/my-journey") ? styles.btnNavCtaActive : ""
            }`}
            onClick={closeAll}
          >
            {MY_JOURNEY_CTA.label}
          </Link>
        </div>

        <button
          type="button"
          className={styles.mobileMenuBtn}
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          aria-expanded={isMobileMenuOpen}
          aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
        >
          {isMobileMenuOpen ? (
            <X size={22} color="#242124" />
          ) : (
            <Menu size={22} color="#242124" />
          )}
        </button>
      </div>

      {isMobileMenuOpen && (
        <nav className={styles.mobileNav} aria-label="Mobile consumer navigation">
          {NAV_GROUPS.map((group) => {
            const expanded = openMobileGroup === group.id;
            const groupActive = isNavGroupActive(group, pathname);
            return (
              <div key={group.id} className={styles.mobileGroup}>
                <button
                  type="button"
                  className={`${styles.mobileGroupTrigger} ${
                    groupActive ? styles.mobileGroupTriggerActive : ""
                  }`}
                  aria-expanded={expanded}
                  onClick={() => setOpenMobileGroup((prev) => (prev === group.id ? null : group.id))}
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`${styles.chevron} ${expanded ? styles.chevronOpen : ""}`}
                  />
                </button>

                {expanded && (
                  <div className={styles.mobileSubList}>
                    {group.items.map((item) => {
                      const itemActive = isNavItemActive(item.href, pathname);
                      return (
                        <Link
                          key={`mobile-${group.id}-${item.href}`}
                          href={item.href}
                          className={`${styles.mobileSubLink} ${
                            itemActive ? styles.mobileSubLinkActive : ""
                          }`}
                          onClick={closeAll}
                        >
                          <span>{item.label}</span>
                          {item.badge && (
                            <span className={styles.comingSoonBadge}>{item.badge}</span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <div className={styles.mobileCtaWrapper}>
            <Link href={MY_JOURNEY_CTA.href} className={styles.btnNavCtaMobile} onClick={closeAll}>
              {MY_JOURNEY_CTA.label}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
