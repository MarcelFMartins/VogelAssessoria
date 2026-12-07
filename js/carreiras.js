/* ===================================================
   VOGEL — Trabalhe Conosco
   Formulário de candidatura + questionário DISC passo a passo
   =================================================== */
(function () {
  'use strict';

  var DISC = window.VogelDISC;
  // API: a meta "vogel-api" aponta para o backend (Dokploy) quando o site está na Vercel.
  // Em localhost, ou quando a própria API serve esta página, usa o mesmo domínio.
  var API = (document.querySelector('meta[name="vogel-api"]')?.content || '').replace(/\/+$/, '');
  if (API && (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || API === location.origin)) API = '';
  var STORE_KEY = 'vogel_disc_v1';
  var TOTAL = DISC.QUESTIONS.length;
  var MAX_MB = 10;

  var $ = function (sel, el) { return (el || document).querySelector(sel); };

  var form = $('#apply-form');
  var submitBtn = $('#submit-btn');
  var statusEl = $('#form-status');
  var fileInput = $('#f-resume');
  var drop = $('#dropzone');
  var progressBar = $('#upload-progress');
  var turnstileId = null;
  var turnstileToken = '';

  $('#year').textContent = new Date().getFullYear();

  /* ─── Configuração / Turnstile ─────────────────── */
  var configPromise = fetch(API + '/api/public/config').then(function (r) { return r.json(); }).catch(function () { return null; });

  configPromise.then(function (cfg) {
    if (!cfg) { setStatus('Não foi possível conectar ao servidor. Verifique sua internet e recarregue a página.', 'error'); return; }
    MAX_MB = cfg.maxUploadMb || MAX_MB;
    $('#max-mb').textContent = MAX_MB;
    if (cfg.jobTitle) $('#job-title-line').innerHTML = 'Vaga: <strong>' + escapeHtml(cfg.jobTitle) + '</strong> · Todos os campos são obrigatórios.';
    waitTurnstile(function () {
      turnstileId = window.turnstile.render('#turnstile', {
        sitekey: cfg.turnstileSiteKey,
        language: 'pt-br',
        theme: 'light',
        size: 'flexible',
        callback: function (t) { turnstileToken = t; setError('turnstile', ''); },
        'expired-callback': function () { turnstileToken = ''; },
        'error-callback': function () { turnstileToken = ''; setError('turnstile', 'Não foi possível carregar a verificação. Recarregue a página.'); }
      });
    });
  });

  function waitTurnstile(cb, tries) {
    tries = tries || 0;
    if (window.turnstile && window.turnstile.render) return cb();
    if (tries > 100) { setError('turnstile', 'A verificação de segurança não carregou. Desative bloqueadores e recarregue a página.'); return; }
    setTimeout(function () { waitTurnstile(cb, tries + 1); }, 100);
  }

  /* ─── Utilidades ───────────────────────────────── */
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function setStatus(msg, type) { statusEl.textContent = msg || ''; statusEl.className = 'tc-form-status' + (type ? ' ' + type : ''); }

  function setError(field, msg) {
    var el = form.querySelector('.tc-error[data-for="' + field + '"]');
    if (el) el.textContent = msg || '';
    var input = form.querySelector('[name="' + field + '"]');
    var wrap = input && input.closest('.tc-field');
    if (wrap) wrap.classList.toggle('has-error', !!msg);
  }

  function fmtSize(b) { return b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB'; }

  function load() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || null; } catch (e) { return null; } }
  function save(state) { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* modo privado */ } }
  function clearStore() { try { localStorage.removeItem(STORE_KEY); } catch (e) { /* */ } }

  function setSteps(active) {
    document.querySelectorAll('.tc-steps li').forEach(function (li) {
      var n = Number(li.dataset.step);
      li.classList.toggle('is-active', n === active);
      li.classList.toggle('is-done', n < active);
    });
  }

  /* ─── Máscara de celular ───────────────────────── */
  var phone = $('#f-phone');
  var nameInput = $('#f-name');
  phone.addEventListener('input', function () {
    var d = phone.value.replace(/\D/g, '').slice(0, 11);
    var out = d;
    if (d.length > 2) out = '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length > 7) out = '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length === 11 ? 7 : 6) + '-' + d.slice(d.length === 11 ? 7 : 6);
    phone.value = out;
  });

  /* ─── Upload do currículo ──────────────────────── */
  var selectedFile = null;

  function showFile(file) {
    selectedFile = file;
    drop.classList.toggle('has-file', !!file);
    $('.tc-drop-empty', drop).hidden = !!file;
    $('.tc-drop-file', drop).hidden = !file;
    fileInput.hidden = !!file;
    if (file) {
      $('#file-name').textContent = file.name;
      $('#file-size').textContent = 'PDF · ' + fmtSize(file.size);
    } else {
      fileInput.value = '';
    }
  }

  function checkPdf(file) {
    return new Promise(function (resolve) {
      if (!file) return resolve('Anexe seu currículo em PDF.');
      if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf' && file.type !== 'application/x-pdf' && file.type !== 'application/octet-stream')) return resolve('Apenas arquivos PDF são aceitos.');
      if (file.size > MAX_MB * 1024 * 1024) return resolve('O arquivo tem ' + fmtSize(file.size) + '. O limite é ' + MAX_MB + ' MB.');
      if (file.size < 50) return resolve('O arquivo parece estar vazio.');
      var reader = new FileReader();
      reader.onload = function () {
        var head = new Uint8Array(reader.result);
        var text = String.fromCharCode.apply(null, head);
        resolve(text.indexOf('%PDF-') !== -1 ? '' : 'O arquivo não é um PDF válido.');
      };
      reader.onerror = function () { resolve('Não foi possível ler o arquivo.'); };
      reader.readAsArrayBuffer(file.slice(0, 1024));
    });
  }

  function handleFile(file) {
    checkPdf(file).then(function (err) {
      setError('resume', err);
      showFile(err ? null : file);
    });
  }

  fileInput.addEventListener('change', function () { if (fileInput.files[0]) handleFile(fileInput.files[0]); });
  $('#file-remove').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); showFile(null); });
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
  drop.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) handleFile(f); });
  drop.addEventListener('click', function (e) { if (selectedFile && !e.target.closest('#file-remove')) e.preventDefault(); });

  /* ─── Validação ────────────────────────────────── */
  function validate() {
    var ok = true;
    var name = nameInput.value.trim().replace(/\s+/g, ' ');
    if (name.length < 5 || name.indexOf(' ') === -1) { setError('name', 'Informe seu nome e sobrenome.'); ok = false; } else setError('name', '');
    var digits = phone.value.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 11) { setError('phone', 'Informe o celular com DDD.'); ok = false; } else setError('phone', '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.value.trim())) { setError('email', 'Informe um e-mail válido.'); ok = false; } else setError('email', '');
    if (!selectedFile) { setError('resume', 'Anexe seu currículo em PDF.'); ok = false; }
    if (!form.consent.checked) { setError('consent', 'Marque a autorização para continuar.'); ok = false; } else setError('consent', '');
    if (!turnstileToken) { setError('turnstile', 'Conclua a verificação de segurança.'); ok = false; }
    if (!ok) {
      var first = form.querySelector('.has-error input, .tc-error:not(:empty)');
      if (first) (first.closest('.tc-field, .tc-turnstile-wrap, .tc-check') || first).scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return ok;
  }

  ['name', 'email'].forEach(function (n) { form.elements.namedItem(n).addEventListener('input', function () { setError(n, ''); }); });
  phone.addEventListener('input', function () { setError('phone', ''); });
  form.consent.addEventListener('change', function () { setError('consent', ''); });

  /* ─── Envio ────────────────────────────────────── */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    setStatus('');
    if (!validate()) return;

    var data = new FormData();
    data.append('name', nameInput.value.trim().replace(/\s+/g, ' '));
    data.append('phone', phone.value);
    data.append('email', form.email.value.trim());
    data.append('consent', 'true');
    data.append('website', form.website.value);
    data.append('cf-turnstile-response', turnstileToken);
    data.append('resume', selectedFile, selectedFile.name);

    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    $('.tc-submit-label', submitBtn).textContent = 'Enviando';
    progressBar.hidden = false;
    var bar = $('span', progressBar);
    bar.style.width = '0';

    var xhr = new XMLHttpRequest();
    xhr.open('POST', API + '/api/public/applications');
    xhr.upload.onprogress = function (ev) { if (ev.lengthComputable) bar.style.width = Math.round(ev.loaded / ev.total * 100) + '%'; };
    xhr.onload = function () {
      var res = {};
      try { res = JSON.parse(xhr.responseText); } catch (err) { /* */ }
      if (xhr.status >= 200 && xhr.status < 300 && res.token) {
        var state = { token: res.token, firstName: res.firstName, answers: new Array(TOTAL).fill(null), step: -1 };
        save(state);
        showDone('pending', res.firstName);
        openTest(state);
      } else {
        fail(res.error || 'Não foi possível enviar agora. Tente novamente.', res.turnstile);
      }
    };
    xhr.onerror = function () { fail('Falha de conexão. Verifique sua internet e tente novamente.'); };
    xhr.send(data);

    function fail(msg, resetCaptcha) {
      setStatus(msg, 'error');
      submitBtn.disabled = false;
      submitBtn.classList.remove('is-loading');
      $('.tc-submit-label', submitBtn).textContent = 'Enviar candidatura';
      progressBar.hidden = true;
      if (window.turnstile && turnstileId !== null) { window.turnstile.reset(turnstileId); turnstileToken = ''; }
      if (resetCaptcha) setError('turnstile', 'Refaça a verificação de segurança.');
    }
  });

  function showDone(kind, firstName) {
    $('#apply-card').hidden = true;
    $('#resume-banner').hidden = true;
    var card = $('#done-card');
    card.hidden = false;
    var nm = firstName ? ', ' + escapeHtml(firstName) : '';
    if (kind === 'pending') {
      setSteps(2);
      $('#done-title').innerHTML = 'Currículo recebido' + nm + '!';
      $('#done-text').textContent = 'Falta só uma etapa: responda ao questionário de perfil comportamental para concluir sua candidatura.';
      $('#open-test').hidden = false;
    } else {
      setSteps(4);
      $('#done-title').innerHTML = 'Candidatura concluída' + nm + '!';
      $('#done-text').textContent = 'Recebemos seu currículo e suas respostas. Nossa equipe analisará seu perfil e entrará em contato caso seja selecionado(a) para a próxima etapa.';
      $('#open-test').hidden = true;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  $('#open-test').addEventListener('click', function () { var s = load(); if (s) openTest(s); });
  $('#resume-test').addEventListener('click', function () { var s = load(); if (s) { showDone('pending', s.firstName); openTest(s); } });

  /* ═══════════════════════════════════════════════
     QUESTIONÁRIO — MODAL PASSO A PASSO
     step: -1 introdução · 0..15 questões · 16 revisão · 17 concluído
  ═══════════════════════════════════════════════ */
  var modal = $('#disc-modal');
  var body = $('#disc-body');
  var bar = $('#disc-bar');
  var prevBtn = $('#disc-prev');
  var nextBtn = $('#disc-next');
  var counter = $('#disc-counter');
  var confirmBox = $('#disc-confirm');
  var state = null;
  var direction = 1;
  var autoTimer = null;
  var sending = false;
  var lastFocus = null;

  function openTest(s) {
    state = s;
    if (!Array.isArray(state.answers) || state.answers.length !== TOTAL) state.answers = new Array(TOTAL).fill(null);
    if (typeof state.step !== 'number') state.step = -1;
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add('disc-open');
    render();
    setTimeout(function () { $('.disc-dialog').focus(); }, 30);
  }

  function closeTest() {
    modal.hidden = true;
    confirmBox.hidden = true;
    document.body.classList.remove('disc-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function answeredCount() { return state.answers.filter(Boolean).length; }

  function render() {
    clearTimeout(autoTimer);
    var st = state.step;
    var html = '';
    var pct = st < 0 ? 0 : st >= TOTAL ? 100 : (answeredCount() / TOTAL) * 100;
    bar.style.width = pct + '%';
    prevBtn.classList.toggle('is-invisible', st < 0 || st === TOTAL + 1);
    $('#disc-foot').hidden = st === TOTAL + 1;

    if (st < 0) {
      html = '<div class="disc-step disc-intro">' +
        '<h3>Olá' + (state.firstName ? ', ' + escapeHtml(state.firstName) : '') + '! Vamos conhecer seu jeito de trabalhar.</h3>' +
        '<p>Para cada situação, escolha a alternativa que <strong>mais representa seu comportamento natural</strong> no dia a dia.</p>' +
        '<div class="disc-facts"><div class="disc-fact"><strong>16</strong><span>questões</span></div><div class="disc-fact"><strong>5–10</strong><span>minutos</span></div><div class="disc-fact"><strong>1</strong><span>resposta por questão</span></div></div>' +
        '<ul class="disc-tips"><li>Não há respostas certas ou erradas.</li><li>Responda com sinceridade, sem pensar no que “seria esperado”.</li><li>Seu progresso é salvo automaticamente neste aparelho.</li></ul>' +
        '</div>';
      counter.textContent = '';
      setNext(state.answers.some(Boolean) ? 'Continuar' : 'Começar', false);
    } else if (st < TOTAL) {
      var q = DISC.QUESTIONS[st];
      var sel = state.answers[st];
      html = '<div class="disc-step' + (direction < 0 ? ' back' : '') + '">' +
        '<div class="disc-qnum">Questão ' + (st + 1) + ' de ' + TOTAL + '</div>' +
        '<h3 class="disc-question" id="q-text">' + escapeHtml(q.text) + '</h3>' +
        '<div class="disc-options" role="radiogroup" aria-labelledby="q-text">' +
        q.options.map(function (opt, i) {
          var L = DISC.LETTERS[i];
          var checked = sel === L;
          return '<button type="button" class="disc-option" role="radio" aria-checked="' + checked + '" tabindex="' + (checked || (!sel && i === 0) ? 0 : -1) + '" data-letter="' + L + '">' +
            '<span class="disc-letter">' + L + '</span><span>' + escapeHtml(opt) + '</span></button>';
        }).join('') +
        '</div><p class="disc-hint">Toque na alternativa para avançar automaticamente.</p></div>';
      counter.textContent = answeredCount() + ' de ' + TOTAL + ' respondidas';
      setNext(st === TOTAL - 1 ? 'Revisar' : 'Próxima', !sel);
    } else if (st === TOTAL) {
      var missing = state.answers.map(function (a, i) { return a ? null : i; }).filter(function (i) { return i !== null; });
      html = '<div class="disc-step disc-review">' +
        '<h3>' + (missing.length ? 'Quase lá!' : 'Tudo pronto para enviar') + '</h3>' +
        '<p>' + (missing.length ? 'Falta' + (missing.length > 1 ? 'm ' : ' ') + missing.length + ' quest' + (missing.length > 1 ? 'ões' : 'ão') + '. Toque no número para responder.' : 'Você respondeu às 16 questões. Se quiser, toque em um número para revisar uma resposta antes de enviar.') + '</p>' +
        '<div class="disc-grid">' + state.answers.map(function (a, i) {
          return '<button type="button" class="' + (a ? 'ok' : 'missing') + '" data-goto="' + i + '" aria-label="Questão ' + (i + 1) + (a ? ', resposta ' + a : ', sem resposta') + '">' + (i + 1) + '<small>' + (a || '—') + '</small></button>';
        }).join('') + '</div><p class="disc-error" id="disc-error" role="alert"></p></div>';
      counter.textContent = answeredCount() + ' de ' + TOTAL + ' respondidas';
      setNext(sending ? 'Enviando…' : 'Enviar respostas', missing.length > 0 || sending);
    } else {
      html = '<div class="disc-step disc-final">' +
        '<div class="tc-done-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg></div>' +
        '<h3>Obrigado' + (state.firstName ? ', ' + escapeHtml(state.firstName) : '') + '!</h3>' +
        '<p>Suas respostas foram enviadas com sucesso. Sua candidatura está completa e será analisada pela equipe da Vogel.</p>' +
        '<button type="button" class="tc-btn tc-btn-primary" id="disc-finish" style="margin-top:1.4rem;width:100%;max-width:320px">Concluir</button></div>';
    }
    body.innerHTML = html;
    body.scrollTop = 0;

    if (st >= 0 && st < TOTAL) {
      body.querySelectorAll('.disc-option').forEach(function (b) { b.addEventListener('click', function () { choose(b.dataset.letter); }); });
    }
    body.querySelectorAll('[data-goto]').forEach(function (b) {
      b.addEventListener('click', function () { direction = -1; state.step = Number(b.dataset.goto); persist(); render(); });
    });
    var fin = $('#disc-finish');
    if (fin) fin.addEventListener('click', function () { closeTest(); showDone('done', state.firstName); });
  }

  function setNext(label, disabled) {
    $('span', nextBtn).textContent = label;
    nextBtn.disabled = !!disabled;
  }

  function persist() { if (state && state.step <= TOTAL) save(state); }

  function choose(letter) {
    var st = state.step;
    state.answers[st] = letter;
    persist();
    body.querySelectorAll('.disc-option').forEach(function (b) {
      var on = b.dataset.letter === letter;
      b.setAttribute('aria-checked', on);
      b.tabIndex = on ? 0 : -1;
    });
    counter.textContent = answeredCount() + ' de ' + TOTAL + ' respondidas';
    bar.style.width = (answeredCount() / TOTAL * 100) + '%';
    setNext(st === TOTAL - 1 ? 'Revisar' : 'Próxima', false);
    clearTimeout(autoTimer);
    autoTimer = setTimeout(function () { go(1); }, 380);
  }

  function go(delta) {
    if (sending) return;
    direction = delta;
    var st = state.step;
    if (delta > 0) {
      if (st === TOTAL) return submitAnswers();
      if (st >= 0 && st < TOTAL && !state.answers[st]) return;
      if (st < 0) {
        fetch(API + '/api/public/test/' + encodeURIComponent(state.token) + '/start', { method: 'POST' }).catch(function () {});
        var firstMissing = state.answers.findIndex(function (a) { return !a; });
        state.step = firstMissing === -1 ? TOTAL : firstMissing;
      } else if (st < TOTAL - 1) {
        // pula para a próxima não respondida se estiver revisando
        state.step = st + 1;
      } else {
        state.step = TOTAL;
      }
    } else {
      if (st <= -1 || st === TOTAL + 1) return;
      state.step = st - 1;
    }
    persist();
    render();
  }

  function submitAnswers() {
    if (state.answers.some(function (a) { return !a; })) return;
    sending = true;
    render();
    fetch(API + '/api/public/test/' + encodeURIComponent(state.token), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: state.answers })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) { return { ok: r.ok, status: r.status, data: data }; });
    }).then(function (res) {
      sending = false;
      if (res.ok || res.status === 409) {
        state.step = TOTAL + 1;
        clearStore();
        setSteps(3);
        render();
      } else {
        render();
        var err = $('#disc-error');
        if (err) err.textContent = res.data.error || 'Não foi possível enviar. Tente novamente.';
      }
    }).catch(function () {
      sending = false;
      render();
      var err = $('#disc-error');
      if (err) err.textContent = 'Falha de conexão. Suas respostas estão salvas — tente enviar novamente.';
    });
  }

  nextBtn.addEventListener('click', function () { go(1); });
  prevBtn.addEventListener('click', function () { go(-1); });

  function askClose() {
    if (!state || state.step === TOTAL + 1) { closeTest(); if (state) showDone('done', state.firstName); return; }
    confirmBox.hidden = false;
    $('#confirm-stay').focus();
  }
  $('#disc-close').addEventListener('click', askClose);
  $('#confirm-stay').addEventListener('click', function () { confirmBox.hidden = true; $('.disc-dialog').focus(); });
  $('#confirm-leave').addEventListener('click', function () { closeTest(); });

  document.addEventListener('keydown', function (e) {
    if (modal.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); if (!confirmBox.hidden) confirmBox.hidden = true; else askClose(); return; }
    if (!confirmBox.hidden) return;
    var st = state.step;
    var tag = (e.target.tagName || '').toLowerCase();
    if (st >= 0 && st < TOTAL && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var k = e.key.toUpperCase();
      var idx = ['1', '2', '3', '4'].indexOf(k);
      if (idx === -1) idx = DISC.LETTERS.indexOf(k);
      if (idx !== -1) { e.preventDefault(); choose(DISC.LETTERS[idx]); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var opts = Array.prototype.slice.call(body.querySelectorAll('.disc-option'));
        var cur = opts.indexOf(document.activeElement);
        var n = cur === -1 ? 0 : (cur + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
        e.preventDefault(); opts[n].focus(); return;
      }
    }
    if (e.key === 'ArrowLeft' && tag !== 'input') { go(-1); }
    if (e.key === 'ArrowRight' && tag !== 'input' && !nextBtn.disabled) { go(1); }
    if (e.key === 'Tab') {
      var focusables = Array.prototype.slice.call(modal.querySelectorAll('button:not([disabled]), [href], [tabindex="0"]')).filter(function (el) { return el.offsetParent !== null; });
      if (!focusables.length) return;
      var first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ─── Retomada: link ?teste=TOKEN ou progresso salvo ─── */
  function checkToken(token) {
    return fetch(API + '/api/public/test/' + encodeURIComponent(token)).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, data: d }; });
    });
  }

  (function resume() {
    var params = new URLSearchParams(location.search);
    var urlToken = params.get('teste');
    var saved = load();
    if (urlToken) {
      history.replaceState(null, '', location.pathname);
      checkToken(urlToken).then(function (res) {
        if (!res.ok) { setStatus(res.data.error || 'Link de questionário inválido.', 'error'); return; }
        if (res.data.status === 'concluido') { if (saved && saved.token === urlToken) clearStore(); showDone('done', res.data.firstName); return; }
        var st = saved && saved.token === urlToken ? saved : { token: urlToken, firstName: res.data.firstName, answers: new Array(TOTAL).fill(null), step: -1 };
        save(st);
        showDone('pending', st.firstName);
        openTest(st);
      }).catch(function () { /* offline */ });
      return;
    }
    if (saved && saved.token) {
      checkToken(saved.token).then(function (res) {
        if (!res.ok || res.data.status === 'concluido') { clearStore(); return; }
        $('#resume-banner').hidden = false;
      }).catch(function () { $('#resume-banner').hidden = false; });
    }
  })();
})();
