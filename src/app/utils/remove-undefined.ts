export const removeUndefined = <T extends object>(obj: T): Partial<T> => {
  if (!Object.keys(obj).length) return {};

  return Object.fromEntries(
    Object.entries(obj).filter(([_, val]) => val !== undefined),
  ) as Partial<T>;
};
