const cors = require('cors');

// ALLOWED_ORIGINS: optional comma-separated list (e.g. https://admin.muta.fit).
// When unset every origin is allowed (mobile apps send no Origin header).
const allowed = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOptions = {
  origin: allowed.length
    ? (origin, cb) => cb(null, !origin || allowed.includes(origin))
    : '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-refresh-token'],
  credentials: true,
  exposedHeaders: ['Authorization', 'refresh_token'],
};

module.exports = cors(corsOptions);