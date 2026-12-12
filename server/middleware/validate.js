const net = require('net');
const mongoose = require('mongoose');
const { AppError } = require('../utils/errors');

/**
 * Determine whether a hostname points to a loopback, link-local, or private network address.
 * Blocking these prevents SSRF when monitoring user-supplied URLs.
 */
function isPrivateOrLoopbackHost(hostname) {
  let lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (lower === 'localhost' || lower.endsWith('.localhost')) {
    return true;
  }

  if (lower.startsWith('::ffff:')) {
    const mappedAddress = lower.slice('::ffff:'.length);
    if (net.isIP(mappedAddress) === 4) {
      lower = mappedAddress;
    } else {
      const groups = mappedAddress.split(':');
      if (groups.length === 2 && groups.every((group) => /^[\da-f]{1,4}$/.test(group))) {
        const [high, low] = groups.map((group) => Number.parseInt(group, 16));
        lower = [
          high >> 8,
          high & 255,
          low >> 8,
          low & 255,
        ].join('.');
      }
    }
  }

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map(Number);
    const [a, b] = parts;
    if (a === 127 || a === 0) return true;
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
  } else if (ipVersion === 6) {
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
  }

  return false;
}

/**
 * Validate and normalize an HTTP/HTTPS monitor URL.
 */
function validateMonitorUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new AppError('Monitor URL is required', 400);
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError('Please provide a valid URL (e.g., https://example.com)', 400);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError('Monitor URL must start with http:// or https://', 400);
  }

  if (!parsed.hostname) {
    throw new AppError('Monitor URL must contain a valid hostname', 400);
  }

  if (
    process.env.ALLOW_PRIVATE_MONITOR_URLS !== 'true' &&
    isPrivateOrLoopbackHost(parsed.hostname)
  ) {
    throw new AppError('Private or localhost URLs are not allowed for monitoring', 400);
  }

  return parsed.toString();
}

function validateRegister(req, _res, next) {
  const { name, email, username, password } = req.body || {};

  if (!name || !email || !username || !password) {
    return next(new AppError('Name, email, username, and password are required', 400));
  }

  if (typeof password !== 'string' || password.trim().length < 6) {
    return next(new AppError('Password must be at least 6 characters long', 400));
  }

  const normalizedUsername = String(username).trim().toLowerCase();
  if (!/^[a-z0-9_-]{3,30}$/.test(normalizedUsername)) {
    return next(
      new AppError(
        'Username must be 3-30 characters using lowercase letters, numbers, _ or -',
        400
      )
    );
  }

  req.body.name = String(name).trim();
  req.body.email = String(email).trim().toLowerCase();
  req.body.username = normalizedUsername;

  return next();
}

function validateLogin(req, _res, next) {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return next(new AppError('Email and password are required', 400));
  }

  req.body.email = String(email).trim().toLowerCase();
  return next();
}

function validateSlowThreshold(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 100 || num > 30000) {
    throw new AppError('slowThresholdMs must be between 100 and 30000 ms', 400);
  }
  return Math.round(num);
}

function validateCreateMonitor(req, _res, next) {
  const { name, url, slowThresholdMs } = req.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return next(new AppError('Monitor name is required', 400));
  }

  try {
    req.body.name = name.trim();
    req.body.url = validateMonitorUrl(url);
    if (slowThresholdMs !== undefined && slowThresholdMs !== '') {
      req.body.slowThresholdMs = validateSlowThreshold(slowThresholdMs);
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

function validateUpdateMonitor(req, _res, next) {
  const { name, url, isActive, slowThresholdMs } = req.body || {};

  if (
    name === undefined &&
    url === undefined &&
    isActive === undefined &&
    slowThresholdMs === undefined
  ) {
    return next(
      new AppError(
        'Provide at least one field to update (name, url, isActive, slowThresholdMs)',
        400
      )
    );
  }

  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      return next(new AppError('Monitor name cannot be empty', 400));
    }
    req.body.name = name.trim();
  }

  if (url !== undefined) {
    try {
      req.body.url = validateMonitorUrl(url);
    } catch (err) {
      return next(err);
    }
  }

  if (isActive !== undefined && typeof isActive !== 'boolean') {
    return next(new AppError('isActive must be a boolean', 400));
  }

  if (slowThresholdMs !== undefined) {
    try {
      req.body.slowThresholdMs = validateSlowThreshold(slowThresholdMs);
    } catch (err) {
      return next(err);
    }
  }

  return next();
}

function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError('Invalid monitor ID', 400));
    }
    return next();
  };
}

module.exports = {
  isPrivateOrLoopbackHost,
  validateMonitorUrl,
  validateRegister,
  validateLogin,
  validateCreateMonitor,
  validateUpdateMonitor,
  validateObjectId,
};
