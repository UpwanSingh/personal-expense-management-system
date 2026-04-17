/**
 * Wraps an async route handler to automatically catch errors
 * and pass them to the Express error handling middleware.
 *
 * Usage: router.get('/route', asyncHandler(async (req, res) => { ... }));
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
