// utils/asyncHandler.js
// - Wraps async route handlers to catch errors automatically
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
};
