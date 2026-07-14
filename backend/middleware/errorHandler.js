'use strict';

function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    console.error(err.stack || err);
  }

  res.status(status).json({
    error: {
      message: err.message || 'Internal Server Error',
      status,
      ...(isDev ? { stack: err.stack } : {}),
    },
  });
}

module.exports = errorHandler;
