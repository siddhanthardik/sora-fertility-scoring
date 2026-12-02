/**
 * robots.js — Next.js App Router metadata file
 *
 * Next.js automatically serves this as /robots.txt at build time.
 * Note: robots.txt only provides crawler directives and is NOT an access-control mechanism.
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
          "/pcos-assessment",
          "/pcos-assessment/sample",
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
        disallow: [
          "/api/",
          "/my-journey/",
          "/my-account/",
          "/checkout",
          "/order/",
          "/superadmin/",
          "/crm/",
          "/clinic/",
          "/widget/",
          "/_next/",
        ],
      },
    ],
    sitemap: "https://sorafertility.com/sitemap.xml",
    host: "https://sorafertility.com",
  };
}
