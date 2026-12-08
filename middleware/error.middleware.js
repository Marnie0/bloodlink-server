function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = Number.isInteger(err.status) && err.status >= 400 && err.status <= 599 ? err.status : 500;
  let message = err.message;
  if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON body";
  } else if (["ValidationError", "CastError", "StrictModeError"].includes(err.name)) {
    status = 400;
    message =
      err.name === "ValidationError"
        ? Object.values(err.errors)
            .map((item) => item.message)
            .join("; ")
        : "Invalid field or value";
  } else if (err.code === 11000) {
    status = 409;
    message = "A record with this unique value already exists";
  } else if (err.name === "VersionError") {
    status = 409;
    message = "This record changed. Reload it before trying again";
  } else if (err.name === "MulterError") {
    status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "File is larger than 4 MB" : err.message;
  }

  if (status === 500) console.error(err);
  res.status(status).json({
    status,
    message: status === 500 ? "INTERNAL SERVER ERROR" : message,
    data: null,
  });
}

module.exports = errorHandler;
