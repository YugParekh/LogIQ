'use strict';

function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const isDev = process.env.NODE_ENV === 'development';

  // Always log server-side, regardless of environment. Previously this only
  // logged when NODE_ENV=development, so on a production deployment (Render,
  // etc. — where NODE_ENV is production) every server error was completely
  // invisible in the host's log viewer, with nothing but a generic 500 ever
  // reaching the client.
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ->`, err.stack || err);

  res.status(status).json({
    error: {
      message: err.message || 'Internal Server Error',
      status,
      ...(isDev ? { stack: err.stack } : {}),
    },
  });
}

module.exports = errorHandler;
