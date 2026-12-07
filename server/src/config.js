'use strict';
const path = require('path');
const crypto = require('crypto');

const env = process.env;
const isProd = env.NODE_ENV === 'production';

// Chaves de teste oficiais da Cloudflare (sempre aprovam). Usadas somente se as reais não forem configuradas.
const TURNSTILE_TEST_SITE = '1x00000000000000000000AA';
const TURNSTILE_TEST_SECRET = '1x0000000000000000000000000000000AA';

const warnings = [];

let jwtSecret = env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  jwtSecret = crypto.randomBytes(48).toString('hex');
  warnings.push('JWT_SECRET ausente ou curto (< 32 caracteres): usando chave temporária. As sessões do admin expiram a cada reinício.');
}

const turnstileSite = env.TURNSTILE_SITE_KEY || TURNSTILE_TEST_SITE;
const turnstileSecret = env.TURNSTILE_SECRET_KEY || TURNSTILE_TEST_SECRET;
const turnstileTestMode = !env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET_KEY;
if (turnstileTestMode) warnings.push('TURNSTILE_SITE_KEY/TURNSTILE_SECRET_KEY ausentes: Cloudflare Turnstile em MODO DE TESTE (aceita qualquer visitante).');

const turnstileBypass = !isProd && env.TURNSTILE_BYPASS_DEV === 'true';

function dbConfig() {
  const url = env.DATABASE_URL;
  let client = (env.DB_CLIENT || '').toLowerCase();
  if (url) {
    if (!client) client = /^mysql|^mariadb/i.test(url) ? 'mysql2' : 'pg';
    if (client === 'mysql' || client === 'mariadb') client = 'mysql2';
    if (client === 'postgres' || client === 'postgresql') client = 'pg';
    const connection = client === 'pg'
      ? { connectionString: url, ssl: env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false }
      : url.replace(/^mariadb:/i, 'mysql:');
    return { client, connection };
  }
  if (!client) client = 'pg';
  if (client === 'mysql' || client === 'mariadb') client = 'mysql2';
  if (client === 'postgres' || client === 'postgresql') client = 'pg';
  return {
    client,
    connection: {
      host: env.DB_HOST || 'localhost',
      port: Number(env.DB_PORT || (client === 'pg' ? 5432 : 3306)),
      user: env.DB_USER || (client === 'pg' ? 'postgres' : 'root'),
      password: env.DB_PASSWORD || '',
      database: env.DB_NAME || 'vogel_rh',
      ...(client === 'pg' && env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
      ...(client === 'mysql2' ? { charset: 'utf8mb4' } : {})
    }
  };
}

module.exports = {
  isProd,
  port: Number(env.PORT || 3000),
  publicDir: path.resolve(env.PUBLIC_DIR || path.join(__dirname, '..', '..')),
  publicUrl: (env.PUBLIC_URL || '').replace(/\/+$/, ''),
  allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
  trustProxy: env.TRUST_PROXY ?? '1',
  jwtSecret,
  sessionHours: Number(env.SESSION_HOURS || 12),
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : isProd,
  maxUploadMb: Number(env.MAX_UPLOAD_MB || 10),
  jobTitle: env.JOB_TITLE || 'Auxiliar Administrativo',
  turnstile: { siteKey: turnstileSite, secret: turnstileSecret, testMode: turnstileTestMode, bypass: turnstileBypass },
  admin: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, name: env.ADMIN_NAME || 'Administrador' },
  db: dbConfig(),
  warnings
};
