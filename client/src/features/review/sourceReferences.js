export const sanitizeSourceReferences = (refs = []) =>
  refs
    .filter((r) => r.title?.trim() || r.organization?.trim())
    .map((r) => ({
      title: r.title.trim(),
      organization: r.organization.trim(),
      url: r.url?.trim() || null,
      section: r.section?.trim() || null,
      year: r.year ? Number(r.year) : null,
      notes: r.notes?.trim() || null,
    }))
