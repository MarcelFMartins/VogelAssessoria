'use strict';
const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const config = require('./config');
const db = require('./db');
const { HttpError } = require('./util');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', /^\d+$/.test(String(config.trustProxy)) ? Number(config.trustProxy) : config.trustProxy);

app.use(helmet({
  contentSecurityPolicy: false, // o site usa scripts/estilos inline (Clarity, etc.)
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'same-site' }
}));
app.use(compression());

// CORS opcional — somente se o site estático estiver hospedado em outro domínio (ex.: Vercel).
// ALLOWED_ORIGINS aceita origens exatas e curingas de subdomínio: https://*.vercel.app
const originPatterns = config.allowedOrigins.map(o => o.includes('*')
  ? new RegExp('^' + o.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+') + '$', 'i')
  : o.toLowerCase());
const originAllowed = origin => originPatterns.some(p => typeof p === 'string' ? p === origin.toLowerCase() : p.test(origin));
if (config.allowedOrigins.length) {
  app.use('/api/public', (req, res, next) => {
    const origin = req.get('origin');
    res.vary('Origin');
    if (origin && originAllowed(origin)) {
      res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' });
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
}

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', async (req, res) => {
  try { await db.knex.raw('select 1'); res.json({ ok: true }); }
  catch { res.status(503).json({ ok: false }); }
});

app.use('/api/public', require('./routes/public'));
app.use('/api/admin', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, require('./routes/admin'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

/* ─── Arquivos estáticos (lista de permissões: nada de server/, .env, etc.) ─── */
const pub = config.publicDir;
const staticOpts = { maxAge: config.isProd ? '1h' : 0, index: false, dotfiles: 'ignore' };
for (const dir of ['css', 'js', 'assets']) app.use('/' + dir, express.static(path.join(pub, dir), staticOpts));
app.use('/admin', (req, res, next) => { res.set({ 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-cache' }); next(); },
  express.static(path.join(pub, 'admin'), { ...staticOpts, maxAge: 0, index: 'index.html' }));

const pdfjsDir = path.dirname(require.resolve('pdfjs-dist/package.json'));
app.use('/vendor/pdfjs', express.static(path.join(pdfjsDir, 'build'), { maxAge: '7d', setHeaders: res => res.set('Content-Type', 'text/javascript; charset=utf-8') }));
app.use('/vendor/pdfjs-cmaps', express.static(path.join(pdfjsDir, 'cmaps'), { maxAge: '7d' }));
app.use('/vendor/pdfjs-fonts', express.static(path.join(pdfjsDir, 'standard_fonts'), { maxAge: '7d' }));

const page = file => (req, res) => res.sendFile(path.join(pub, file), { headers: { 'Cache-Control': 'no-cache' } });
app.get(['/', '/index.html'], page('index.html'));
app.get(['/trabalhe-conosco', '/trabalhe-conosco.html', '/trabalhe-conosco/'], page('trabalhe-conosco.html'));
for (const f of ['robots.txt', 'sitemap.xml', 'favicon.ico']) {
  if (fs.existsSync(path.join(pub, f))) app.get('/' + f, page(f));
}

app.use((req, res) => res.status(404).sendFile(path.join(pub, 'index.html')));

/* ─── Erros ─── */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...(err.extra || {}) });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Conteúdo muito grande.' });
  console.error('[erro]', req.method, req.originalUrl, err);
  res.status(500).json({ error: 'Erro interno. Tente novamente em instantes.' });
});

async function start() {
  config.warnings.forEach(w => console.warn('[vogel] AVISO:', w));
  let attempts = 0;
  for (;;) {
    try { await db.init(); break; }
    catch (err) {
      attempts++;
      console.error(`[vogel] Banco indisponível (tentativa ${attempts}):`, err.message);
      if (attempts >= 20) process.exit(1);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
  app.listen(config.port, () => console.log(`[vogel] Servidor ouvindo na porta ${config.port} (${config.db.client})`));
}

if (require.main === module) start();
module.exports = { app, start };
