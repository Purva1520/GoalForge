// Express 5 forwards rejected promises to error middleware automatically; this wrapper
// is kept tiny so controllers read the same everywhere.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
