'use strict';
const express = require('express');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { knex } = require('../db');
const U = require('../util');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1, fields: 20 }
});

const applyLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Muitas tentativas. Tente novamente mais tarde.' } });
const testLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Muitas tentativas. Tente novamente em alguns minutos.' } });

router.get('/config', (req, res) => {
  res.json({
    turnstileSiteKey: config.turnstile.siteKey,
    turnstileTestMode: config.turnstile.testMode,
    jobTitle: config.jobTitle,
    maxUploadMb: config.maxUploadMb
  });
});

router.post('/applications', applyLimiter, (req, res, next) => {
  upload.single('resume')(req, res, err => {
    if (err?.code === 'LIMIT_FILE_SIZE') return next(new U.HttpError(413, `O currículo deve ter no máximo ${config.maxUploadMb} MB.`));
    if (err) return next(new U.HttpError(400, 'Não foi possível ler o arquivo enviado.'));
    next();
  });
}, async (req, res) => {
  const b = req.body || {};
  if (b.website) throw new U.HttpError(400, 'Envio inválido.'); // honeypot
  const ident = U.validateIdentity(b);
  if (b.consent !== 'true' && b.consent !== 'on') throw new U.HttpError(400, 'É necessário autorizar o uso dos dados para o processo seletivo.');

  const file = req.file;
  if (!file) throw new U.HttpError(400, 'Anexe seu currículo em PDF.');
  if (!/\.pdf$/i.test(file.originalname || '') || !U.isPdf(file.buffer)) throw new U.HttpError(400, 'O currículo precisa ser um arquivo PDF válido.');

  const ok = await U.verifyTurnstile(b['cf-turnstile-response'], req.ip);
  if (!ok) throw new U.HttpError(400, 'Não foi possível confirmar a verificação de segurança. Atualize a verificação e tente novamente.', { turnstile: true });

  const token = U.newToken();
  const now = new Date();
  const id = await knex.transaction(async trx => {
    const inserted = await trx('candidates').insert({
      ...ident,
      position: config.jobTitle,
      status: 'novo',
      source: 'site',
      test_token: token,
      test_status: 'pendente',
      consent_at: now,
      ip: String(req.ip || '').slice(0, 64),
      user_agent: String(req.get('user-agent') || '').slice(0, 400),
      created_at: now, updated_at: now
    }, ['id']);
    const cid = typeof inserted[0] === 'object' ? inserted[0].id : inserted[0];
    await trx('files').insert({
      candidate_id: cid, filename: U.safeFilename(file.originalname), mime: 'application/pdf',
      size: file.size, sha256: U.sha256(file.buffer), data: file.buffer, created_at: now
    });
    await trx('activity').insert({ candidate_id: cid, action: 'candidatura', details: 'Candidatura recebida pelo site', created_at: now });
    return cid;
  });

  res.status(201).json({ ok: true, id, token, firstName: ident.name.split(' ')[0] });
});

async function findByToken(token) {
  if (!token || typeof token !== 'string' || token.length > 80) return null;
  return knex('candidates').where({ test_token: token }).first();
}

router.get('/test/:token', testLimiter, async (req, res) => {
  const c = await findByToken(req.params.token);
  if (!c) throw new U.HttpError(404, 'Link de teste inválido ou expirado.');
  res.json({ firstName: c.name.split(' ')[0], status: c.test_status, questions: U.DISC.QUESTIONS.length });
});

router.post('/test/:token/start', testLimiter, async (req, res) => {
  const c = await findByToken(req.params.token);
  if (!c) throw new U.HttpError(404, 'Link de teste inválido ou expirado.');
  if (c.test_status === 'pendente') {
    await knex('candidates').where({ id: c.id }).update({ test_status: 'em_andamento', test_started_at: new Date(), updated_at: new Date() });
  }
  res.json({ ok: true });
});

router.post('/test/:token', testLimiter, async (req, res) => {
  const c = await findByToken(req.params.token);
  if (!c) throw new U.HttpError(404, 'Link de teste inválido ou expirado.');
  if (c.test_status === 'concluido') throw new U.HttpError(409, 'Este teste já foi respondido. Obrigado!');
  const fields = U.scoreFields(req.body?.answers);
  if (!fields) throw new U.HttpError(400, 'Responda todas as 16 questões, escolhendo uma alternativa em cada.');
  const now = new Date();
  const started = c.test_started_at ? new Date(c.test_started_at) : null;
  const duration = started ? Math.max(0, Math.round((now - started) / 1000)) : null;
  await knex('candidates').where({ id: c.id }).update({
    ...fields, test_status: 'concluido', test_completed_at: now,
    test_started_at: started || now, test_duration_sec: duration, updated_at: now
  });
  await knex('activity').insert({ candidate_id: c.id, action: 'teste_concluido', details: `Teste DISC concluído — perfil ${fields.profile}`, created_at: now });
  res.json({ ok: true });
});

module.exports = router;
