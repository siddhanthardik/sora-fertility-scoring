"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import {
  isNavGroupActive,
  isNavItemActive,
  MY_JOURNEY_CTA,
  NAV_GROUPS,
  SHOP_NAV,
} from "@/lib/navigation";
import { useDigitalCart } from "@/lib/commerce/cart";
import StoreCartDrawer from "@/components/StoreCartDrawer";
import styles from "./Navbar.module.css";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const headerRef = useRef(null);
  const triggerRefs = useRef({});
  const closeTimerRef = useRef(null);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openMobileGroup, setOpenMobileGroup] = useState("fertility-journey");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cartOpen, setCartOpen] = useState(false);

  const cart = useDigitalCart();
  const cartCount = cart.hydrated ? cart.items.length : 0;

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
    setSearchOpen(false);
  };

  useEffect(() => () => clearCloseTimer(), []);

  useEffect(() => {
    const handlePointerDown = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenDropdown(null);
        setIsMobileMenuOpen(false);
        setSearchOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (searchOpen) {
          setSearchOpen(false);
        } else if (openDropdown) {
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
  }, [openDropdown, isMobileMenuOpen, searchOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    closeAll();
    if (q) {
      router.push(`/products?q=${encodeURIComponent(q)}`);
    } else {
      router.push("/products");
    }
  };

  const storeActive = isNavItemActive(SHOP_NAV.href, pathname);

  return (
    <>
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
                              {item.label}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <Link
              href={SHOP_NAV.href}
              className={`${styles.navDirectLink} ${storeActive ? styles.navTriggerActive : ""}`}
              onClick={closeAll}
            >
              {SHOP_NAV.label}
            </Link>
          </nav>

          <div className={styles.desktopUtilities}>
            <div className={styles.searchWrap}>
              <button
                type="button"
                className={styles.iconBtn}
                aria-label="Search Shop"
                aria-expanded={searchOpen}
                onClick={() => setSearchOpen((prev) => !prev)}
              >
                <Search size={18} aria-hidden="true" />
              </button>

              {searchOpen && (
                <form onSubmit={handleSearchSubmit} className={styles.searchPopover} role="search">
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search guides, PCOS, IVF..."
                    aria-label="Search digital guides"
                    autoFocus
                    className={styles.searchPopoverInput}
                  />
                  <button type="submit" className={styles.searchPopoverBtn}>
                    Go
                  </button>
                </form>
              )}
            </div>

            <Link
              href="/my-account/login"
              className={styles.iconBtn}
              aria-label="Account sign in"
              onClick={closeAll}
            >
              <User size={18} aria-hidden="true" />
            </Link>

            <button
              type="button"
              className={styles.cartIconBtn}
              aria-label={`Shopping cart with ${cartCount} item${cartCount === 1 ? "" : "s"}`}
              onClick={() => {
                closeAll();
                setCartOpen(true);
              }}
            >
              <ShoppingBag size={18} aria-hidden="true" />
              <span className={styles.cartBadge}>{cartCount}</span>
            </button>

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

          <div className={styles.mobileUtilities}>
            <button
              type="button"
              className={styles.cartIconBtn}
              aria-label={`Shopping cart with ${cartCount} item${cartCount === 1 ? "" : "s"}`}
              onClick={() => {
                closeAll();
                setCartOpen(true);
              }}
            >
              <ShoppingBag size={18} aria-hidden="true" />
              <span className={styles.cartBadge}>{cartCount}</span>
            </button>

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
                            {item.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            <Link
              href={SHOP_NAV.href}
              className={`${styles.mobileDirectLink} ${storeActive ? styles.mobileGroupTriggerActive : ""}`}
              onClick={closeAll}
            >
              {SHOP_NAV.label}
            </Link>

            <Link href="/my-account/login" className={styles.mobileDirectLink} onClick={closeAll}>
              Account Sign In
            </Link>

            <div className={styles.mobileCtaWrapper}>
              <Link href={MY_JOURNEY_CTA.href} className={styles.btnNavCtaMobile} onClick={closeAll}>
                {MY_JOURNEY_CTA.label}
              </Link>
            </div>
          </nav>
        )}
      </header>

      <StoreCartDrawer open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} />
    </>
  );
}
