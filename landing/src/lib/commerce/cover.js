const CATEGORY_COVERS = {
  "PCOS Education": "/hero-pcos.png",
  "IVF Preparation": "/egg-freezing-hero.jpg",
  "Fertility Planning": "/ovulation-hero.jpg",
  "Pregnancy Preparation": "/due-date-hero.jpg",
  "Fertility Education": "/hero_mother_baby.png",
};

const FALLBACK_COVERS = [
  "/hero-pcos.png",
  "/egg-freezing-hero.jpg",
  "/ovulation-hero.jpg",
  "/due-date-hero.jpg",
  "/hero_mother_baby.png",
  "/hero-fertility.jpg",
];

/**
 * Picks a real category-matched cover image for a digital product
 * whenever a custom cover image URL has not been uploaded in Superadmin.
 */
export function resolveProductCover(product, index = 0) {
  const explicit = String(product?.coverImageUrl || product?.cover_image_url || "").trim();
  if (explicit) return explicit;

  const category = String(product?.category || "").trim();
  if (CATEGORY_COVERS[category]) {
    return CATEGORY_COVERS[category];
  }

  return FALLBACK_COVERS[Math.abs(Number(index) || 0) % FALLBACK_COVERS.length];
}
