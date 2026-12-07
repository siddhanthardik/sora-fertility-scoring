export async function searchAuthUsersPaginated(
  authAdmin,
  { email = "", pageSize = 100, maxMatches = 25, maxPages = 100 } = {}
) {
  const query = String(email || "").trim().toLowerCase();
  if (!query) {
    return { ok: true, users: [], pagesScanned: 0 };
  }

  const seenIds = new Set();
  const matched = [];
  let currentPage = 1;
  let pagesScanned = 0;

  while (currentPage <= maxPages && matched.length < maxMatches) {
    const { data, error } = await authAdmin.listUsers({
      page: currentPage,
      perPage: pageSize,
    });

    if (error) {
      return {
        ok: false,
        status: 502,
        message: error.message || "Unable to search consumer accounts.",
      };
    }

    pagesScanned += 1;
    const batch = Array.isArray(data?.users) ? data.users : [];
    for (const u of batch) {
      if (!u?.id || seenIds.has(u.id)) continue;
      seenIds.add(u.id);
      if ((u.email || "").toLowerCase().includes(query)) {
        matched.push({
          id: u.id,
          email: u.email,
          created_at: u.created_at || null,
        });
        if (matched.length >= maxMatches) break;
      }
    }

    const nextPage = data?.nextPage;
    if (batch.length < pageSize && !nextPage) {
      break;
    }
    currentPage = nextPage || currentPage + 1;
  }

  return { ok: true, users: matched, pagesScanned };
}
