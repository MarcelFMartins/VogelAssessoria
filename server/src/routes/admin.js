'use strict';
const express = require('express');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { knex } = require('../db');
const auth = require('../auth');
const U = require('../util');

const router = express.Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 } });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Muitas tentativas de login. Aguarde 15 minutos.' } });

const CANDIDATE_LIST_COLUMNS = ['c.id', 'c.name', 'c.phone', 'c.email', 'c.position', 'c.status', 'c.rating', 'c.source', 'c.tags',
  'c.test_status', 'c.test_token', 'c.score_d', 'c.score_i', 'c.score_s', 'c.score_c', 'c.profile', 'c.test_started_at',
  'c.test_completed_at', 'c.test_duration_sec', 'c.competencies', 'c.created_at', 'c.updated_at'];

function insertedId(r) { return typeof r[0] === 'object' ? r[0].id : r[0]; }

async function log(req, candidateId, action, details) {
  await knex('activity').insert({
    candidate_id: candidateId || null, user_id: req.user?.id || null, user_name: req.user?.name || null,
    action, details: details ? String(details).slice(0, 2000) : null, created_at: new Date()
  });
}

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, active: !!u.active, lastLoginAt: u.last_login_at, createdAt: u.created_at };
}

function idParam(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new U.HttpError(400, 'Identificador inválido.');
  return id;
}

async function getCandidateOr404(id) {
  const c = await knex('candidates').where({ id }).first();
  if (!c) throw new U.HttpError(404, 'Candidato não encontrado.');
  return c;
}

/* ─── Autenticação ─────────────────────────────── */
router.post('/auth/login', loginLimiter, async (req, res) => {
  const email = U.clean(req.body?.email, 190).toLowerCase();
  const password = String(req.body?.password || '');
  const user = email ? await knex('users').where({ email }).first() : null;
  const ok = user && user.active && await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new U.HttpError(401, 'E-mail ou senha incorretos.');
  await knex('users').where({ id: user.id }).update({ last_login_at: new Date() });
  auth.issue(res, user);
  res.json({ user: publicUser(user) });
});

router.post('/auth/logout', (req, res) => { auth.clear(res); res.json({ ok: true }); });

router.use(auth.requireAuth);

router.get('/auth/me', async (req, res) => {
  const u = await knex('users').where({ id: req.user.id }).first();
  res.json({ user: publicUser(u), warnings: config.warnings, turnstileTestMode: config.turnstile.testMode });
});

router.patch('/auth/me', async (req, res) => {
  const u = await knex('users').where({ id: req.user.id }).first();
  const patch = { updated_at: new Date() };
  if (req.body.name !== undefined) {
    patch.name = U.clean(req.body.name, 120);
    if (patch.name.length < 2) throw new U.HttpError(400, 'Informe o nome.');
  }
  if (req.body.newPassword) {
    if (!(await bcrypt.compare(String(req.body.currentPassword || ''), u.password_hash))) throw new U.HttpError(400, 'Senha atual incorreta.');
    if (String(req.body.newPassword).length < 8) throw new U.HttpError(400, 'A nova senha deve ter pelo menos 8 caracteres.');
    patch.password_hash = await bcrypt.hash(String(req.body.newPassword), 12);
    patch.password_changed_at = new Date();
  }
  await knex('users').where({ id: u.id }).update(patch);
  const fresh = await knex('users').where({ id: u.id }).first();
  if (patch.password_hash) auth.issue(res, fresh);
  res.json({ user: publicUser(fresh) });
});

/* ─── Usuários (todos master) ─────────────────── */
router.get('/users', async (req, res) => {
  const users = await knex('users').orderBy('name');
  res.json({ users: users.map(publicUser) });
});

router.post('/users', async (req, res) => {
  const name = U.clean(req.body?.name, 120);
  const email = U.clean(req.body?.email, 190).toLowerCase();
  const password = String(req.body?.password || '');
  if (name.length < 2) throw new U.HttpError(400, 'Informe o nome.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new U.HttpError(400, 'Informe um e-mail válido.');
  if (password.length < 8) throw new U.HttpError(400, 'A senha deve ter pelo menos 8 caracteres.');
  if (await knex('users').where({ email }).first()) throw new U.HttpError(409, 'Já existe um usuário com este e-mail.');
  const id = insertedId(await knex('users').insert({ name, email, password_hash: await bcrypt.hash(password, 12), password_changed_at: new Date() }, ['id']));
  await log(req, null, 'usuario_criado', `Usuário ${name} (${email}) criado`);
  res.status(201).json({ user: publicUser(await knex('users').where({ id }).first()) });
});

router.patch('/users/:id', async (req, res) => {
  const id = idParam(req);
  const u = await knex('users').where({ id }).first();
  if (!u) throw new U.HttpError(404, 'Usuário não encontrado.');
  const patch = { updated_at: new Date() };
  if (req.body.name !== undefined) patch.name = U.clean(req.body.name, 120);
  if (req.body.email !== undefined) {
    patch.email = U.clean(req.body.email, 190).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(patch.email)) throw new U.HttpError(400, 'Informe um e-mail válido.');
    const dup = await knex('users').where({ email: patch.email }).whereNot({ id }).first();
    if (dup) throw new U.HttpError(409, 'Já existe um usuário com este e-mail.');
  }
  if (req.body.active !== undefined) {
    if (id === req.user.id && !req.body.active) throw new U.HttpError(400, 'Você não pode desativar o próprio acesso.');
    patch.active = !!req.body.active;
  }
  if (req.body.password) {
    if (String(req.body.password).length < 8) throw new U.HttpError(400, 'A senha deve ter pelo menos 8 caracteres.');
    patch.password_hash = await bcrypt.hash(String(req.body.password), 12);
    patch.password_changed_at = new Date();
  }
  await knex('users').where({ id }).update(patch);
  await log(req, null, 'usuario_editado', `Usuário ${u.email} atualizado`);
  res.json({ user: publicUser(await knex('users').where({ id }).first()) });
});

router.delete('/users/:id', async (req, res) => {
  const id = idParam(req);
  if (id === req.user.id) throw new U.HttpError(400, 'Você não pode excluir o próprio usuário.');
  const u = await knex('users').where({ id }).first();
  if (!u) throw new U.HttpError(404, 'Usuário não encontrado.');
  const n = Number((await knex('users').where({ active: true }).count({ n: '*' }).first()).n);
  if (n <= 1 && u.active) throw new U.HttpError(400, 'É necessário manter pelo menos um usuário ativo.');
  await knex('users').where({ id }).del();
  await log(req, null, 'usuario_excluido', `Usuário ${u.email} excluído`);
  res.json({ ok: true });
});

/* ─── Dashboard ─────────────────────────────────── */
router.get('/stats', async (req, res) => {
  const rows = await knex('candidates').select('id', 'name', 'status', 'test_status', 'profile', 'score_d', 'score_i', 'score_s', 'score_c', 'created_at', 'test_completed_at', 'competencies');
  const byStatus = Object.fromEntries(U.STATUSES.map(s => [s, 0]));
  const byTest = Object.fromEntries(U.TEST_STATUSES.map(s => [s, 0]));
  const byPrimary = { D: 0, I: 0, S: 0, C: 0 };
  const byProfile = {};
  const pcts = [];
  const now = Date.now();
  const days = 30;
  const timeline = Array.from({ length: days }, (_, i) => {
    const d = new Date(now - (days - 1 - i) * 86400000);
    return { date: d.toISOString().slice(0, 10), applications: 0, tests: 0 };
  });
  const idx = Object.fromEntries(timeline.map((t, i) => [t.date, i]));
  let last7 = 0;
  for (const r of rows) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    byTest[r.test_status] = (byTest[r.test_status] || 0) + 1;
    const created = new Date(r.created_at);
    if (now - created < 7 * 86400000) last7++;
    const k = created.toISOString().slice(0, 10);
    if (idx[k] !== undefined) timeline[idx[k]].applications++;
    if (r.test_completed_at) {
      const k2 = new Date(r.test_completed_at).toISOString().slice(0, 10);
      if (idx[k2] !== undefined) timeline[idx[k2]].tests++;
    }
    if (r.score_d != null) {
      const pct = U.DISC.pctFromCounts({ D: r.score_d, I: r.score_i, S: r.score_s, C: r.score_c });
      pcts.push(pct);
      byPrimary[U.DISC.primaryOf(pct)]++;
      byProfile[r.profile] = (byProfile[r.profile] || 0) + 1;
    }
  }
  const scored = rows.map(r => ({ id: r.id, name: r.name, score: U.competencyScore(U.parseJSON(r.competencies, {})) })).filter(r => r.score != null)
    .sort((a, b) => b.score - a.score).slice(0, 5);
  const recent = await knex('candidates').select('id', 'name', 'status', 'test_status', 'profile', 'created_at').orderBy('created_at', 'desc').limit(6);
  const activity = await knex('activity as a').leftJoin('candidates as c', 'c.id', 'a.candidate_id')
    .select('a.id', 'a.action', 'a.details', 'a.user_name', 'a.created_at', 'a.candidate_id', 'c.name as candidate_name')
    .orderBy('a.created_at', 'desc').limit(10);
  res.json({
    total: rows.length, last7, byStatus, byTest, byPrimary, byProfile,
    averagePct: pcts.length ? U.DISC.average(pcts) : null, completed: pcts.length,
    timeline, topCompetency: scored, recent, activity
  });
});

/* ─── Candidatos ────────────────────────────────── */
router.get('/candidates', async (req, res) => {
  const q = knex('candidates as c')
    .select(CANDIDATE_LIST_COLUMNS)
    .select(knex.raw('(select max(f.id) from files f where f.candidate_id = c.id) as resume_id'));
  const search = U.clean(req.query.search, 120);
  if (search) {
    const like = `%${search.toLowerCase()}%`;
    const digits = U.onlyDigits(search);
    q.where(b => {
      b.whereRaw('lower(c.name) like ?', [like]).orWhereRaw('lower(c.email) like ?', [like]);
      if (digits.length >= 4) b.orWhereRaw("replace(replace(replace(replace(c.phone,'(',''),')',''),'-',''),' ','') like ?", [`%${digits}%`]);
    });
  }
  if (req.query.status && U.STATUSES.includes(req.query.status)) q.where('c.status', req.query.status);
  if (req.query.test && U.TEST_STATUSES.includes(req.query.test)) q.where('c.test_status', req.query.test);
  q.orderBy('c.created_at', 'desc');
  const rows = await q;
  const emailCount = {};
  rows.forEach(r => { emailCount[r.email] = (emailCount[r.email] || 0) + 1; });
  res.json({
    candidates: rows.map(r => {
      const s = U.serializeCandidate(r, { hasResume: !!r.resume_id, duplicate: emailCount[r.email] > 1 });
      s.competencyScore = U.competencyScore(s.competencies);
      delete s.competencies;
      return s;
    })
  });
});

router.post('/candidates', async (req, res) => {
  const ident = U.validateIdentity(req.body || {});
  const now = new Date();
  const data = {
    ...ident, position: U.clean(req.body.position, 120) || config.jobTitle, status: 'novo', source: 'manual',
    test_token: U.newToken(), test_status: 'pendente', created_at: now, updated_at: now
  };
  if (Array.isArray(req.body.answers)) {
    const fields = U.scoreFields(req.body.answers);
    if (!fields) throw new U.HttpError(400, 'Preencha as 16 respostas (A, B, C ou D).');
    Object.assign(data, fields, { test_status: 'concluido', test_completed_at: now, test_started_at: now });
  }
  const id = insertedId(await knex('candidates').insert(data, ['id']));
  await log(req, id, 'cadastro_manual', 'Candidato cadastrado manualmente');
  res.status(201).json({ candidate: U.serializeCandidate(await knex('candidates').where({ id }).first()) });
});

router.get('/candidates/:id', async (req, res) => {
  const id = idParam(req);
  const c = await getCandidateOr404(id);
  const file = await knex('files').where({ candidate_id: id }).select('id', 'filename', 'size', 'created_at').orderBy('id', 'desc').first();
  const notes = await knex('notes').where({ candidate_id: id }).orderBy('created_at', 'desc');
  const activity = await knex('activity').where({ candidate_id: id }).orderBy('created_at', 'desc').limit(100);
  const related = await knex('candidates').select('id', 'name', 'created_at', 'status')
    .whereNot({ id }).andWhere(b => b.where({ email: c.email }).orWhere({ phone: c.phone })).orderBy('created_at', 'desc');
  const s = U.serializeCandidate(c, {
    resume: file ? { id: file.id, filename: file.filename, size: file.size, createdAt: file.created_at } : null,
    notes: notes.map(n => ({ id: n.id, body: n.body, userName: n.user_name, userId: n.user_id, createdAt: n.created_at })),
    activity: activity.map(a => ({ id: a.id, action: a.action, details: a.details, userName: a.user_name, createdAt: a.created_at })),
    related
  });
  s.competencyScore = U.competencyScore(s.competencies);
  res.json({ candidate: s, publicUrl: config.publicUrl });
});

const STATUS_LABEL = { novo: 'Novo', em_analise: 'Em análise', entrevista: 'Entrevista', aprovado: 'Aprovado', banco_talentos: 'Banco de talentos', reprovado: 'Não selecionado', contratado: 'Contratado' };

router.patch('/candidates/:id', async (req, res) => {
  const id = idParam(req);
  const c = await getCandidateOr404(id);
  const b = req.body || {};
  const patch = {};
  const changes = [];
  Object.assign(patch, U.validateIdentity({ name: b.name, phone: b.phone, email: b.email }, { partial: true }));
  if (patch.name || patch.phone || patch.email) changes.push('dados pessoais');
  if (b.position !== undefined) { patch.position = U.clean(b.position, 120); changes.push('vaga'); }
  if (b.status !== undefined) {
    if (!U.STATUSES.includes(b.status)) throw new U.HttpError(400, 'Status inválido.');
    if (b.status !== c.status) { patch.status = b.status; await log(req, id, 'status', `Status: ${STATUS_LABEL[c.status] || c.status} → ${STATUS_LABEL[b.status]}`); }
  }
  if (b.rating !== undefined) {
    const r = Math.max(0, Math.min(5, Math.round(Number(b.rating) || 0)));
    patch.rating = r; changes.push(`avaliação ${r}/5`);
  }
  if (b.tags !== undefined) {
    patch.tags = JSON.stringify((Array.isArray(b.tags) ? b.tags : []).map(t => U.clean(t, 40)).filter(Boolean).slice(0, 15));
    changes.push('etiquetas');
  }
  if (b.competencies !== undefined) {
    const comp = {};
    for (const k of U.DISC.COMPETENCIES.map(x => x.key)) {
      const n = Number(b.competencies?.[k]);
      if (n >= 1 && n <= 5) comp[k] = Math.round(n);
    }
    comp._notes = U.cleanMultiline(b.competencies?._notes, 4000);
    patch.competencies = JSON.stringify(comp); changes.push('matriz de competências');
  }
  if (b.interview !== undefined) {
    const iv = {};
    for (const k of U.DISC.INTERVIEW.map(x => x.key)) iv[k] = U.cleanMultiline(b.interview?.[k], 4000);
    iv._extra = U.cleanMultiline(b.interview?._extra, 6000);
    iv._date = U.clean(b.interview?._date, 20);
    patch.interview = JSON.stringify(iv); changes.push('entrevista');
  }
  if (b.swot !== undefined) {
    if (b.swot === null) patch.swot = null;
    else {
      const sw = {};
      for (const k of ['strengths', 'weaknesses', 'opportunities', 'threats']) {
        sw[k] = (Array.isArray(b.swot?.[k]) ? b.swot[k] : []).map(x => U.clean(x, 300)).filter(Boolean).slice(0, 15);
      }
      patch.swot = JSON.stringify(sw);
    }
    changes.push('SWOT');
  }
  if (b.opinion !== undefined) { patch.opinion = U.cleanMultiline(b.opinion, 10000); changes.push('parecer gerencial'); }
  if (b.answers !== undefined) {
    if (b.answers === null) {
      Object.assign(patch, { answers: null, score_d: null, score_i: null, score_s: null, score_c: null, profile: null, test_status: 'pendente', test_completed_at: null, test_started_at: null, test_duration_sec: null });
      changes.push('respostas DISC removidas');
    } else {
      const fields = U.scoreFields(b.answers);
      if (!fields) throw new U.HttpError(400, 'Preencha as 16 respostas (A, B, C ou D).');
      Object.assign(patch, fields, { test_status: 'concluido', test_completed_at: c.test_completed_at || new Date() });
      changes.push(`respostas DISC (perfil ${fields.profile})`);
    }
  }
  if (Object.keys(patch).length) {
    patch.updated_at = new Date();
    await knex('candidates').where({ id }).update(patch);
  }
  if (changes.length) await log(req, id, 'edicao', `Atualizou: ${changes.join(', ')}`);
  res.json({ candidate: U.serializeCandidate(await knex('candidates').where({ id }).first()) });
});

router.delete('/candidates/:id', async (req, res) => {
  const id = idParam(req);
  const c = await getCandidateOr404(id);
  await knex.transaction(async trx => {
    await trx('files').where({ candidate_id: id }).del();
    await trx('notes').where({ candidate_id: id }).del();
    await trx('activity').where({ candidate_id: id }).del();
    await trx('candidates').where({ id }).del();
  });
  await log(req, null, 'candidato_excluido', `Candidato ${c.name} (${c.email}) excluído`);
  res.json({ ok: true });
});

router.post('/candidates/:id/reset-test', async (req, res) => {
  const id = idParam(req);
  await getCandidateOr404(id);
  const token = U.newToken();
  await knex('candidates').where({ id }).update({
    test_token: token, test_status: 'pendente', answers: null, score_d: null, score_i: null, score_s: null, score_c: null,
    profile: null, test_started_at: null, test_completed_at: null, test_duration_sec: null, updated_at: new Date()
  });
  await log(req, id, 'teste_reiniciado', 'Novo link de teste gerado; respostas anteriores removidas');
  res.json({ token });
});

/* Currículo */
router.get('/candidates/:id/resume', async (req, res) => {
  const id = idParam(req);
  const f = await knex('files').where({ candidate_id: id }).orderBy('id', 'desc').first();
  if (!f) throw new U.HttpError(404, 'Currículo não encontrado.');
  const disposition = req.query.download ? 'attachment' : 'inline';
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Length': f.size,
    'Content-Disposition': `${disposition}; filename="${f.filename.replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(f.filename)}`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.send(Buffer.from(f.data));
});

router.post('/candidates/:id/resume', (req, res, next) => {
  upload.single('resume')(req, res, err => {
    if (err?.code === 'LIMIT_FILE_SIZE') return next(new U.HttpError(413, `O arquivo deve ter no máximo ${config.maxUploadMb} MB.`));
    if (err) return next(new U.HttpError(400, 'Não foi possível ler o arquivo.'));
    next();
  });
}, async (req, res) => {
  const id = idParam(req);
  await getCandidateOr404(id);
  const file = req.file;
  if (!file || !U.isPdf(file.buffer)) throw new U.HttpError(400, 'Envie um arquivo PDF válido.');
  await knex.transaction(async trx => {
    await trx('files').where({ candidate_id: id }).del();
    await trx('files').insert({ candidate_id: id, filename: U.safeFilename(file.originalname), mime: 'application/pdf', size: file.size, sha256: U.sha256(file.buffer), data: file.buffer, created_at: new Date() });
  });
  await log(req, id, 'curriculo', `Currículo substituído (${U.safeFilename(file.originalname)})`);
  res.json({ ok: true });
});

router.delete('/candidates/:id/resume', async (req, res) => {
  const id = idParam(req);
  await knex('files').where({ candidate_id: id }).del();
  await log(req, id, 'curriculo', 'Currículo removido');
  res.json({ ok: true });
});

/* Anotações */
router.post('/candidates/:id/notes', async (req, res) => {
  const id = idParam(req);
  await getCandidateOr404(id);
  const body = U.cleanMultiline(req.body?.body, 5000);
  if (!body) throw new U.HttpError(400, 'Escreva a anotação.');
  const noteId = insertedId(await knex('notes').insert({ candidate_id: id, user_id: req.user.id, user_name: req.user.name, body, created_at: new Date() }, ['id']));
  const n = await knex('notes').where({ id: noteId }).first();
  res.status(201).json({ note: { id: n.id, body: n.body, userName: n.user_name, userId: n.user_id, createdAt: n.created_at } });
});

router.patch('/notes/:id', async (req, res) => {
  const id = idParam(req);
  const body = U.cleanMultiline(req.body?.body, 5000);
  if (!body) throw new U.HttpError(400, 'Escreva a anotação.');
  const n = await knex('notes').where({ id }).first();
  if (!n) throw new U.HttpError(404, 'Anotação não encontrada.');
  await knex('notes').where({ id }).update({ body });
  res.json({ ok: true });
});

router.delete('/notes/:id', async (req, res) => {
  const id = idParam(req);
  await knex('notes').where({ id }).del();
  res.json({ ok: true });
});

/* População DISC — base das comparações entre candidatos */
router.get('/disc/population', async (req, res) => {
  const rows = await knex('candidates').whereNotNull('score_d')
    .select('id', 'name', 'status', 'profile', 'score_d', 'score_i', 'score_s', 'score_c', 'test_completed_at', 'competencies', 'answers');
  res.json({
    candidates: rows.map(r => {
      const counts = { D: r.score_d, I: r.score_i, S: r.score_s, C: r.score_c };
      return {
        id: r.id, name: r.name, status: r.status, profile: r.profile, counts, pct: U.DISC.pctFromCounts(counts),
        answers: U.parseJSON(r.answers, null), completedAt: r.test_completed_at,
        competencyScore: U.competencyScore(U.parseJSON(r.competencies, {}))
      };
    })
  });
});

/* Exportação CSV */
router.get('/export.csv', async (req, res) => {
  const rows = await knex('candidates').orderBy('created_at', 'desc');
  const head = ['ID', 'Nome', 'Celular', 'E-mail', 'Vaga', 'Status', 'Avaliação', 'Origem', 'Teste', 'Perfil', 'D %', 'I %', 'S %', 'C %', 'Competências (0-100)', 'Cadastro', 'Teste concluído'];
  const esc = v => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // evita injeção de fórmulas
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const fmt = n => n == null ? '' : (n / 16 * 100).toFixed(2).replace('.', ',');
  const lines = [head.join(';')].concat(rows.map(r => [
    r.id, r.name, r.phone, r.email, r.position, STATUS_LABEL[r.status] || r.status, r.rating, r.source, r.test_status, r.profile || '',
    fmt(r.score_d), fmt(r.score_i), fmt(r.score_s), fmt(r.score_c),
    (U.competencyScore(U.parseJSON(r.competencies, {})) ?? '').toString().replace('.', ','),
    new Date(r.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    r.test_completed_at ? new Date(r.test_completed_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : ''
  ].map(esc).join(';')));
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="candidatos-vogel-${new Date().toISOString().slice(0, 10)}.csv"` });
  res.send('﻿' + lines.join('\r\n'));
});

router.get('/activity', async (req, res) => {
  const rows = await knex('activity as a').leftJoin('candidates as c', 'c.id', 'a.candidate_id')
    .select('a.id', 'a.action', 'a.details', 'a.user_name', 'a.created_at', 'a.candidate_id', 'c.name as candidate_name')
    .orderBy('a.created_at', 'desc').limit(200);
  res.json({ activity: rows });
});

module.exports = router;
