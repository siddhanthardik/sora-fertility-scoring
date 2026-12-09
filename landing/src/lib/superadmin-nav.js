export const SUPERADMIN_NAV_GROUPS = [
  {
    id: "overview",
    label: "OVERVIEW",
    items: [
      { href: "/superadmin", label: "Dashboard", icon: "LayoutDashboard" },
    ],
  },
  {
    id: "clinic-network",
    label: "CLINIC NETWORK",
    items: [
      { href: "/superadmin/clinics", label: "Registered Clinics", icon: "Building2" },
      { href: "/superadmin/leads", label: "Clinic Leads", icon: "UserCheck" },
      { href: "/superadmin/clinic-plans", label: "Clinic Plans", icon: "PackageOpen" },
    ],
  },
  {
    id: "care-network",
    label: "CARE NETWORK",
    items: [
      { href: "/superadmin/care-network/clinics", label: "Clinic Management", icon: "Building2" },
      { href: "/superadmin/care-network/clinicians", label: "Clinicians", icon: "Stethoscope" },
      { href: "/superadmin/care-network/services", label: "Consultation Services", icon: "PackageOpen" },
    ],
  },
  {
    id: "digital-commerce",
    label: "DIGITAL COMMERCE",
    items: [
      { href: "/superadmin/products", label: "Digital Products", icon: "ShoppingBag" },
      { href: "/superadmin/orders", label: "Orders & Sales", icon: "Package" },
      { href: "/superadmin/delivery", label: "Delivery & Downloads", icon: "Truck" },
    ],
  },
  {
    id: "consumers",
    label: "CONSUMERS",
    items: [
      { href: "/superadmin/customers", label: "Customer Directory", icon: "Users" },
      { href: "/superadmin/memberships", label: "Consumer Memberships", icon: "Crown" },
      { href: "/superadmin/subscribers", label: "Subscribers", icon: "Mail" },
    ],
  },
  {
    id: "content-seo",
    label: "CONTENT & SEO",
    items: [
      { href: "/superadmin/blogs", label: "Blog Management", icon: "FileText" },
      { href: "/superadmin/seo", label: "SEO Command Centre", icon: "Search" },
    ],
  },
  {
    id: "analytics",
    label: "ANALYTICS",
    items: [
      { href: "/superadmin/growth", label: "Growth Intelligence", icon: "BarChart3" },
      { href: "/superadmin/assessment-analytics", label: "Assessment Analytics", icon: "Activity" },
    ],
  },
  {
    id: "system",
    label: "SYSTEM",
    items: [
      { href: "/superadmin/audit", label: "Audit History", icon: "ShieldCheck" },
      { href: "/superadmin/settings", label: "Platform Settings", icon: "Settings" },
    ],
  },
];

export function isSuperadminNavActive(href, pathname) {
  if (!pathname) return false;
  if (href === "/superadmin") {
    return pathname === "/superadmin";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function buildSuperadminBreadcrumbs(pathname, currentTitle) {
  const crumbs = [{ label: "Dashboard", href: "/superadmin" }];
  if (!pathname || pathname === "/superadmin") {
    return crumbs;
  }

  for (const group of SUPERADMIN_NAV_GROUPS) {
    for (const item of group.items) {
      if (item.href !== "/superadmin" && isSuperadminNavActive(item.href, pathname)) {
        crumbs.push({ label: item.label, href: item.href });
        if (pathname !== item.href && currentTitle && currentTitle !== item.label) {
          crumbs.push({ label: currentTitle, href: null });
        }
        return crumbs;
      }
    }
  }

  if (currentTitle) {
    crumbs.push({ label: currentTitle, href: null });
  }
  return crumbs;
}
