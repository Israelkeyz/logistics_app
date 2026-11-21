// middleware/response.middleware.js - Injects standardized response functions into res
export const responseHandler = (req, res, next) => {
  // Standard success response helper
  res.success = (data, message = "Success", statusCode = 200) => {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
    });
  };

  // Standard error response helper
  res.fail = (message = "Request failed", statusCode = 400, errors = null) => {
    return res.status(statusCode).json({
      success: false,
      message,
      ...(errors && { errors }),
    });
  };

  next();
};
