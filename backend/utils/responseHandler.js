/**
 * @file responseHandler.js
 * @description Attaches clean standardized response methods to Express `res` object
 * to eliminate repetitive boilerplate formatting in controllers.
 */

export const responseHandler = (req, res, next) => {
  /**
   * Send a standardized success response.
   * @param {Object|Array|null} data - Payload to send back.
   * @param {string} message - Descriptive success message.
   * @param {number} statusCode - HTTP status code (default 200).
   */
  res.success = (data = null, message = "Success", statusCode = 200) => {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
    });
  };

  /**
   * Send a standardized error response.
   * @param {string} message - Error description.
   * @param {number} statusCode - HTTP status code (default 400).
   * @param {Object|null} errors - Detailed validation or exception errors.
   */
  res.error = (
    message = "An error occurred",
    statusCode = 400,
    errors = null,
  ) => {
    const payload = {
      success: false,
      message,
    };
    if (errors) payload.errors = errors;
    return res.status(statusCode).json(payload);
  };

  next();
};
