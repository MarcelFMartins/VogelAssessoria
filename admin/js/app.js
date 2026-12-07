/* ===================================================
   VOGEL RH — Aplicação do painel (SPA com rotas por hash)
   =================================================== */
(function () {
  'use strict';
  var D = window.VogelDISC, C = window.VogelCharts, UI = window.VogelUI, A = window.VogelAnalysis;
  var esc = UI.esc, icon = UI.icon, api = UI.api;
  var COL = A.COLORS;

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  var state = { me: null, warnings: [], listView: localStorage.getItem('vogel_list_view') || 'lista', filters: { search: '', status: '', test: '', sort: 'recentes' } };
  var view = $('#view');

  /* ═══ AUTENTICAÇÃO ═══ */
  window.VogelApp = { onUnauthorized: function () { showLogin(); } };

  var REMEMBER_KEY = 'vogel_admin_email';

  function showLogin() {
    $('#app').hidden = true;
    $('#login').hidden = false;
    var saved = '';
    try { saved = localStorage.getItem(REMEMBER_KEY) || ''; } catch (e) {}
    if (saved && !$('#l-email').value) $('#l-email').value = saved;
    $('#l-remember').checked = Boolean(saved);
    setPassVisible(false);
    setTimeout(function () { ($('#l-email').value ? $('#l-pass') : $('#l-email')).focus(); }, 50);
  }

  /* Mostrar / ocultar senha */
  function setPassVisible(on) {
    var input = $('#l-pass'), btn = $('#l-pass-toggle');
    input.type = on ? 'text' : 'password';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Ocultar senha' : 'Mostrar senha');
    btn.title = on ? 'Ocultar senha' : 'Mostrar senha';
  }
  $('#l-pass-toggle').addEventListener('click', function () {
    var input = $('#l-pass');
    var pos = input.selectionStart;
    setPassVisible(input.type === 'password');
    input.focus();
    try { input.setSelectionRange(pos, pos); } catch (e) {}
  });

  /* Aviso de Caps Lock */
  function capsCheck(e) {
    if (e.getModifierState) $('#l-caps').hidden = !e.getModifierState('CapsLock');
  }
  $('#l-pass').addEventListener('keydown', capsCheck);
  $('#l-pass').addEventListener('keyup', capsCheck);
  $('#l-pass').addEventListener('blur', function () { $('#l-caps').hidden = true; });

  ['#l-email', '#l-pass'].forEach(function (sel) {
    $(sel).addEventListener('input', function () { $(sel).removeAttribute('aria-invalid'); $('#login-error').textContent = ''; });
  });

  function loginFail(msg, field) {
    $('#login-error').textContent = msg;
    if (field) { $(field).setAttribute('aria-invalid', 'true'); $(field).focus(); }
    var card = $('#login-form');
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
  }

  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var email = $('#l-email').value.trim(), pass = $('#l-pass').value;
    $('#login-error').textContent = '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return loginFail('Informe um e-mail válido.', '#l-email');
    if (!pass) return loginFail('Informe sua senha.', '#l-pass');
    var btn = $('#login-submit');
    btn.classList.add('loading'); btn.disabled = true;
    btn.querySelector('.lbl').textContent = 'Entrando…';
    api('/auth/login', { method: 'POST', body: { email: email, password: pass }, allow401: true })
      .then(function () {
        try {
          if ($('#l-remember').checked) localStorage.setItem(REMEMBER_KEY, email);
          else localStorage.removeItem(REMEMBER_KEY);
        } catch (err) {}
        $('#l-pass').value = '';
        setPassVisible(false);
        return boot();
      })
      .catch(function (err) { $('#l-pass').select(); loginFail(err.message, '#l-pass'); })
      .then(function () {
        btn.classList.remove('loading'); btn.disabled = false;
        btn.querySelector('.lbl').textContent = 'Entrar';
      });
  });

  function boot() {
    return api('/auth/me', { allow401: true }).then(function (r) {
      state.me = r.user;
      state.warnings = r.warnings || [];
      $('#login').hidden = true;
      $('#app').hidden = false;
      $('#sb-name').textContent = r.user.name;
      $('#sb-avatar').innerHTML = UI.avatar(r.user.name);
      route();
    }).catch(function () { showLogin(); });
  }

  $('#logout').innerHTML = icon('logout');
  $('#logout').addEventListener('click', function () {
    api('/auth/logout', { method: 'POST' }).finally(function () { location.hash = '#/'; showLogin(); });
  });
  $('#menu-btn').innerHTML = icon('menu');
  $('#menu-btn').addEventListener('click', function () { $('#app').classList.add('nav-open'); });
  $('#backdrop').addEventListener('click', function () { $('#app').classList.remove('nav-open'); });

  /* ═══ NAVEGAÇÃO ═══ */
  var NAV = [
    { section: 'Recrutamento' },
    { href: '#/', icon: 'dashboard', label: 'Painel', match: /^#\/?$/ },
    { href: '#/candidatos', icon: 'users', label: 'Candidatos', match: /^#\/candidatos/ },
    { href: '#/comparativo', icon: 'compare', label: 'Comparativo DISC', match: /^#\/comparativo/ },
    { section: 'Administração' },
    { href: '#/usuarios', icon: 'shield', label: 'Usuários', match: /^#\/usuarios/ },
    { href: '#/atividades', icon: 'log', label: 'Histórico', match: /^#\/atividades/ },
    { href: '#/conta', icon: 'user', label: 'Minha conta', match: /^#\/conta/ },
    { section: 'Atalhos' },
    { href: '/trabalhe-conosco', icon: 'external', label: 'Página Trabalhe Conosco', external: true }
  ];
  function renderNav() {
    var h = location.hash || '#/';
    $('#sb-nav').innerHTML = NAV.map(function (n) {
      if (n.section) return '<div class="sb-section">' + n.section + '</div>';
      var active = n.match && n.match.test(h);
      return '<a class="sb-link' + (active ? ' active' : '') + '" href="' + n.href + '"' + (n.external ? ' target="_blank" rel="noopener"' : '') + (active ? ' aria-current="page"' : '') + '>' + icon(n.icon) + '<span>' + n.label + '</span></a>';
    }).join('');
  }

  function setTitle(title, actions) {
    $('#page-title').innerHTML = title;
    $('#top-actions').innerHTML = actions || '';
    document.title = $('#page-title').textContent + ' · Vogel RH';
  }

  function loading() {
    view.innerHTML = '<div class="grid g-4 kpis">' + '<div class="skeleton" style="height:96px"></div>'.repeat(4) + '</div><div class="skeleton mt-2" style="height:320px"></div>';
  }

  function route() {
    $('#app').classList.remove('nav-open');
    renderNav();
    var h = (location.hash || '#/').replace(/^#/, '');
    var parts = h.split('?')[0].split('/').filter(Boolean);
    window.scrollTo(0, 0);
    loading();
    var p;
    if (!parts.length) p = pageDashboard();
    else if (parts[0] === 'candidatos' && parts[1]) p = pageCandidate(Number(parts[1]), parts[2] || 'resumo');
    else if (parts[0] === 'candidatos') p = pageCandidates();
    else if (parts[0] === 'comparativo') p = pageCompare();
    else if (parts[0] === 'usuarios') p = pageUsers();
    else if (parts[0] === 'atividades') p = pageActivity();
    else if (parts[0] === 'conta') p = pageAccount();
    else { location.hash = '#/'; return; }
    Promise.resolve(p).catch(function (err) {
      if (err.status === 401) return;
      view.innerHTML = '<div class="card empty">' + icon('alert') + '<strong>Não foi possível carregar</strong>' + esc(err.message) + '</div>';
    });
  }
  window.addEventListener('hashchange', function () { if (state.me) route(); });

  function warningsHtml() {
    return state.warnings.map(function (w) { return '<div class="banner warn">' + icon('alert') + '<span>' + esc(w) + '</span></div>'; }).join('');
  }

  /* ═══ PAINEL ═══ */
  function pageDashboard() {
    setTitle('Painel', '<a class="btn btn-primary btn-sm" href="#/candidatos">' + icon('users') + '<span>Candidatos</span></a>');
    return api('/stats').then(function (s) {
      var pending = (s.byTest.pendente || 0) + (s.byTest.em_andamento || 0);
      var rate = s.total ? s.completed / s.total * 100 : 0;
      var series = [];
      if (s.averagePct) series.push({ label: 'Média candidatos', color: COL.candidate, pct: s.averagePct, cand: true });
      series.push({ label: 'Matheus', color: COL.matheus, pct: D.referencePct('matheus') });
      series.push({ label: 'Monica', color: COL.monica, pct: D.referencePct('monica') });
      series.push({ label: 'Ref. da vaga', color: COL.vaga, pct: D.JOB_REFERENCE.pct, dashed: true });
      var primTotal = D.DIM_ORDER.reduce(function (a, k) { return a + s.byPrimary[k]; }, 0);
      var primPct = {}; D.DIM_ORDER.forEach(function (k) { primPct[k] = primTotal ? s.byPrimary[k] / primTotal * 100 : 0; });

      view.innerHTML = warningsHtml() +
        '<div class="grid g-4 kpis">' +
        kpi('inbox', 'tone-blue', 'Candidaturas', s.total, '+' + s.last7 + ' nos últimos 7 dias') +
        kpi('check', 'tone-green', 'Testes concluídos', s.completed, D.fmtPct(rate, 0) + ' de conclusão') +
        kpi('clock', 'tone-amber', 'Aguardando teste', pending, (s.byTest.em_andamento || 0) + ' em andamento') +
        kpi('target', 'tone-violet', 'Em entrevista', s.byStatus.entrevista || 0, (s.byStatus.aprovado || 0) + ' aprovado(s) · ' + (s.byStatus.contratado || 0) + ' contratado(s)') +
        '</div>' +
        '<div class="grid g-main mt-2">' +
        card('Candidaturas e testes · últimos 30 dias', C.timeline(s.timeline) + '<div class="legend mt-1"><span><i style="background:#4a72b0"></i>Candidaturas</span><span><i style="background:#7fc3a1"></i>Testes concluídos</span></div>') +
        card('Funil por status', '<div class="stack" style="gap:.8rem">' + UI.STATUS.map(function (st) {
          var n = s.byStatus[st.key] || 0;
          return '<a href="#/candidatos" data-status="' + st.key + '" style="text-decoration:none;color:inherit">' + C.meter(st.label, s.total ? n / s.total * 100 : 0, statusColor(st.key), n + ' cand.') + '</a>';
        }).join('') + '</div>') +
        '</div>' +
        '<div class="grid g-main mt-2">' +
        card('Perfil médio dos candidatos × gestão × vaga', s.averagePct ? C.legend(series) + '<div class="mt-2">' + C.compareBars(series) + '</div>' : emptyBox('report', 'Sem testes concluídos', 'Os comparativos aparecem quando os candidatos responderem ao questionário.'), s.completed ? s.completed + ' teste(s)' : '') +
        card('Dimensão predominante dos candidatos', primTotal ? '<div class="donut-wrap" style="justify-content:center">' + C.donut(primPct, { size: 170, label: String(primTotal), sub: 'candidatos' }) +
          '<div class="donut-legend">' + D.DIM_ORDER.map(function (k) { return '<div><i style="background:' + D.DIMS[k].color + '"></i>' + D.DIMS[k].name + '<b>' + s.byPrimary[k] + '</b></div>'; }).join('') + '</div></div>' +
          '<div class="mt-2 small muted">Perfis mais frequentes: ' + Object.keys(s.byProfile).sort(function (a, b) { return s.byProfile[b] - s.byProfile[a]; }).slice(0, 5).map(function (p) { return '<span class="profile-chip" style="margin:2px">' + esc(p) + '</span> ' + s.byProfile[p]; }).join(' &nbsp; ') + '</div>'
          : emptyBox('target', 'Sem dados', 'Nenhum teste concluído ainda.')) +
        '</div>' +
        '<div class="grid g-3 mt-2">' +
        card('Candidaturas recentes', s.recent.length ? '<div class="stack" style="gap:.2rem">' + s.recent.map(function (r) {
          return '<a class="row" style="padding:.45rem 0;text-decoration:none;color:inherit;flex-wrap:nowrap" href="#/candidatos/' + r.id + '">' + UI.avatar(r.name) +
            '<div style="min-width:0;flex:1"><strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(r.name) + '</strong><span class="small faint">' + UI.timeAgo(r.created_at) + '</span></div>' +
            (r.profile ? '<span class="profile-chip">' + esc(r.profile) + '</span>' : UI.testPill(r.test_status)) + '</a>';
        }).join('') + '</div>' : emptyBox('inbox', 'Nenhuma candidatura', 'Divulgue a página Trabalhe Conosco.')) +
        card('Melhores avaliações de competências', s.topCompetency.length ? '<div class="stack" style="gap:.6rem">' + s.topCompetency.map(function (t, i) {
          return '<a class="row" style="text-decoration:none;color:inherit;flex-wrap:nowrap" href="#/candidatos/' + t.id + '/avaliacao"><span class="faint" style="width:18px">' + (i + 1) + '</span>' + C.ring(t.score) + '<strong style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(t.name) + '</strong></a>';
        }).join('') + '</div>' : emptyBox('star', 'Sem avaliações', 'Avalie competências após a entrevista.')) +
        card('Atividade recente', s.activity.length ? activityList(s.activity) : emptyBox('log', 'Sem atividade', '')) +
        '</div>';
      $$('[data-status]', view).forEach(function (a) { a.addEventListener('click', function () { state.filters.status = a.dataset.status; }); });
    });
  }

  function statusColor(k) { return { novo: '#4a72b0', em_analise: '#6a4fb0', entrevista: '#d99a1e', aprovado: '#1e7f43', contratado: '#11736b', banco_talentos: '#8d99ab', reprovado: '#c0392b' }[k]; }
  function kpi(ic, tone, label, value, sub) {
    return '<div class="card kpi"><span class="kpi-icon ' + tone + '">' + icon(ic) + '</span><div><div class="kpi-label">' + label + '</div><div class="kpi-value">' + value + '</div><div class="kpi-sub">' + sub + '</div></div></div>';
  }
  function card(title, body, hint, cls) {
    return '<section class="card ' + (cls || '') + '"><div class="card-head"><h2>' + title + '</h2>' + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div><div class="card-body">' + body + '</div></section>';
  }
  function emptyBox(ic, title, text) { return '<div class="empty">' + icon(ic) + '<strong>' + title + '</strong>' + text + '</div>'; }
  var ACT_ICON = { candidatura: 'inbox', teste_concluido: 'check', status: 'trend', edicao: 'edit', curriculo: 'file', teste_reiniciado: 'refresh', cadastro_manual: 'plus', candidato_excluido: 'trash', usuario_criado: 'shield', usuario_editado: 'shield', usuario_excluido: 'shield' };
  function activityList(rows) {
    return '<div class="timeline">' + rows.map(function (a) {
      return '<div class="tl-item"><span class="tl-dot">' + icon(ACT_ICON[a.action] || 'log') + '</span><div class="tl-body">' +
        (a.candidate_id && a.candidate_name ? '<a href="#/candidatos/' + a.candidate_id + '"><strong>' + esc(a.candidate_name) + '</strong></a> · ' : '') + esc(a.details || a.action) +
        '<small>' + UI.timeAgo(a.created_at) + (a.user_name || a.userName ? ' · ' + esc(a.user_name || a.userName) : '') + '</small></div></div>';
    }).join('') + '</div>';
  }

  /* ═══ CANDIDATOS ═══ */
  var listCache = [];
  function pageCandidates() {
    setTitle('Candidatos',
      '<a class="btn btn-ghost btn-sm" href="/api/admin/export.csv">' + icon('download') + '<span>CSV</span></a>' +
      '<button class="btn btn-primary btn-sm" id="new-cand">' + icon('plus') + '<span>Novo</span></button>');
    $('#new-cand').addEventListener('click', newCandidateModal);
    return api('/candidates').then(function (r) {
      listCache = r.candidates;
      var f = state.filters;
      view.innerHTML =
        '<div class="toolbar">' +
        '<div class="search">' + icon('search') + '<input class="input" id="f-search" type="search" placeholder="Buscar por nome, e-mail ou celular" value="' + esc(f.search) + '" aria-label="Buscar candidatos"/></div>' +
        '<select class="select" id="f-status" aria-label="Filtrar por status"><option value="">Todos os status</option>' + UI.STATUS.map(function (s) { return '<option value="' + s.key + '"' + (f.status === s.key ? ' selected' : '') + '>' + s.label + '</option>'; }).join('') + '</select>' +
        '<select class="select" id="f-test" aria-label="Filtrar por teste"><option value="">Todos os testes</option>' + Object.keys(UI.TEST_LABEL).map(function (k) { return '<option value="' + k + '"' + (f.test === k ? ' selected' : '') + '>' + UI.TEST_LABEL[k] + '</option>'; }).join('') + '</select>' +
        '<select class="select" id="f-sort" aria-label="Ordenar"><option value="recentes">Mais recentes</option><option value="nome">Nome (A–Z)</option><option value="vaga">Aderência à vaga</option><option value="gestao">Aderência à gestão</option><option value="competencias">Competências</option><option value="avaliacao">Avaliação (estrelas)</option></select>' +
        '<div class="seg" role="group" aria-label="Visualização"><button data-view="lista">' + icon('list') + 'Lista</button><button data-view="kanban">' + icon('kanban') + 'Kanban</button></div>' +
        '</div><div id="list-area"></div>';
      $('#f-sort').value = f.sort;
      $('#f-search').addEventListener('input', UI.debounce(function (e) { f.search = e.target.value; drawList(); }, 150));
      $('#f-status').addEventListener('change', function (e) { f.status = e.target.value; drawList(); });
      $('#f-test').addEventListener('change', function (e) { f.test = e.target.value; drawList(); });
      $('#f-sort').addEventListener('change', function (e) { f.sort = e.target.value; drawList(); });
      $$('.seg button', view).forEach(function (b) {
        b.classList.toggle('active', b.dataset.view === state.listView);
        b.addEventListener('click', function () {
          state.listView = b.dataset.view; localStorage.setItem('vogel_list_view', state.listView);
          $$('.seg button', view).forEach(function (x) { x.classList.toggle('active', x === b); });
          drawList();
        });
      });
      drawList();
    });
  }

  function filtered() {
    var f = state.filters;
    var q = f.search.trim().toLowerCase();
    var qd = q.replace(/\D/g, '');
    var rows = listCache.filter(function (c) {
      if (f.status && c.status !== f.status && state.listView !== 'kanban') return false;
      if (f.test && c.testStatus !== f.test) return false;
      if (q) {
        var hay = (c.name + ' ' + c.email).toLowerCase();
        if (hay.indexOf(q) === -1 && !(qd.length >= 4 && c.phone.replace(/\D/g, '').indexOf(qd) !== -1)) return false;
      }
      return true;
    });
    var gestao = D.managementAverage();
    var key = {
      recentes: function (c) { return -new Date(c.createdAt).getTime(); },
      nome: function (c) { return c.name.toLowerCase(); },
      vaga: function (c) { return c.pct ? -D.similarity(c.pct, D.JOB_REFERENCE.pct) : 1; },
      gestao: function (c) { return c.pct ? -D.similarity(c.pct, gestao) : 1; },
      competencias: function (c) { return c.competencyScore != null ? -c.competencyScore : 1; },
      avaliacao: function (c) { return -c.rating; }
    }[f.sort] || function (c) { return -new Date(c.createdAt).getTime(); };
    return rows.sort(function (a, b) { var x = key(a), y = key(b); return x < y ? -1 : x > y ? 1 : 0; });
  }

  function drawList() {
    var area = $('#list-area');
    if (!area) return;
    var rows = filtered();
    if (!listCache.length) { area.innerHTML = '<div class="card">' + emptyBox('inbox', 'Nenhum candidato ainda', 'As candidaturas enviadas pela página <a href="/trabalhe-conosco" target="_blank">Trabalhe Conosco</a> aparecerão aqui.') + '</div>'; return; }
    if (state.listView === 'kanban') return drawKanban(area, rows);
    if (!rows.length) { area.innerHTML = '<div class="card">' + emptyBox('search', 'Nenhum resultado', 'Ajuste a busca ou os filtros.') + '</div>'; return; }
    area.innerHTML = '<div class="card"><div class="card-head"><h2>' + rows.length + ' candidato' + (rows.length > 1 ? 's' : '') + '</h2><span class="hint">Aderência = sobreposição da distribuição DISC (0–100%)</span></div><div class="table-wrap"><table class="tbl cards"><thead><tr>' +
      '<th>Candidato</th><th>Status</th><th>Teste</th><th>DISC</th><th class="num">Ader. vaga</th><th class="num">Ader. gestão</th><th class="num">Compet.</th><th>Cadastro</th><th></th></tr></thead><tbody>' +
      rows.map(function (c) {
        var simV = c.pct ? D.fmtPct(D.similarity(c.pct, D.JOB_REFERENCE.pct), 1) : '—';
        var simG = c.pct ? D.fmtPct(D.similarity(c.pct, D.managementAverage()), 1) : '—';
        return '<tr class="click" data-id="' + c.id + '">' +
          '<td class="span2"><div class="cand-cell">' + UI.avatar(c.name) + '<div style="min-width:0"><strong>' + esc(c.name) + (c.duplicate ? '<span class="flag" title="Mais de uma candidatura com este e-mail">2ª+</span>' : '') + '</strong><span>' + esc(c.email) + '</span><span>' + esc(c.phone) + '</span></div></div></td>' +
          '<td data-label="Status">' + UI.statusPill(c.status) + '</td>' +
          '<td data-label="Teste">' + (c.profile ? '<span class="profile-chip">' + esc(c.profile) + '</span>' : UI.testPill(c.testStatus)) + '</td>' +
          '<td data-label="DISC">' + C.strip(c.pct) + '</td>' +
          '<td class="num" data-label="Ader. vaga">' + simV + '</td>' +
          '<td class="num" data-label="Ader. gestão">' + simG + '</td>' +
          '<td class="num" data-label="Competências">' + C.ring(c.competencyScore) + '</td>' +
          '<td class="nowrap" data-label="Cadastro">' + UI.fmtDate(c.createdAt) + '</td>' +
          '<td class="nowrap hide-sm"><div class="row" style="flex-wrap:nowrap;gap:.3rem">' +
          (c.hasResume ? '<a class="btn btn-ghost btn-sm btn-icon" href="#/candidatos/' + c.id + '/curriculo" title="Ver currículo" aria-label="Ver currículo">' + icon('file') + '</a>' : '') +
          (c.pct ? '<a class="btn btn-ghost btn-sm btn-icon" href="/admin/relatorio.html?id=' + c.id + '" target="_blank" title="Relatório" aria-label="Relatório">' + icon('report') + '</a>' : '') +
          '</div></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    $$('tr.click', area).forEach(function (tr) {
      tr.addEventListener('click', function (e) { if (e.target.closest('a,button')) return; location.hash = '#/candidatos/' + tr.dataset.id; });
    });
  }

  function drawKanban(area, rows) {
    area.innerHTML = '<div class="kanban">' + UI.STATUS.map(function (st) {
      var items = rows.filter(function (c) { return c.status === st.key; });
      return '<div class="kcol" data-status="' + st.key + '"><div class="kcol-head">' + UI.statusPill(st.key) + '<span class="n">' + items.length + '</span></div>' +
        items.map(function (c) {
          return '<div class="kcard" draggable="true" data-id="' + c.id + '"><strong>' + esc(c.name) + '</strong>' +
            '<div class="meta">' + (c.profile ? '<span class="profile-chip">' + esc(c.profile) + '</span>' + C.strip(c.pct) : UI.testPill(c.testStatus)) + '</div>' +
            '<div class="meta">' + stars(c.rating, true) + '<span>' + UI.fmtDate(c.createdAt) + '</span></div>' +
            '<select class="select" aria-label="Mover ' + esc(c.name) + '">' + UI.STATUS.map(function (s) { return '<option value="' + s.key + '"' + (s.key === c.status ? ' selected' : '') + '>' + s.label + '</option>'; }).join('') + '</select>' +
            '</div>';
        }).join('') + '</div>';
    }).join('') + '</div>';
    var dragId = null;
    $$('.kcard', area).forEach(function (k) {
      k.addEventListener('dragstart', function (e) { dragId = k.dataset.id; k.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
      k.addEventListener('dragend', function () { k.classList.remove('dragging'); });
      k.addEventListener('click', function (e) { if (e.target.closest('select')) return; location.hash = '#/candidatos/' + k.dataset.id; });
      $('select', k).addEventListener('change', function (e) { moveStatus(k.dataset.id, e.target.value); });
    });
    $$('.kcol', area).forEach(function (col) {
      col.addEventListener('dragover', function (e) { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', function () { col.classList.remove('over'); });
      col.addEventListener('drop', function (e) { e.preventDefault(); col.classList.remove('over'); var id = e.dataTransfer.getData('text/plain') || dragId; if (id) moveStatus(id, col.dataset.status); });
    });
  }

  function moveStatus(id, status) {
    var c = listCache.find(function (x) { return String(x.id) === String(id); });
    if (!c || c.status === status) return;
    var prev = c.status;
    c.status = status;
    drawList();
    api('/candidates/' + id, { method: 'PATCH', body: { status: status } })
      .then(function () { UI.toast(c.name.split(' ')[0] + ' → ' + UI.STATUS_LABEL[status], 'success'); })
      .catch(function (err) { c.status = prev; drawList(); UI.toast(err.message, 'error'); });
  }

  function stars(n, readonly) {
    var h = '<span class="stars' + (readonly ? ' readonly' : '') + '" role="' + (readonly ? 'img' : 'group') + '" aria-label="Avaliação ' + n + ' de 5">';
    for (var i = 1; i <= 5; i++) h += '<button type="button" data-star="' + i + '" class="' + (i <= n ? 'on' : '') + '"' + (readonly ? ' tabindex="-1" disabled' : ' aria-label="' + i + ' estrela' + (i > 1 ? 's' : '') + '"') + '><svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg></button>';
    return h + '</span>';
  }

  function answersEditor(answers) {
    return '<div class="answer-edit">' + D.QUESTIONS.map(function (q, i) {
      return '<label title="' + esc(q.text) + '"><span>Q' + String(i + 1).padStart(2, '0') + '</span><select class="select" data-q="' + i + '"><option value="">—</option>' +
        D.LETTERS.map(function (L) { return '<option' + (answers && answers[i] === L ? ' selected' : '') + '>' + L + '</option>'; }).join('') + '</select></label>';
    }).join('') + '</div>';
  }
  function readAnswers(root) {
    var vals = $$('[data-q]', root).map(function (s) { return s.value; });
    return vals.every(Boolean) ? vals : vals.some(Boolean) ? 'partial' : null;
  }

  function newCandidateModal() {
    UI.modal({
      title: 'Novo candidato', wide: true, okLabel: 'Cadastrar',
      body: '<div class="form-grid">' +
        '<div class="field full"><label>Nome completo</label><input class="input" name="name" autocomplete="off"/></div>' +
        '<div class="field"><label>Celular</label><input class="input" name="phone" inputmode="tel" placeholder="(00) 00000-0000"/></div>' +
        '<div class="field"><label>E-mail</label><input class="input" name="email" type="email"/></div>' +
        '<div class="field"><label>Vaga</label><input class="input" name="position" placeholder="Auxiliar Administrativo"/></div>' +
        '<div class="field"><label>Currículo (PDF, opcional)</label><input class="input" name="resume" type="file" accept="application/pdf,.pdf"/></div>' +
        '<div class="field full"><label>Respostas do questionário (opcional — para testes aplicados em papel)</label><p class="small faint">Preencha as 16 respostas ou deixe em branco para enviar o link do teste ao candidato.</p>' + answersEditor(null) + '</div>' +
        '</div>',
      onOk: function (m) {
        var el = m.el;
        var ans = readAnswers(el);
        if (ans === 'partial') throw new Error('Preencha as 16 respostas ou deixe todas em branco.');
        var body = { name: $('[name=name]', el).value, phone: $('[name=phone]', el).value, email: $('[name=email]', el).value, position: $('[name=position]', el).value };
        if (ans) body.answers = ans;
        var file = $('[name=resume]', el).files[0];
        return api('/candidates', { method: 'POST', body: body }).then(function (r) {
          if (!file) return r;
          var fd = new FormData(); fd.append('resume', file);
          return api('/candidates/' + r.candidate.id + '/resume', { method: 'POST', body: fd }).then(function () { return r; });
        }).then(function (r) {
          UI.toast('Candidato cadastrado.', 'success');
          location.hash = '#/candidatos/' + r.candidate.id;
        });
      }
    });
  }

  /* ═══ DETALHE DO CANDIDATO ═══ */
  var TABS = [
    { key: 'resumo', label: 'Resumo' },
    { key: 'curriculo', label: 'Currículo' },
    { key: 'disc', label: 'Perfil DISC' },
    { key: 'avaliacao', label: 'Avaliação' },
    { key: 'swot', label: 'SWOT & estratégia' },
    { key: 'notas', label: 'Anotações' }
  ];

  function pageCandidate(id, tab) {
    return Promise.all([api('/candidates/' + id), api('/disc/population')]).then(function (res) {
      var c = res[0].candidate;
      var pop = res[1].candidates;
      var publicUrl = res[0].publicUrl || location.origin;
      c.competencyScore = c.competencyScore != null ? c.competencyScore : null;
      var an = c.pct ? A.analyze(c, pop) : null;
      setTitle('<span class="crumb"><a href="#/candidatos">Candidatos</a> / </span>' + esc(c.name.split(' ')[0]),
        c.pct ? '<a class="btn btn-primary btn-sm" href="/admin/relatorio.html?id=' + c.id + '" target="_blank">' + icon('report') + '<span>Relatório</span></a>' : '');
      var testLink = publicUrl + '/trabalhe-conosco?teste=' + encodeURIComponent(c.testToken);

      view.innerHTML =
        '<section class="card">' +
        '<div class="cand-head">' + UI.avatar(c.name, 'lg') +
        '<div style="min-width:0;flex:1"><h2>' + esc(c.name) + '</h2>' +
        '<div class="contacts">' +
        '<a href="' + UI.waLink(c.phone) + '" target="_blank" rel="noopener">' + icon('whatsapp') + esc(c.phone) + '</a>' +
        '<a href="mailto:' + esc(c.email) + '">' + icon('mail') + esc(c.email) + '</a>' +
        '<span class="faint small">' + esc(c.position || '') + ' · ' + (c.source === 'manual' ? 'cadastro manual' : 'via site') + ' · ' + UI.fmtDate(c.createdAt, true) + '</span>' +
        '</div></div>' +
        '<div class="cand-actions">' +
        (c.pct ? '<a class="btn btn-ghost btn-sm" href="/admin/relatorio.html?id=' + c.id + '&tipo=devolutiva" target="_blank">' + icon('print') + '<span>Devolutiva</span></a>' : '') +
        (c.testStatus !== 'concluido' ? '<button class="btn btn-soft btn-sm" id="copy-link">' + icon('link') + '<span>Link do teste</span></button>' : '') +
        '<button class="btn btn-ghost btn-sm" id="edit-cand">' + icon('edit') + '<span>Editar</span></button>' +
        '<button class="btn btn-danger btn-sm" id="del-cand">' + icon('trash') + '<span>Excluir</span></button>' +
        '</div></div>' +
        '<div class="cand-meta-bar">' +
        '<div class="field"><label for="c-status">Status</label><select class="select" id="c-status">' + UI.STATUS.map(function (s) { return '<option value="' + s.key + '"' + (s.key === c.status ? ' selected' : '') + '>' + s.label + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><span class="label">Avaliação</span><span id="c-stars">' + stars(c.rating) + '</span></div>' +
        '<div class="field"><span class="label">Teste</span>' + UI.testPill(c.testStatus) + (c.profile ? ' <span class="profile-chip">' + esc(c.profile) + '</span>' : '') + '</div>' +
        '<div class="field" style="flex:1;min-width:220px"><span class="label">Etiquetas</span><div class="tag-list" id="c-tags"></div></div>' +
        '</div></section>' +
        (c.related && c.related.length ? '<div class="banner info mt-2">' + icon('alert') + '<span>Este candidato possui outra(s) candidatura(s) com o mesmo e-mail ou celular: ' + c.related.map(function (r) { return '<a href="#/candidatos/' + r.id + '">' + esc(r.name) + ' (' + UI.fmtDate(r.created_at) + ')</a>'; }).join(', ') + '</span></div>' : '') +
        '<nav class="tabs mt-2" role="tablist">' + TABS.map(function (t) {
          var badge = t.key === 'notas' && c.notes.length ? ' <span class="badge">' + c.notes.length + '</span>' : '';
          return '<button role="tab" data-tab="' + t.key + '" aria-selected="' + (t.key === tab) + '" class="' + (t.key === tab ? 'active' : '') + '">' + t.label + badge + '</button>';
        }).join('') + '</nav><div id="tab-body"></div>';

      // Cabeçalho: ações
      $('#c-status').addEventListener('change', function (e) {
        patch(c, { status: e.target.value }).then(function () { c.status = e.target.value; UI.toast('Status atualizado.', 'success'); });
      });
      $('#c-stars').addEventListener('click', function (e) {
        var b = e.target.closest('[data-star]'); if (!b) return;
        var n = Number(b.dataset.star); if (n === c.rating) n = 0;
        patch(c, { rating: n }).then(function () { c.rating = n; $('#c-stars').innerHTML = stars(n); });
      });
      drawTags(c);
      var cl = $('#copy-link');
      if (cl) cl.addEventListener('click', function () {
        UI.copyText(testLink).then(function () { UI.toast('Link do questionário copiado. Envie ao candidato.', 'success'); });
      });
      $('#edit-cand').addEventListener('click', function () { editCandidateModal(c); });
      $('#del-cand').addEventListener('click', function () {
        UI.confirm({ title: 'Excluir candidato', danger: true, okLabel: 'Excluir definitivamente', message: 'Excluir <strong>' + esc(c.name) + '</strong>, o currículo, as respostas, anotações e histórico? Esta ação não pode ser desfeita.' })
          .then(function (ok) { if (!ok) return; return api('/candidates/' + c.id, { method: 'DELETE' }).then(function () { UI.toast('Candidato excluído.', 'success'); location.hash = '#/candidatos'; }); })
          .catch(function (err) { UI.toast(err.message, 'error'); });
      });
      $$('.tabs button', view).forEach(function (b) {
        b.addEventListener('click', function () {
          history.replaceState(null, '', '#/candidatos/' + c.id + (b.dataset.tab === 'resumo' ? '' : '/' + b.dataset.tab));
          $$('.tabs button', view).forEach(function (x) { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', x === b); });
          drawTab(b.dataset.tab, c, an, pop, testLink);
        });
      });
      drawTab(tab, c, an, pop, testLink);
    });
  }

  function patch(c, body) {
    return api('/candidates/' + c.id, { method: 'PATCH', body: body }).catch(function (err) { UI.toast(err.message, 'error'); throw err; });
  }

  function drawTags(c) {
    var box = $('#c-tags');
    box.innerHTML = c.tags.map(function (t, i) { return '<span class="tag">' + esc(t) + '<button data-rm="' + i + '" aria-label="Remover etiqueta ' + esc(t) + '">×</button></span>'; }).join('') +
      '<input class="tag-input" placeholder="+ etiqueta" maxlength="40" aria-label="Adicionar etiqueta"/>';
    $$('[data-rm]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var tags = c.tags.slice(); tags.splice(Number(b.dataset.rm), 1);
        patch(c, { tags: tags }).then(function () { c.tags = tags; drawTags(c); });
      });
    });
    $('.tag-input', box).addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var v = e.target.value.trim(); if (!v || c.tags.indexOf(v) !== -1) return;
      var tags = c.tags.concat([v]);
      patch(c, { tags: tags }).then(function () { c.tags = tags; drawTags(c); $('.tag-input', box).focus(); });
    });
  }

  function editCandidateModal(c) {
    UI.modal({
      title: 'Editar candidato',
      body: '<div class="form-grid">' +
        '<div class="field full"><label>Nome completo</label><input class="input" name="name" value="' + esc(c.name) + '"/></div>' +
        '<div class="field"><label>Celular</label><input class="input" name="phone" value="' + esc(c.phone) + '"/></div>' +
        '<div class="field"><label>E-mail</label><input class="input" name="email" type="email" value="' + esc(c.email) + '"/></div>' +
        '<div class="field full"><label>Vaga</label><input class="input" name="position" value="' + esc(c.position) + '"/></div></div>',
      onOk: function (m) {
        var el = m.el;
        return api('/candidates/' + c.id, { method: 'PATCH', body: { name: $('[name=name]', el).value, phone: $('[name=phone]', el).value, email: $('[name=email]', el).value, position: $('[name=position]', el).value } })
          .then(function () { UI.toast('Dados atualizados.', 'success'); route(); });
      }
    });
  }

  function drawTab(tab, c, an, pop, testLink) {
    var body = $('#tab-body');
    var fn = { resumo: tabSummary, curriculo: tabResume, disc: tabDisc, avaliacao: tabEvaluation, swot: tabSwot, notas: tabNotes }[tab] || tabSummary;
    fn(body, c, an, pop, testLink);
  }

  function noTest(c, testLink) {
    return '<div class="card">' + emptyBox('clock', c.testStatus === 'em_andamento' ? 'Questionário em andamento' : 'Questionário ainda não respondido',
      'Envie o link ao candidato para que ele responda pelo celular ou computador.<div class="row mt-2" style="justify-content:center"><input class="input" readonly value="' + esc(testLink) + '" style="max-width:480px" onclick="this.select()"/>' +
      '<a class="btn btn-soft" target="_blank" rel="noopener" href="' + UI.waLink(c.phone) + '?text=' + encodeURIComponent('Olá, ' + c.name.split(' ')[0] + '! Para concluir sua candidatura na Vogel, responda ao questionário de perfil comportamental (5 a 10 minutos): ' + testLink) + '">' + icon('whatsapp') + 'Enviar por WhatsApp</a></div>' +
      '<p class="small faint mt-2">Também é possível lançar as respostas manualmente na aba <a href="#/candidatos/' + c.id + '/disc">Perfil DISC</a>.</p>') + '</div>';
  }

  /* — Resumo — */
  function tabSummary(body, c, an, pop, testLink) {
    var info = '<dl class="dl">' +
      '<dt>Cadastro</dt><dd>' + UI.fmtDate(c.createdAt, true) + '</dd>' +
      '<dt>Origem</dt><dd>' + (c.source === 'manual' ? 'Cadastro manual' : 'Página Trabalhe Conosco') + '</dd>' +
      '<dt>Consentimento LGPD</dt><dd>' + (c.consentAt ? UI.fmtDate(c.consentAt, true) : '—') + '</dd>' +
      '<dt>Teste iniciado</dt><dd>' + UI.fmtDate(c.testStartedAt, true) + '</dd>' +
      '<dt>Teste concluído</dt><dd>' + UI.fmtDate(c.testCompletedAt, true) + '</dd>' +
      '<dt>Tempo de resposta</dt><dd>' + UI.fmtDuration(c.testDurationSec) + '</dd>' +
      '<dt>Currículo</dt><dd>' + (c.resume ? '<a href="#/candidatos/' + c.id + '/curriculo">' + esc(c.resume.filename) + '</a> <span class="faint small">(' + Math.max(1, Math.round(c.resume.size / 1024)) + ' KB)</span>' : '<span class="faint">Não enviado</span>') + '</dd>' +
      '<dt>Competências</dt><dd>' + (c.competencyScore != null ? c.competencyScore.toString().replace('.', ',') + ' / 100' : '<a href="#/candidatos/' + c.id + '/avaliacao">Avaliar</a>') + '</dd>' +
      '</dl>';
    if (!an) { body.innerHTML = '<div class="grid g-main">' + noTest(c, testLink) + card('Informações', info) + '</div>'; return; }

    var percRows = D.DIM_ORDER.map(function (k) {
      var p = an.percentiles[k];
      return '<tr><td class="nowrap" title="' + D.DIMS[k].name + '"><strong style="color:' + D.DIMS[k].color + '">' + k + '</strong> <span class="small">' + D.DIMS[k].name + '</span></td><td class="num">' + D.fmtPct(an.pct[k]) + '</td><td class="num">' + (an.poolAvg ? D.fmtPct(an.poolAvg[k]) : '—') + '</td><td class="num">' + (p == null ? '—' : 'P' + Math.round(p)) + '</td></tr>';
    }).join('');
    function rk(r) { return r ? r.position + 'º de ' + r.total : '—'; }

    body.innerHTML = '<div class="grid g-main">' +
      '<div class="stack">' +
      card('Perfil DISC', '<div class="donut-wrap">' + C.donut(an.pct, { size: 160, label: an.profile }) + '<div style="flex:1;min-width:220px">' + C.donutLegend(an.pct, an.counts) +
        '<p class="mt-2"><strong>' + esc(an.style) + '.</strong> <span class="muted">' + esc(an.profileSummary) + '</span></p></div></div>', '16 de 16 respostas') +
      card('Aderência comportamental', '<div class="stack" style="gap:.85rem">' +
        C.meter('Referência da vaga', an.sims.vaga, COL.vaga, rk(an.ranking.vaga)) +
        C.meter('Média da gestão (Matheus + Monica)', an.sims.gestao, COL.gestao, rk(an.ranking.gestao)) +
        C.meter('Matheus', an.sims.matheus, COL.matheus, rk(an.ranking.matheus)) +
        C.meter('Monica', an.sims.monica, COL.monica, rk(an.ranking.monica)) +
        (an.sims.pool != null ? C.meter('Média dos demais candidatos', an.sims.pool, COL.pool, an.poolSize + ' candidato(s)') : '') +
        '</div><p class="small faint mt-2">Aderência = sobreposição das distribuições DISC (100% = idênticas). É descritiva: não indica aprovação.</p>') +
      card('Pontos fortes e aspectos a investigar', '<div class="grid g-2"><div><h4 class="small" style="color:#2f7a57;margin-bottom:.4rem">PONTOS FORTES</h4><ul style="margin:0;padding-left:1.1rem">' + an.strengths.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
        '<div><h4 class="small" style="color:#b4672f;margin-bottom:.4rem">A INVESTIGAR</h4><ul style="margin:0;padding-left:1.1rem">' + an.investigate.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div></div>') +
      '</div>' +
      '<div class="stack">' +
      card('Comparação com os candidatos', an.poolSize ? '<div class="table-wrap"><table class="tbl compact tight"><thead><tr><th>Dimensão</th><th class="num">Cand.</th><th class="num">Média</th><th class="num" title="Percentil">Pctl.</th></tr></thead><tbody>' + percRows + '</tbody></table></div>' +
        '<p class="small faint mt-1">Percentil: % dos demais candidatos com valor menor na dimensão.</p>' +
        '<div class="mt-2"><span class="label">Mais parecidos</span><div class="stack mt-1" style="gap:.35rem">' + an.peers.slice(0, 3).map(function (p) {
          return '<a class="row" style="flex-wrap:nowrap;text-decoration:none;color:inherit" href="#/candidatos/' + p.id + '"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.name) + '</span><span class="profile-chip">' + esc(p.profile) + '</span><strong class="nowrap">' + D.fmtPct(p.similarity, 1) + '</strong></a>';
        }).join('') + '</div></div>' + (an.ranking.competencias ? '<p class="small mt-2">Competências: <strong>' + rk(an.ranking.competencias) + '</strong> avaliados</p>' : '')
        : emptyBox('users', 'Primeiro teste concluído', 'As comparações com outros candidatos aparecem a partir do segundo teste.')) +
      card('Informações', info) +
      '</div></div>';
  }

  /* — Currículo — */
  function tabResume(body, c) {
    body.innerHTML = '<div class="card"><div class="card-head"><h2>' + (c.resume ? esc(c.resume.filename) : 'Currículo') + '</h2><div class="row">' +
      '<label class="btn btn-ghost btn-sm" style="cursor:pointer">' + icon('upload') + '<span>' + (c.resume ? 'Substituir' : 'Enviar PDF') + '</span><input type="file" accept="application/pdf,.pdf" id="up-resume" hidden/></label>' +
      (c.resume ? '<button class="btn btn-danger btn-sm" id="rm-resume">' + icon('trash') + '<span>Remover</span></button>' : '') +
      '</div></div><div class="card-body" id="pdf-box">' + (c.resume ? '' : emptyBox('file', 'Nenhum currículo anexado', 'Envie um PDF para manter o histórico do candidato.')) + '</div></div>';
    if (c.resume) window.VogelPDF.mount($('#pdf-box'), '/api/admin/candidates/' + c.id + '/resume');
    $('#up-resume').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      var fd = new FormData(); fd.append('resume', f);
      api('/candidates/' + c.id + '/resume', { method: 'POST', body: fd }).then(function () { UI.toast('Currículo atualizado.', 'success'); route(); }).catch(function (err) { UI.toast(err.message, 'error'); });
    });
    var rm = $('#rm-resume');
    if (rm) rm.addEventListener('click', function () {
      UI.confirm({ title: 'Remover currículo', danger: true, okLabel: 'Remover', message: 'O arquivo PDF será excluído permanentemente.' }).then(function (ok) {
        if (ok) api('/candidates/' + c.id + '/resume', { method: 'DELETE' }).then(function () { UI.toast('Currículo removido.', 'success'); route(); });
      });
    });
  }

  /* — Perfil DISC — */
  function seriesFor(c, an) {
    var s = [
      { label: c.name.split(' ')[0], color: COL.candidate, pct: an.pct, cand: true },
      { label: 'Matheus', color: COL.matheus, pct: an.refs.matheus },
      { label: 'Monica', color: COL.monica, pct: an.refs.monica },
      { label: 'Ref. vaga', color: COL.vaga, pct: an.refs.vaga, dashed: true }
    ];
    if (an.poolAvg) s.push({ label: 'Média cand.', color: COL.pool, pct: an.poolAvg });
    return s;
  }

  function tabDisc(body, c, an, pop, testLink) {
    var editBtn = '<button class="btn btn-ghost btn-sm" id="edit-answers">' + icon('edit') + '<span>' + (c.answers ? 'Editar respostas' : 'Lançar respostas') + '</span></button>';
    if (!an) {
      body.innerHTML = noTest(c, testLink) + '<div class="row mt-2" style="justify-content:flex-end">' + editBtn + '</div>';
      $('#edit-answers').addEventListener('click', function () { answersModal(c); });
      return;
    }
    var series = seriesFor(c, an);
    function dcell(v) { var cls = Math.abs(v) < 6.25 ? 'faint' : v > 0 ? '' : ''; return '<td class="num ' + cls + '" style="color:' + (Math.abs(v) < 6.25 ? '#8d99ab' : v > 0 ? '#1e7f43' : '#b42318') + '">' + (v > 0 ? '+' : '') + v.toFixed(2).replace('.', ',') + '</td>'; }
    var diffTable = '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Dimensão</th><th class="num">Candidato</th><th class="num">Δ Matheus</th><th class="num">Δ Monica</th><th class="num">Δ Gestão</th><th class="num">Δ Vaga</th>' + (an.poolAvg ? '<th class="num">Δ Cand.</th>' : '') + '<th class="num">Equipe (÷3)</th></tr></thead><tbody>' +
      D.DIM_ORDER.map(function (k) {
        return '<tr><td><strong style="color:' + D.DIMS[k].color + '">' + k + '</strong> · ' + D.DIMS[k].name + '</td><td class="num"><strong>' + D.fmtPct(an.pct[k]) + '</strong> <span class="faint small">' + an.counts[k] + '/16</span></td>' +
          dcell(an.diffs.matheus[k]) + dcell(an.diffs.monica[k]) + dcell(an.diffs.gestao[k]) + dcell(an.diffs.vaga[k]) + (an.poolAvg ? dcell(an.diffs.pool[k]) : '') +
          '<td class="num">' + D.fmtPct(an.team[k]) + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="small faint mt-1">Δ em pontos percentuais (candidato − referência). Equipe = (Matheus + Monica + candidato) ÷ 3.</p>';

    var charTable = '<div class="table-wrap"><table class="tbl compact char-tbl cards"><thead><tr><th>Característica</th><th>' + esc(c.name.split(' ')[0]) + '</th><th>Matheus</th><th>Monica</th></tr></thead><tbody>' +
      an.characteristics.map(function (r) {
        return '<tr><td class="span2"><strong>' + esc(r.label) + '</strong>' + (r.q ? ' <span class="faint small">Q' + r.q + '</span>' : '') + '</td><td data-label="Candidato">' + esc(r.candidate) + '</td>' +
          '<td data-label="Matheus" class="' + (r.matchMatheus ? 'match' : '') + '">' + esc(r.matheus) + (r.matchMatheus ? ' ✓' : '') + '</td><td data-label="Monica" class="' + (r.matchMonica ? 'match' : '') + '">' + esc(r.monica) + (r.matchMonica ? ' ✓' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="small faint mt-1">✓ = mesma alternativa escolhida. Respostas coincidentes: Matheus ' + an.agreements.matheus.same + '/' + an.agreements.matheus.total + ' · Monica ' + an.agreements.monica.same + '/' + an.agreements.monica.total + '.</p>';

    var answersTable = '<div class="table-wrap"><table class="tbl compact answers-tbl cards"><thead><tr><th>#</th><th>Situação</th><th>Resposta</th><th>Dim.</th></tr></thead><tbody>' +
      D.QUESTIONS.map(function (q, i) {
        var L = c.answers[i], dim = D.dimOf(i, L);
        return '<tr><td class="faint">' + String(i + 1).padStart(2, '0') + '</td><td class="span2">' + esc(q.text) + '</td><td data-label="Resposta" class="opt"><strong>' + L + '.</strong> ' + esc(q.options[D.LETTERS.indexOf(L)]) + '</td><td data-label="Dimensão"><span class="dimtag" style="background:' + D.DIMS[dim].color + '">' + dim + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';

    body.innerHTML = '<div class="grid g-2">' +
      card('Radar comparativo', C.radar(series, { size: 320 }) + '<div class="mt-1">' + C.legend(series) + '</div>') +
      card('Distribuição por dimensão', C.compareBars(series)) +
      '</div>' +
      '<div class="mt-2">' + card('Diferenças em relação às referências', diffTable) + '</div>' +
      '<div class="mt-2">' + card('Comparação das características profissionais', charTable) + '</div>' +
      '<div class="mt-2"><section class="card"><div class="card-head"><h2>Respostas (gabarito Padrão Vogel v' + D.VERSION + ')</h2>' + editBtn + '</div><div class="card-body">' + answersTable + '</div></section></div>';
    $('#edit-answers').addEventListener('click', function () { answersModal(c); });
  }

  function answersModal(c) {
    UI.modal({
      title: (c.answers ? 'Editar' : 'Lançar') + ' respostas DISC', wide: true,
      body: '<p class="small muted" style="margin-bottom:.8rem">Use para corrigir lançamentos ou registrar questionários aplicados em papel. A pontuação é recalculada automaticamente.</p>' + answersEditor(c.answers) +
        (c.answers ? '<div class="mt-2"><button class="btn btn-danger btn-sm" id="clear-answers">' + icon('trash') + 'Apagar respostas</button></div>' : ''),
      onOk: function (m) {
        var ans = readAnswers(m.el);
        if (!ans || ans === 'partial') throw new Error('Preencha as 16 respostas.');
        return api('/candidates/' + c.id, { method: 'PATCH', body: { answers: ans } }).then(function () { UI.toast('Respostas salvas e pontuação recalculada.', 'success'); route(); });
      }
    });
    var clr = $('#clear-answers');
    if (clr) clr.addEventListener('click', function () {
      UI.confirm({ title: 'Apagar respostas', danger: true, okLabel: 'Apagar', message: 'As respostas e o perfil DISC deste candidato serão removidos.' }).then(function (ok) {
        if (!ok) return;
        api('/candidates/' + c.id, { method: 'PATCH', body: { answers: null } }).then(function () { $$('.modal').forEach(function (m) { m.remove(); }); document.body.style.overflow = ''; UI.toast('Respostas removidas.', 'success'); route(); });
      });
    });
  }

  /* — Avaliação (competências, entrevista, parecer) — */
  function tabEvaluation(body, c, an) {
    var comp = Object.assign({}, c.competencies || {});
    var iv = Object.assign({}, c.interview || {});
    function score() {
      var t = 0, n = 0;
      D.COMPETENCIES.forEach(function (k) { var v = comp[k.key]; if (v >= 1 && v <= 5) { t += k.weight * v / 5; n++; } });
      return { total: Math.round(t * 10) / 10, filled: n };
    }
    body.innerHTML = '<div class="grid g-main">' +
      '<div class="stack">' +
      '<section class="card"><div class="card-head"><h2>Matriz de competências profissionais</h2><span class="hint">Notas de 1 a 5, após entrevista e teste prático</span></div><div class="card-body">' +
      D.COMPETENCIES.map(function (k) {
        return '<div class="comp-row"><span>' + esc(k.label) + '</span><span class="w">' + k.weight + '%</span><span class="scale" data-comp="' + k.key + '">' +
          [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-n="' + n + '" class="' + (comp[k.key] === n ? 'on' : '') + '" aria-label="' + esc(k.label) + ': nota ' + n + '">' + n + '</button>'; }).join('') + '</span></div>';
      }).join('') +
      '<div class="field mt-2"><label for="comp-notes">Evidências observadas</label><textarea class="textarea" id="comp-notes" placeholder="Exemplos concretos observados na entrevista e no teste prático">' + esc(comp._notes || '') + '</textarea></div>' +
      '</div></section>' +
      '<section class="card"><div class="card-head"><h2>Entrevista presencial</h2><input class="input" type="date" id="iv-date" value="' + esc(iv._date || '') + '" style="width:auto" aria-label="Data da entrevista"/></div><div class="card-body stack" style="gap:1rem">' +
      D.INTERVIEW.map(function (q, i) {
        return '<div class="field"><label for="iv-' + q.key + '">' + (i + 1) + '. ' + esc(q.title) + '</label><p class="small muted">' + esc(q.q) + '</p><textarea class="textarea" id="iv-' + q.key + '" data-iv="' + q.key + '" rows="3" placeholder="Resposta e evidências">' + esc(iv[q.key] || '') + '</textarea></div>';
      }).join('') +
      (an ? '<div class="banner info" style="margin:0">' + icon('sparkle') + '<div><strong>Aprofundamentos sugeridos para este perfil</strong><ul style="margin:.3rem 0 0;padding-left:1.1rem">' + an.probes.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div></div>' : '') +
      '<div class="field"><label for="iv-extra">Observações gerais</label><textarea class="textarea" id="iv-extra">' + esc(iv._extra || '') + '</textarea></div>' +
      '</div></section>' +
      '</div>' +
      '<div class="stack">' +
      '<section class="card" style="position:sticky;top:76px"><div class="card-head"><h2>Pontuação ponderada</h2></div><div class="card-body" style="text-align:center">' +
      '<div class="score-big" id="score-big">—</div><p class="small faint" id="score-sub"></p>' +
      '<div class="meter-track mt-2" style="height:10px"><span id="score-bar" style="width:0;background:var(--blue-2)"></span></div>' +
      '<p class="small faint mt-2">Soma de peso × nota ÷ 5 (0 a 100). Pesos sugeridos, sem corte automático.</p>' +
      '<div class="field mt-2" style="text-align:left"><label for="opinion">Parecer gerencial</label><textarea class="textarea" id="opinion" rows="7" placeholder="Parecer fundamentado em evidências">' + esc(c.opinion || '') + '</textarea></div>' +
      (an ? '<button class="btn btn-ghost btn-sm mt-1" id="use-synthesis" style="width:100%">' + icon('sparkle') + 'Inserir síntese automática</button>' : '') +
      '<button class="btn btn-primary mt-2" id="save-eval" style="width:100%">' + icon('check') + 'Salvar avaliação</button>' +
      '</div></section>' +
      '</div></div>';

    function refresh() {
      var s = score();
      $('#score-big').textContent = s.filled ? s.total.toString().replace('.', ',') : '—';
      $('#score-sub').textContent = s.filled + ' de ' + D.COMPETENCIES.length + ' competências avaliadas';
      $('#score-bar').style.width = s.total + '%';
    }
    refresh();
    $$('.scale', body).forEach(function (sc) {
      sc.addEventListener('click', function (e) {
        var b = e.target.closest('[data-n]'); if (!b) return;
        var n = Number(b.dataset.n), k = sc.dataset.comp;
        comp[k] = comp[k] === n ? undefined : n;
        $$('button', sc).forEach(function (x) { x.classList.toggle('on', Number(x.dataset.n) === comp[k]); });
        refresh();
      });
    });
    var syn = $('#use-synthesis');
    if (syn) syn.addEventListener('click', function () { var o = $('#opinion'); o.value = (o.value ? o.value + '\n\n' : '') + an.synthesis; o.focus(); });
    $('#save-eval').addEventListener('click', function () {
      comp._notes = $('#comp-notes').value;
      var ivOut = { _extra: $('#iv-extra').value, _date: $('#iv-date').value };
      $$('[data-iv]', body).forEach(function (t) { ivOut[t.dataset.iv] = t.value; });
      var btn = $('#save-eval'); btn.disabled = true;
      patch(c, { competencies: comp, interview: ivOut, opinion: $('#opinion').value })
        .then(function (r) { c.competencies = r.candidate.competencies; c.interview = r.candidate.interview; c.opinion = r.candidate.opinion; c.competencyScore = score().filled ? score().total : null; UI.toast('Avaliação salva.', 'success'); })
        .finally(function () { btn.disabled = false; });
    });
  }

  /* — SWOT & estratégia — */
  function tabSwot(body, c, an, pop, testLink) {
    if (!an) { body.innerHTML = noTest(c, testLink); return; }
    var custom = !!c.swot;
    var sw = c.swot || an.swot;
    var Q = [
      { k: 'strengths', cls: 's', t: 'Forças', ic: 'trend' },
      { k: 'weaknesses', cls: 'w', t: 'Fraquezas potenciais', ic: 'minus' },
      { k: 'opportunities', cls: 'o', t: 'Oportunidades', ic: 'target' },
      { k: 'threats', cls: 't', t: 'Ameaças', ic: 'alert' }
    ];
    function view() {
      return '<div class="swot">' + Q.map(function (q) {
        return '<div class="swot-box ' + q.cls + '"><h4>' + icon(q.ic) + q.t + '</h4><ul>' + (sw[q.k] || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</div>';
    }
    function editor() {
      return '<div class="swot swot-edit">' + Q.map(function (q) {
        return '<div class="swot-box ' + q.cls + '" data-q="' + q.k + '"><h4>' + icon(q.ic) + q.t + '</h4><ul>' + (sw[q.k] || []).map(function (x) {
          return '<li><input class="input" value="' + esc(x) + '"/><button class="btn btn-ghost btn-sm btn-icon" data-del aria-label="Remover item">' + icon('close') + '</button></li>';
        }).join('') + '</ul><button class="btn btn-soft btn-sm mt-1" data-add>' + icon('plus') + 'Adicionar</button></div>';
      }).join('') + '</div>';
    }
    function rel(r) {
      return '<div class="card-pad" style="border:1px solid var(--line);border-radius:12px"><div class="row" style="justify-content:space-between"><strong>' + esc(r.name) + '</strong><span class="small">Aderência <strong>' + D.fmtPct(r.similarity, 1) + '</strong></span></div>' +
        '<p class="small label mt-1" style="color:#2f7a57">Sinergias</p><ul class="small" style="margin:.2rem 0;padding-left:1.1rem">' + r.synergies.concat(r.complements).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<p class="small label mt-1" style="color:#a94442">Possíveis conflitos</p><ul class="small" style="margin:.2rem 0;padding-left:1.1rem">' + r.conflicts.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    }
    function draw(editing) {
      body.innerHTML = '<section class="card"><div class="card-head"><h2>Análise SWOT individual <span class="faint small">(hipóteses)</span></h2><div class="row">' +
        (custom ? '<span class="pill plain st-em_analise">Editada</span>' : '<span class="pill plain ts-pendente">Gerada automaticamente</span>') +
        (editing ? '<button class="btn btn-ghost btn-sm" id="sw-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="sw-save">' + icon('check') + 'Salvar</button>'
          : (custom ? '<button class="btn btn-ghost btn-sm" id="sw-reset">' + icon('refresh') + 'Restaurar automática</button>' : '') + '<button class="btn btn-soft btn-sm" id="sw-edit">' + icon('edit') + 'Editar</button>') +
        '</div></div><div class="card-body">' + (editing ? editor() : view()) + '</div></section>' +
        '<div class="grid g-2 mt-2">' + card('Potenciais sinergias e conflitos', '<div class="stack" style="gap:.8rem">' + an.relations.map(rel).join('') + '</div>') +
        '<div class="stack">' + card('Estratégia de liderança', '<ul style="margin:0;padding-left:1.1rem" class="stack">' + an.leadership.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>') +
        card('Plano de treinamento sugerido', '<ul style="margin:0;padding-left:1.1rem" class="stack">' + an.training.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>') +
        card('Composição da equipe com o candidato', '<p class="small muted" style="margin-bottom:.7rem">(Matheus + Monica + candidato) ÷ 3 · variação em relação à média atual da gestão</p>' +
          D.DIM_ORDER.map(function (k) { var d = an.teamDelta[k]; return C.meter(D.DIMS[k].name, an.team[k], D.DIMS[k].color, (d >= 0 ? '+' : '') + d.toFixed(2).replace('.', ',') + ' p.p.'); }).join('<div style="height:.6rem"></div>') +
          '<p class="small mt-2">Equilíbrio entre dimensões: <strong>' + D.fmtPct(an.gestaoBalance, 1) + '</strong> → <strong>' + D.fmtPct(an.teamBalance, 1) + '</strong> <span class="faint">(100% = distribuição uniforme)</span></p>') +
        '</div></div>';
      var e = $('#sw-edit'); if (e) e.addEventListener('click', function () { draw(true); });
      var x = $('#sw-cancel'); if (x) x.addEventListener('click', function () { draw(false); });
      var rs = $('#sw-reset'); if (rs) rs.addEventListener('click', function () {
        patch(c, { swot: null }).then(function () { c.swot = null; custom = false; sw = an.swot; draw(false); UI.toast('SWOT automática restaurada.', 'success'); });
      });
      $$('[data-add]', body).forEach(function (b) { b.addEventListener('click', function () { var li = document.createElement('li'); li.innerHTML = '<input class="input"/><button class="btn btn-ghost btn-sm btn-icon" data-del aria-label="Remover item">' + icon('close') + '</button>'; b.previousElementSibling.appendChild(li); $('input', li).focus(); }); });
      body.addEventListener('click', function (ev) { var d = ev.target.closest('[data-del]'); if (d) d.closest('li').remove(); });
      var sv = $('#sw-save'); if (sv) sv.addEventListener('click', function () {
        var out = {};
        $$('[data-q]', body).forEach(function (box) { out[box.dataset.q] = $$('input', box).map(function (i) { return i.value.trim(); }).filter(Boolean); });
        patch(c, { swot: out }).then(function (r) { c.swot = r.candidate.swot; sw = c.swot; custom = true; draw(false); UI.toast('SWOT salva.', 'success'); });
      });
    }
    draw(false);
  }

  /* — Anotações e histórico — */
  function tabNotes(body, c) {
    body.innerHTML = '<div class="grid g-main">' +
      '<section class="card"><div class="card-head"><h2>Anotações da equipe</h2></div><div class="card-body stack">' +
      '<div class="field"><textarea class="textarea" id="note-new" rows="3" placeholder="Registre impressões, contatos realizados, combinados…" aria-label="Nova anotação"></textarea><div class="row" style="justify-content:flex-end"><button class="btn btn-primary btn-sm" id="note-add">' + icon('plus') + 'Adicionar anotação</button></div></div>' +
      '<div class="stack" id="notes-list">' + (c.notes.length ? c.notes.map(noteHtml).join('') : '<p class="faint small">Nenhuma anotação ainda.</p>') + '</div>' +
      '</div></section>' +
      card('Histórico do candidato', c.activity.length ? activityList(c.activity) : emptyBox('log', 'Sem registros', '')) +
      '</div>';
    $('#note-add').addEventListener('click', function () {
      var t = $('#note-new'); if (!t.value.trim()) return t.focus();
      api('/candidates/' + c.id + '/notes', { method: 'POST', body: { body: t.value } }).then(function (r) {
        c.notes.unshift(r.note); t.value = ''; tabNotes(body, c); UI.toast('Anotação adicionada.', 'success');
      }).catch(function (err) { UI.toast(err.message, 'error'); });
    });
    $$('[data-note-del]', body).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = Number(b.dataset.noteDel);
        UI.confirm({ title: 'Excluir anotação', danger: true, okLabel: 'Excluir', message: 'Deseja excluir esta anotação?' }).then(function (ok) {
          if (!ok) return;
          api('/notes/' + id, { method: 'DELETE' }).then(function () { c.notes = c.notes.filter(function (n) { return n.id !== id; }); tabNotes(body, c); });
        });
      });
    });
    $$('[data-note-edit]', body).forEach(function (b) {
      b.addEventListener('click', function () {
        var n = c.notes.find(function (x) { return x.id === Number(b.dataset.noteEdit); });
        UI.modal({ title: 'Editar anotação', body: '<textarea class="textarea" rows="6" id="note-edit-text">' + esc(n.body) + '</textarea>', onOk: function (m) {
          var v = $('#note-edit-text', m.el).value;
          return api('/notes/' + n.id, { method: 'PATCH', body: { body: v } }).then(function () { n.body = v; tabNotes(body, c); });
        } });
      });
    });
  }
  function noteHtml(n) {
    return '<div class="note"><div class="note-head">' + UI.avatar(n.userName || '?') + '<div style="flex:1"><strong>' + esc(n.userName || 'Usuário removido') + '</strong> · ' + UI.fmtDate(n.createdAt, true) + '</div>' +
      '<button class="btn btn-ghost btn-sm btn-icon" data-note-edit="' + n.id + '" aria-label="Editar anotação">' + icon('edit') + '</button>' +
      '<button class="btn btn-ghost btn-sm btn-icon" data-note-del="' + n.id + '" aria-label="Excluir anotação">' + icon('trash') + '</button></div><p>' + esc(n.body) + '</p></div>';
  }

  /* ═══ COMPARATIVO ═══ */
  var compareSel = null;
  function pageCompare() {
    setTitle('Comparativo DISC');
    return api('/disc/population').then(function (r) {
      var pop = r.candidates.sort(function (a, b) { return new Date(b.completedAt) - new Date(a.completedAt); });
      if (!pop.length) { view.innerHTML = '<div class="card">' + emptyBox('compare', 'Nenhum teste concluído', 'O comparativo fica disponível quando houver candidatos com o questionário respondido.') + '</div>'; return; }
      if (!compareSel) compareSel = pop.slice(0, 3).map(function (p) { return p.id; });
      compareSel = compareSel.filter(function (id) { return pop.some(function (p) { return p.id === id; }); });
      var palette = ['#D9822B', '#7A5AC8', '#C2477A', '#2A9D8F', '#B8860B', '#5B8C2A', '#E76F51', '#3A86FF'];
      view.innerHTML = '<div class="grid g-side">' +
        '<div class="stack" id="cmp-out"></div>' +
        '<section class="card picker" style="align-self:start"><div class="card-head"><h2>Candidatos</h2><span class="hint">até 8</span></div><div class="card-body">' +
        '<p class="small muted" style="margin-bottom:.6rem">Matheus, Monica e a referência da vaga são sempre incluídos como base.</p>' +
        '<div class="search" style="margin-bottom:.5rem">' + icon('search') + '<input class="input" id="cmp-search" placeholder="Filtrar" aria-label="Filtrar candidatos"/></div>' +
        '<div class="pick-list" id="cmp-list">' + pop.map(function (p) {
          return '<label data-name="' + esc(p.name.toLowerCase()) + '"><input type="checkbox" value="' + p.id + '"' + (compareSel.indexOf(p.id) !== -1 ? ' checked' : '') + '/><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.name) + '</span><span class="profile-chip">' + esc(p.profile) + '</span></label>';
        }).join('') + '</div></div></section></div>';
      $('#cmp-search').addEventListener('input', function (e) { var q = e.target.value.toLowerCase(); $$('#cmp-list label').forEach(function (l) { l.hidden = l.dataset.name.indexOf(q) === -1; }); });
      $('#cmp-list').addEventListener('change', function (e) {
        var id = Number(e.target.value);
        if (e.target.checked) { if (compareSel.length >= 8) { e.target.checked = false; UI.toast('Selecione no máximo 8 candidatos.', 'error'); return; } compareSel.push(id); }
        else compareSel = compareSel.filter(function (x) { return x !== id; });
        draw();
      });
      function draw() {
        var chosen = compareSel.map(function (id) { return pop.find(function (p) { return p.id === id; }); }).filter(Boolean);
        var series = chosen.map(function (p, i) { return { id: p.id, label: p.name.split(' ')[0] + (chosen.filter(function (q) { return q.name.split(' ')[0] === p.name.split(' ')[0]; }).length > 1 ? ' ' + (p.name.split(' ')[1] || '').charAt(0) + '.' : ''), full: p.name, color: palette[i % palette.length], pct: p.pct, cand: true, p: p }; });
        var refs = [
          { label: 'Matheus', full: 'Matheus', color: COL.matheus, pct: D.referencePct('matheus') },
          { label: 'Monica', full: 'Monica', color: COL.monica, pct: D.referencePct('monica') },
          { label: 'Ref. vaga', full: 'Referência da vaga', color: COL.vaga, pct: D.JOB_REFERENCE.pct, dashed: true }
        ];
        var all = series.concat(refs);
        var out = $('#cmp-out');
        if (!chosen.length) { out.innerHTML = '<div class="card">' + emptyBox('users', 'Selecione candidatos', 'Marque ao menos um candidato na lista.') + '</div>'; return; }
        var matrix = '<div class="table-wrap"><table class="tbl compact heat"><thead><tr><th></th>' + all.map(function (s) { return '<th class="num" title="' + esc(s.full) + '">' + esc(s.label) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          all.map(function (a) {
            return '<tr><th style="background:#fff;text-transform:none;letter-spacing:0;font-size:.8rem;color:var(--text)">' + esc(a.label) + '</th>' + all.map(function (b) {
              var v = D.similarity(a.pct, b.pct);
              return '<td class="h" style="background:' + C.heatColor(v) + '">' + (a === b ? '—' : D.fmtPct(v, 0)) + '</td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table></div><p class="small faint mt-1">Aderência entre pares (sobreposição das distribuições DISC).</p>';
        var table = '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Pessoa</th><th>Perfil</th>' + D.DIM_ORDER.map(function (k) { return '<th class="num">' + k + '</th>'; }).join('') + '<th class="num">Ader. vaga</th><th class="num">Ader. gestão</th><th class="num">Compet.</th></tr></thead><tbody>' +
          all.map(function (s) {
            var prof = s.p ? s.p.profile : D.profileOf(s.pct);
            return '<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:' + s.color + ';margin-right:.4rem"></span>' + (s.id ? '<a href="#/candidatos/' + s.id + '">' + esc(s.full) + '</a>' : '<strong>' + esc(s.full) + '</strong>') + '</td><td><span class="profile-chip">' + esc(prof) + '</span></td>' +
              D.DIM_ORDER.map(function (k) { return '<td class="num">' + D.fmtPct(s.pct[k]) + '</td>'; }).join('') +
              '<td class="num">' + D.fmtPct(D.similarity(s.pct, D.JOB_REFERENCE.pct), 1) + '</td><td class="num">' + D.fmtPct(D.similarity(s.pct, D.managementAverage()), 1) + '</td><td class="num">' + (s.p && s.p.competencyScore != null ? String(s.p.competencyScore).replace('.', ',') : '—') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
        var chars = '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Característica</th>' + series.map(function (s) { return '<th>' + esc(s.label) + '</th>'; }).join('') + '<th>Matheus</th><th>Monica</th></tr></thead><tbody>' +
          D.CHARACTERISTICS.map(function (row, i) {
            return '<tr><td><strong>' + esc(row.label) + '</strong></td>' + series.map(function (s) {
              var a = s.p.answers; var v = row.q ? (a ? D.tagOf(row.q, a[row.q - 1]) : '—') : D.styleLabel(s.p.profile);
              return '<td>' + esc(v) + '</td>';
            }).join('') + '<td>' + esc(D.REFERENCES.matheus.characteristics[i]) + '</td><td>' + esc(D.REFERENCES.monica.characteristics[i]) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
        out.innerHTML =
          '<section class="card"><div class="card-head"><h2>Perfis individuais</h2></div><div class="card-body"><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">' +
          all.map(function (s) {
            var prof = s.p ? s.p.profile : D.profileOf(s.pct);
            return '<div style="text-align:center;border:1px solid var(--line);border-radius:14px;padding:.8rem .5rem"><strong style="display:block;margin-bottom:.4rem;color:' + (s.cand ? 'var(--text)' : s.color) + '">' + esc(s.label) + '</strong>' + C.donut(s.pct, { size: 112, thickness: 16, label: prof }) + '<p class="small faint mt-1">' + esc(D.styleLabel(prof)) + '</p></div>';
          }).join('') + '</div></div></section>' +
          '<div class="grid g-2">' + card('Radar', C.radar(all, { size: 320 }) + '<div class="mt-1">' + C.legend(all) + '</div>') + card('Comparativo comportamental', C.legend(all) + '<div class="mt-2">' + C.compareBars(all) + '</div>') + '</div>' +
          card('Percentuais e aderência', table) +
          card('Matriz de aderência', matrix) +
          card('Comparação das características profissionais', chars);
      }
      draw();
    });
  }

  /* ═══ USUÁRIOS ═══ */
  function pageUsers() {
    setTitle('Usuários', '<button class="btn btn-primary btn-sm" id="new-user">' + icon('plus') + '<span>Novo usuário</span></button>');
    $('#new-user').addEventListener('click', function () { userModal(null); });
    return api('/users').then(function (r) {
      view.innerHTML = '<div class="banner info">' + icon('shield') + '<span>Todos os usuários têm perfil <strong>master</strong>: podem ver, editar e excluir candidatos, currículos, avaliações e outros usuários. Conceda acesso apenas à gestão.</span></div>' +
        '<section class="card"><div class="table-wrap"><table class="tbl cards"><thead><tr><th>Usuário</th><th>Situação</th><th>Último acesso</th><th>Criado em</th><th></th></tr></thead><tbody>' +
        r.users.map(function (u) {
          var me = u.id === state.me.id;
          return '<tr><td class="span2"><div class="cand-cell">' + UI.avatar(u.name) + '<div><strong>' + esc(u.name) + (me ? ' <span class="pill plain st-novo">você</span>' : '') + '</strong><span>' + esc(u.email) + '</span></div></div></td>' +
            '<td data-label="Situação">' + (u.active ? '<span class="pill ts-concluido">Ativo</span>' : '<span class="pill ts-pendente">Inativo</span>') + '</td>' +
            '<td data-label="Último acesso">' + (u.lastLoginAt ? UI.timeAgo(u.lastLoginAt) : '—') + '</td><td data-label="Criado em">' + UI.fmtDate(u.createdAt) + '</td>' +
            '<td class="span2"><div class="row" style="justify-content:flex-end;gap:.3rem">' +
            '<button class="btn btn-ghost btn-sm" data-edit="' + u.id + '">' + icon('edit') + 'Editar</button>' +
            (me ? '' : '<button class="btn btn-ghost btn-sm" data-toggle="' + u.id + '">' + (u.active ? 'Desativar' : 'Ativar') + '</button><button class="btn btn-danger btn-sm btn-icon" data-del="' + u.id + '" aria-label="Excluir usuário">' + icon('trash') + '</button>') +
            '</div></td></tr>';
        }).join('') + '</tbody></table></div></section>';
      $$('[data-edit]', view).forEach(function (b) { b.addEventListener('click', function () { userModal(r.users.find(function (u) { return u.id === Number(b.dataset.edit); })); }); });
      $$('[data-toggle]', view).forEach(function (b) {
        b.addEventListener('click', function () {
          var u = r.users.find(function (x) { return x.id === Number(b.dataset.toggle); });
          api('/users/' + u.id, { method: 'PATCH', body: { active: !u.active } }).then(function () { UI.toast('Usuário ' + (u.active ? 'desativado' : 'ativado') + '.', 'success'); route(); }).catch(function (e) { UI.toast(e.message, 'error'); });
        });
      });
      $$('[data-del]', view).forEach(function (b) {
        b.addEventListener('click', function () {
          var u = r.users.find(function (x) { return x.id === Number(b.dataset.del); });
          UI.confirm({ title: 'Excluir usuário', danger: true, okLabel: 'Excluir', message: 'Remover o acesso de <strong>' + esc(u.name) + '</strong> (' + esc(u.email) + ')?' }).then(function (ok) {
            if (ok) api('/users/' + u.id, { method: 'DELETE' }).then(function () { UI.toast('Usuário excluído.', 'success'); route(); }).catch(function (e) { UI.toast(e.message, 'error'); });
          });
        });
      });
    });
  }

  function userModal(u) {
    UI.modal({
      title: u ? 'Editar usuário' : 'Novo usuário master',
      body: '<div class="form-grid">' +
        '<div class="field full"><label>Nome</label><input class="input" name="name" value="' + esc(u ? u.name : '') + '"/></div>' +
        '<div class="field full"><label>E-mail</label><input class="input" name="email" type="email" value="' + esc(u ? u.email : '') + '"/></div>' +
        '<div class="field full"><label>' + (u ? 'Nova senha (deixe em branco para manter)' : 'Senha inicial (mín. 8 caracteres)') + '</label><input class="input" name="password" type="password" autocomplete="new-password"/></div>' +
        '</div>',
      onOk: function (m) {
        var el = m.el;
        var body = { name: $('[name=name]', el).value, email: $('[name=email]', el).value };
        var pw = $('[name=password]', el).value;
        if (pw) body.password = pw;
        return api(u ? '/users/' + u.id : '/users', { method: u ? 'PATCH' : 'POST', body: body }).then(function () { UI.toast(u ? 'Usuário atualizado.' : 'Usuário criado.', 'success'); route(); });
      }
    });
  }

  /* ═══ HISTÓRICO ═══ */
  function pageActivity() {
    setTitle('Histórico de atividades');
    return api('/activity').then(function (r) {
      view.innerHTML = card('Últimas 200 ações', r.activity.length ? activityList(r.activity) : emptyBox('log', 'Sem atividade', ''));
    });
  }

  /* ═══ MINHA CONTA ═══ */
  function pageAccount() {
    setTitle('Minha conta');
    view.innerHTML = '<div class="grid g-2" style="max-width:900px">' +
      card('Perfil', '<div class="stack"><div class="row">' + UI.avatar(state.me.name, 'lg') + '<div><strong>' + esc(state.me.name) + '</strong><p class="small faint">' + esc(state.me.email) + ' · Master</p></div></div>' +
        '<div class="field"><label for="acc-name">Nome</label><input class="input" id="acc-name" value="' + esc(state.me.name) + '"/></div><button class="btn btn-primary" id="acc-save-name">Salvar nome</button></div>') +
      card('Alterar senha', '<div class="stack"><div class="field"><label for="acc-cur">Senha atual</label><input class="input" id="acc-cur" type="password" autocomplete="current-password"/></div>' +
        '<div class="field"><label for="acc-new">Nova senha</label><input class="input" id="acc-new" type="password" autocomplete="new-password"/></div>' +
        '<div class="field"><label for="acc-new2">Confirmar nova senha</label><input class="input" id="acc-new2" type="password" autocomplete="new-password"/></div>' +
        '<button class="btn btn-primary" id="acc-save-pw">Alterar senha</button></div>') +
      '</div>';
    $('#acc-save-name').addEventListener('click', function () {
      api('/auth/me', { method: 'PATCH', body: { name: $('#acc-name').value } }).then(function (r) { state.me = r.user; $('#sb-name').textContent = r.user.name; $('#sb-avatar').innerHTML = UI.avatar(r.user.name); UI.toast('Nome atualizado.', 'success'); }).catch(function (e) { UI.toast(e.message, 'error'); });
    });
    $('#acc-save-pw').addEventListener('click', function () {
      if ($('#acc-new').value !== $('#acc-new2').value) return UI.toast('As senhas não conferem.', 'error');
      api('/auth/me', { method: 'PATCH', body: { currentPassword: $('#acc-cur').value, newPassword: $('#acc-new').value } })
        .then(function () { ['#acc-cur', '#acc-new', '#acc-new2'].forEach(function (s) { $(s).value = ''; }); UI.toast('Senha alterada.', 'success'); })
        .catch(function (e) { UI.toast(e.message, 'error'); });
    });
  }

  boot();
})();
