/* ===================================================
   VOGEL RH — Núcleo do painel (API, UI, utilidades)
   =================================================== */
(function (root) {
  'use strict';

  var esc = root.VogelCharts.esc;

  var ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    users: '<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>',
    user: '<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    compare: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    log: '<path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="9"/>',
    logout: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    download: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/>',
    file: '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    report: '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/><path d="M9 18v-3M12 18v-6M15 18v-4"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    phone: '<path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6A19.79 19.79 0 012.12 4.18 2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0122 16.92z"/>',
    mail: '<path d="M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z"/><path d="M22 6l-10 7L2 6"/>',
    whatsapp: '<path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/>',
    link: '<path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/>',
    refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z"/>',
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    kanban: '<rect x="3" y="3" width="5" height="18" rx="1.5"/><rect x="10" y="3" width="5" height="12" rx="1.5"/><rect x="17" y="3" width="4" height="8" rx="1.5"/>',
    note: '<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>',
    zoomin: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/>',
    zoomout: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M8 11h6"/>',
    external: '<path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
    key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.78 7.78 5.5 5.5 0 017.78-7.78zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    trend: '<path d="M23 6l-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    minus: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
    sparkle: '<path d="M12 3l1.9 5.8L20 10.7l-5.1 3.7 1.9 6-4.8-3.6-4.8 3.6 1.9-6L4 10.7l6.1-1.9z"/>'
  };
  function icon(name, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>'; }

  var STATUS = [
    { key: 'novo', label: 'Novo' },
    { key: 'em_analise', label: 'Em análise' },
    { key: 'entrevista', label: 'Entrevista' },
    { key: 'aprovado', label: 'Aprovado' },
    { key: 'contratado', label: 'Contratado' },
    { key: 'banco_talentos', label: 'Banco de talentos' },
    { key: 'reprovado', label: 'Não selecionado' }
  ];
  var STATUS_LABEL = {}; STATUS.forEach(function (s) { STATUS_LABEL[s.key] = s.label; });
  var TEST_LABEL = { pendente: 'Teste pendente', em_andamento: 'Em andamento', concluido: 'Teste concluído' };

  function statusPill(s) { return '<span class="pill st-' + esc(s) + '">' + esc(STATUS_LABEL[s] || s) + '</span>'; }
  function testPill(s) { return '<span class="pill ts-' + esc(s) + '">' + esc(TEST_LABEL[s] || s) + '</span>'; }

  /* ─── API ─── */
  function api(path, opts) {
    opts = opts || {};
    var headers = { 'X-Vogel-Admin': '1' };
    var body = opts.body;
    if (body && !(body instanceof FormData)) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
    return fetch('/api/admin' + path, { method: opts.method || 'GET', headers: headers, body: body, credentials: 'same-origin' })
      .then(function (r) {
        if (r.status === 401 && !opts.allow401) { root.VogelApp && root.VogelApp.onUnauthorized(); }
        var ct = r.headers.get('content-type') || '';
        var p = ct.indexOf('json') !== -1 ? r.json() : r.text();
        return p.then(function (data) {
          if (!r.ok) { var e = new Error((data && data.error) || 'Erro ' + r.status); e.status = r.status; throw e; }
          return data;
        });
      });
  }

  /* ─── Toast ─── */
  function toast(msg, type) {
    var box = document.querySelector('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    var t = document.createElement('div');
    t.className = 'toast ' + (type || '');
    t.innerHTML = icon(type === 'error' ? 'alert' : 'check') + '<span>' + esc(msg) + '</span>';
    box.appendChild(t);
    setTimeout(function () { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 300); }, type === 'error' ? 5000 : 3000);
  }

  /* ─── Modal ─── */
  function modal(opts) {
    var wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = '<div class="modal-bg"></div><div class="modal-box ' + (opts.wide ? 'wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.title) + '">' +
      '<div class="modal-head"><h3>' + esc(opts.title) + '</h3><button class="btn btn-ghost btn-sm btn-icon" data-close aria-label="Fechar">' + icon('close') + '</button></div>' +
      '<div class="modal-body">' + (opts.body || '') + '</div>' +
      (opts.foot !== false ? '<div class="modal-foot">' + (opts.foot || '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-ok>' + esc(opts.okLabel || 'Salvar') + '</button>') + '</div>' : '') +
      '</div>';
    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
    var prev = document.activeElement;
    function close() { wrap.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus(); if (opts.onClose) opts.onClose(); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    wrap.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
    wrap.querySelector('.modal-bg').addEventListener('click', close);
    var ok = wrap.querySelector('[data-ok]');
    if (ok && opts.onOk) ok.addEventListener('click', function () {
      ok.disabled = true;
      Promise.resolve(opts.onOk(wrap)).then(function (res) { if (res !== false) close(); else ok.disabled = false; })
        .catch(function (err) { ok.disabled = false; toast(err.message, 'error'); });
    });
    var first = wrap.querySelector('.modal-body input, .modal-body select, .modal-body textarea');
    setTimeout(function () { (first || wrap.querySelector('.modal-box')).focus(); }, 30);
    return { el: wrap, close: close };
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var done = false;
      var m = modal({
        title: opts.title,
        body: '<p class="muted">' + opts.message + '</p>',
        foot: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn ' + (opts.danger ? 'btn-danger solid' : 'btn-primary') + '" data-ok>' + esc(opts.okLabel || 'Confirmar') + '</button>',
        onOk: function () { done = true; resolve(true); },
        onClose: function () { if (!done) resolve(false); }
      });
      return m;
    });
  }

  /* ─── Formatadores ─── */
  function fmtDate(d, withTime) {
    if (!d) return '—';
    var dt = new Date(d);
    return dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + (withTime ? ' ' + dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
  }
  function fmtLongDate(d) { return new Date(d || Date.now()).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }); }
  function timeAgo(d) {
    if (!d) return '';
    var s = (Date.now() - new Date(d).getTime()) / 1000;
    if (s < 60) return 'agora';
    if (s < 3600) return Math.floor(s / 60) + ' min atrás';
    if (s < 86400) return Math.floor(s / 3600) + ' h atrás';
    if (s < 86400 * 30) return Math.floor(s / 86400) + ' d atrás';
    return fmtDate(d);
  }
  function fmtDuration(sec) {
    if (sec == null) return '—';
    if (sec < 60) return sec + ' s';
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m < 60) return m + ' min ' + (s ? s + ' s' : '');
    return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
  }
  function initials(name) { return String(name || '?').trim().split(/\s+/).filter(Boolean).map(function (p) { return p[0]; }).slice(0, 2).join(''); }
  function waLink(phone) { var d = String(phone || '').replace(/\D/g, ''); if (d.length <= 11) d = '55' + d; return 'https://wa.me/' + d; }
  function avatarColor(name) {
    var colors = ['#4a72b0', '#2E4A6B', '#3F9C74', '#D9822B', '#6a4fb0', '#11736b', '#a85b5b', '#5b7ba6'];
    var h = 0; String(name).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    return colors[h % colors.length];
  }
  function avatar(name, cls) { return '<span class="avatar ' + (cls || '') + '" style="background:' + avatarColor(name) + '">' + esc(initials(name)) + '</span>'; }

  function debounce(fn, ms) { var t; return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms); }; }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* */ } ta.remove();
    return Promise.resolve();
  }

  root.VogelUI = {
    esc: esc, icon: icon, api: api, toast: toast, modal: modal, confirm: confirmDialog,
    STATUS: STATUS, STATUS_LABEL: STATUS_LABEL, TEST_LABEL: TEST_LABEL, statusPill: statusPill, testPill: testPill,
    fmtDate: fmtDate, fmtLongDate: fmtLongDate, timeAgo: timeAgo, fmtDuration: fmtDuration, initials: initials, waLink: waLink, avatar: avatar,
    debounce: debounce, copyText: copyText
  };
})(typeof self !== 'undefined' ? self : this);
