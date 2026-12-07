export const NAV_GROUPS = [
  {
    id: "fertility-journey",
    label: "Fertility Journey",
    matchPrefixes: ["/fertility-assessment", "/sample-report", "/my-journey/cycle"],
    items: [
      { label: "My Fertility Journey", href: "/my-journey", description: "Private dashboard & health log" },
      { label: "Cycle Tracking", href: "/my-journey/cycle", description: "Log period dates & cycle history" },
      { label: "Fertility Assessment", href: "/fertility-assessment", description: "Structured awareness check" },
      { label: "Understanding Fertility", href: "/sample-report", description: "Explore sample report insights" },
    ],
  },
  {
    id: "pcos",
    label: "PCOS",
    matchPrefixes: ["/pcos-assessment"],
    items: [
      { label: "PCOS Assessment", href: "/pcos-assessment", description: "Evidence-aligned symptom check" },
      { label: "PCOS & Hormonal Health", href: "/pcos-assessment/sample", description: "Sample PCOS report & context" },
      { label: "Lifestyle & Nutrition", href: "/blog?category=PCOS", description: "PCOS education & daily habits" },
    ],
  },
  {
    id: "free-tools",
    label: "Free Tools",
    matchPrefixes: ["/tools"],
    items: [
      { label: "All Tools", href: "/tools", description: "Browse all calculators & checks" },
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
    matchPrefixes: ["/blog", "/products"],
    items: [
      { label: "Articles & Education", href: "/blog", description: "Reproductive-health reading" },
      { label: "Digital Guides", href: "/products", badge: "Coming Soon", description: "Structured programmes in preparation" },
    ],
  },
];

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
