const ADDRESS_FIELDS = ["street", "city", "state", "postalCode", "country"];

/** The only institution fields sent to the browser (no internal references). */
export const toPublicInstitution = (institution) => ({
  id: institution._id.toString(),
  name: institution.name,
  code: institution.code,
  institutionType: institution.institutionType,
  email: institution.email ?? null,
  phone: institution.phone ?? null,
  address: Object.fromEntries(ADDRESS_FIELDS.map((field) => [field, institution.address?.[field] ?? null])),
  website: institution.website ?? null,
  isActive: institution.isActive,
  createdAt: institution.createdAt,
  updatedAt: institution.updatedAt,
});
