// Sort text case-insensitively ("apple" next to "Apple").
const CASE_INSENSITIVE = { locale: "en", strength: 2 };

/**
 * Runs a paginated query and returns { items, pagination }.
 * `pagination` is what API responses send: { page, limit, total, totalPages }.
 */
export const paginate = async (Model, filter, { page, limit, sort = { createdAt: -1 } }) => {
  const [items, total] = await Promise.all([
    Model.find(filter)
      .collation(CASE_INSENSITIVE)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Model.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
};
