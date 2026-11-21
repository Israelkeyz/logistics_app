// middleware/error.middleware.js
// - Global centralized error handler
// - Catches any unhandled errors or thrown AppError instances globally:

export const globalErrorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || "error";

  if (process.env.NODE_ENV === "development") {
    return res.status(err.statusCode).json({
      success: false,
      status: err.status,
      message: err.message,
      stack: err.stack,
      error: err,
    });
  }

  // Production clean error response
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  // Programming or unknown bugs: don't leak details to client
  console.error("ERROR 💥:", err);
  return res.status(500).json({
    success: false,
    message: "Something went very wrong on the server!",
  });
};
