'use strict';
const crypto = require('crypto');
const config = require('./config');
const DISC = require('../../js/disc-core.js');

class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}

const STATUSES = ['novo', 'em_analise', 'entrevista', 'aprovado', 'banco_talentos', 'reprovado', 'contratado'];
const TEST_STATUSES = ['pendente', 'em_andamento', 'concluido'];

function clean(v, max = 200) {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function cleanMultiline(v, max = 20000) {
  return String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
}

function onlyDigits(v) { return String(v ?? '').replace(/\D/g, ''); }

function formatPhone(v) {
  let d = onlyDigits(v);
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateIdentity({ name, phone, email }, { partial = false } = {}) {
  const out = {};
  if (!partial || name !== undefined) {
    out.name = clean(name, 160);
    if (out.name.length < 5 || !/\s/.test(out.name)) throw new HttpError(400, 'Informe o nome completo.');
  }
  if (!partial || phone !== undefined) {
    const d = onlyDigits(phone).replace(/^55(?=\d{10,11}$)/, '');
    if (d.length < 10 || d.length > 11) throw new HttpError(400, 'Informe um celular válido com DDD.');
    out.phone = formatPhone(d);
  }
  if (!partial || email !== undefined) {
    out.email = clean(email, 190).toLowerCase();
    if (!EMAIL_RE.test(out.email)) throw new HttpError(400, 'Informe um e-mail válido.');
  }
  return out;
}

function isPdf(buffer) {
  return Buffer.isBuffer(buffer) && buffer.length > 8 && buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'));
}

function safeFilename(name) {
  const base = String(name || 'curriculo.pdf').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9._ -]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120) || 'curriculo';
  return /\.pdf$/i.test(base) ? base : base + '.pdf';
}

function newToken() { return crypto.randomBytes(24).toString('base64url'); }

function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

function parseJSON(v, fallback) {
  if (v == null || v === '') return fallback;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch { return fallback; }
}

async function verifyTurnstile(token, ip) {
  if (config.turnstile.bypass) return true;
  if (!token || typeof token !== 'string' || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret: config.turnstile.secret, response: token });
    if (ip) body.set('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body, signal: AbortSignal.timeout(8000)
    });
    const data = await r.json();
    return !!data.success;
  } catch (err) {
    console.error('[turnstile] falha na verificação:', err.message);
    return false;
  }
}

function scoreFields(answers) {
  const result = DISC.score(answers);
  if (!result) return null;
  return {
    answers: JSON.stringify(result.answers),
    score_d: result.counts.D, score_i: result.counts.I, score_s: result.counts.S, score_c: result.counts.C,
    profile: result.profile
  };
}

function serializeCandidate(row, extra = {}) {
  if (!row) return null;
  const counts = row.score_d == null ? null : { D: row.score_d, I: row.score_i, S: row.score_s, C: row.score_c };
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    position: row.position,
    status: row.status,
    rating: row.rating,
    source: row.source,
    tags: parseJSON(row.tags, []),
    testStatus: row.test_status,
    testToken: row.test_token,
    answers: parseJSON(row.answers, null),
    counts,
    pct: counts ? DISC.pctFromCounts(counts) : null,
    profile: row.profile,
    testStartedAt: row.test_started_at,
    testCompletedAt: row.test_completed_at,
    testDurationSec: row.test_duration_sec,
    competencies: parseJSON(row.competencies, {}),
    interview: parseJSON(row.interview, {}),
    swot: parseJSON(row.swot, null),
    opinion: row.opinion || '',
    consentAt: row.consent_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...extra
  };
}

function competencyScore(competencies) {
  let total = 0; let filled = 0;
  for (const c of DISC.COMPETENCIES) {
    const n = Number(competencies?.[c.key]);
    if (n >= 1 && n <= 5) { total += c.weight * n / 5; filled++; }
  }
  return filled ? Math.round(total * 10) / 10 : null;
}

module.exports = {
  HttpError, STATUSES, TEST_STATUSES, DISC, clean, cleanMultiline, onlyDigits, formatPhone, validateIdentity,
  isPdf, safeFilename, newToken, sha256, parseJSON, verifyTurnstile, scoreFields, serializeCandidate, competencyScore
};
