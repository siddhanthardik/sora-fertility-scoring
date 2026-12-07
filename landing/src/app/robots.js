/**
 * robots.js — Next.js App Router metadata file
 *
 * Next.js automatically serves this as /robots.txt at build time.
 * Note: Private application routes (/clinic, /superadmin, /my-journey, /my-account, /checkout, /order)
 * are NOT disallowed here so search engines can read their server-side `noindex` directives
 * and are independently protected by authentication.
 */
export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/about",
          "/blog/",
          "/contact",
          "/fertility-assessment",
          "/ivf-clinics",
          "/membership",
          "/pcos-assessment",
          "/pcos-assessment/sample",
          "/products",
          "/tools/",
          "/tools/due-date-calculator",
          "/tools/egg-freezing-planner",
          "/tools/bmi-calculator",
          "/tools/ovulation-calculator",
          "/tools/period-calculator",
          "/privacy-policy",
          "/terms-of-service",
          "/cookie-policy",
          "/sample-report",
          "/book-appointment",
        ],
        disallow: ["/api/", "/widget/", "/_next/"],
      },
    ],
    sitemap: "https://www.sorafertility.com/sitemap.xml",
    host: "https://www.sorafertility.com",
  };
}
