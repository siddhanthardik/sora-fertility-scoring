export const NAV_GROUPS = [
  {
    id: "fertility-journey",
    label: "Fertility Journey",
    matchPrefixes: ["/fertility-assessment", "/my-journey/cycle"],
    items: [
      { label: "Fertility Assessment", href: "/fertility-assessment" },
      { label: "My Fertility Journey", href: "/my-journey" },
      { label: "Cycle Tracking", href: "/my-journey/cycle" },
    ],
  },
  {
    id: "pcos",
    label: "PCOS",
    matchPrefixes: ["/pcos-assessment"],
    items: [
      { label: "PCOS Assessment", href: "/pcos-assessment" },
    ],
  },
  {
    id: "free-tools",
    label: "Free Tools",
    matchPrefixes: ["/tools"],
    items: [
      { label: "All Tools", href: "/tools" },
      { label: "Period Calculator", href: "/tools/period-calculator" },
      { label: "Ovulation Calculator", href: "/tools/ovulation-calculator" },
      { label: "Due Date Calculator", href: "/tools/due-date-calculator" },
      { label: "Egg Freezing Planner", href: "/tools/egg-freezing-planner" },
      { label: "BMI Calculator", href: "/tools/bmi-calculator" },
    ],
  },
  {
    id: "learn",
    label: "Learn",
    matchPrefixes: ["/blog"],
    items: [
      { label: "Articles & Education", href: "/blog" },
    ],
  },
];

export const SHOP_NAV = {
  label: "Shop",
  href: "/products",
};

export const DIGITAL_STORE_NAV = SHOP_NAV;

export const MY_JOURNEY_CTA = {
  label: "My Journey",
  href: "/my-journey",
};

export function isNavItemActive(href, pathname) {
  if (!pathname || !href) return false;
  const cleanHref = href.split("?")[0];
  if (cleanHref === "/") return pathname === "/";
  return pathname === cleanHref || (cleanHref !== "/my-journey" && pathname.startsWith(`${cleanHref}/`));
}

export function isNavGroupActive(group, pathname) {
  if (!pathname || !group) return false;
  if (Array.isArray(group.matchPrefixes)) {
    if (group.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      return true;
    }
  }
  return group.items.some((item) => isNavItemActive(item.href, pathname));
}
