'use strict';
const jwt = require('jsonwebtoken');
const config = require('./config');
const { knex } = require('./db');
const { HttpError } = require('./util');

const COOKIE = 'vogel_admin';

function issue(res, user) {
  const token = jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: `${config.sessionHours}h` });
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'strict', secure: config.cookieSecure,
    maxAge: config.sessionHours * 3600 * 1000, path: '/api/admin'
  });
}

function clear(res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'strict', secure: config.cookieSecure, path: '/api/admin' });
}

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE];
    if (!token) throw new HttpError(401, 'Sessão expirada. Faça login novamente.');
    let payload;
    try { payload = jwt.verify(token, config.jwtSecret); } catch { throw new HttpError(401, 'Sessão expirada. Faça login novamente.'); }
    const user = await knex('users').where({ id: payload.sub, active: true }).first();
    if (!user) throw new HttpError(401, 'Usuário sem acesso.');
    if (user.password_changed_at && payload.iat * 1000 < new Date(user.password_changed_at).getTime() - 1000) {
      throw new HttpError(401, 'Senha alterada. Faça login novamente.');
    }
    // Proteção CSRF: requisições que alteram dados precisam de cabeçalho customizado (formulários de terceiros não enviam).
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('X-Vogel-Admin') !== '1') {
      throw new HttpError(403, 'Requisição bloqueada.');
    }
    req.user = { id: user.id, name: user.name, email: user.email };
    next();
  } catch (err) { next(err); }
}

module.exports = { issue, clear, requireAuth };
