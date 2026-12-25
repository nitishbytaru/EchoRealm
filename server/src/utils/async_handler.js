const asyncHandler = (requestHandler) => {
  return (req, res, next) => {
    // Errors go to the error handler in app.js.
    Promise.resolve(requestHandler(req, res, next)).catch(next);
  };
};

export { asyncHandler };
