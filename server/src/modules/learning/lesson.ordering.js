/** True when `requestedIds` lists every current lesson exactly once (any order). */
export const isCompleteOrdering = (currentIds, requestedIds) => {
  const current = new Set(currentIds.map(String));
  const requested = requestedIds.map(String);
  return (
    requested.length === current.size &&
    new Set(requested).size === requested.length &&
    requested.every((id) => current.has(id))
  );
};

/** The order (1, 2, 3, ...) each lesson gets from a list of IDs. */
export const orderUpdates = (ids) => ids.map((id, index) => ({ id: String(id), order: index + 1 }));

/** Position for a new lesson: after the current last one. */
export const nextOrder = (lastOrder) => (Number.isInteger(lastOrder) && lastOrder > 0 ? lastOrder + 1 : 1);
