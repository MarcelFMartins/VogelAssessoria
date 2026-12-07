/* ===================================================
   VOGEL RH — Visualizador de PDF (pdf.js)
   Renderiza o currículo em canvas: funciona em celulares
   (Android/iOS), que não exibem PDF em iframe.
   =================================================== */
(function (root) {
  'use strict';
  var UI = root.VogelUI;
  var lib = null;

  function loadLib() {
    if (lib) return Promise.resolve(lib);
    return import('/vendor/pdfjs/pdf.min.mjs').then(function (m) {
      m.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
      lib = m;
      return m;
    });
  }

  function mount(container, url, opts) {
    opts = opts || {};
    container.innerHTML =
      '<div class="pdfv">' +
      '<div class="pdfv-bar">' +
      '<button class="btn btn-sm btn-icon" data-act="out" title="Diminuir zoom" aria-label="Diminuir zoom">' + UI.icon('zoomout') + '</button>' +
      '<span class="info" data-zoom>100%</span>' +
      '<button class="btn btn-sm btn-icon" data-act="in" title="Aumentar zoom" aria-label="Aumentar zoom">' + UI.icon('zoomin') + '</button>' +
      '<button class="btn btn-sm" data-act="fit">Ajustar</button>' +
      '<span class="info" data-pages></span><span class="spacer"></span>' +
      '<a class="btn btn-sm" href="' + url + '" target="_blank" rel="noopener">' + UI.icon('external') + '<span>Abrir</span></a>' +
      '<a class="btn btn-sm" href="' + url + (url.indexOf('?') === -1 ? '?' : '&') + 'download=1">' + UI.icon('download') + '<span>Baixar</span></a>' +
      '</div>' +
      '<div class="pdfv-pages" data-pages-box><div class="pdfv-msg">Carregando currículo…</div></div>' +
      '</div>';
    var box = container.querySelector('[data-pages-box]');
    var zoomLabel = container.querySelector('[data-zoom]');
    var pagesLabel = container.querySelector('[data-pages]');
    var doc = null, scale = null, fitScale = 1, renderToken = 0;

    function computeFit(page) {
      var vp = page.getViewport({ scale: 1 });
      var avail = Math.max(240, box.clientWidth - 24);
      return Math.min(1.35, avail / vp.width);
    }

    function render() {
      if (!doc) return;
      var token = ++renderToken;
      box.innerHTML = '';
      zoomLabel.textContent = Math.round(scale * 100) + '%';
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var chain = Promise.resolve();
      for (var i = 1; i <= doc.numPages; i++) {
        (function (n) {
          chain = chain.then(function () {
            if (token !== renderToken) return;
            return doc.getPage(n).then(function (page) {
              if (token !== renderToken) return;
              var vp = page.getViewport({ scale: scale });
              var canvas = document.createElement('canvas');
              canvas.width = Math.floor(vp.width * dpr);
              canvas.height = Math.floor(vp.height * dpr);
              canvas.style.width = Math.floor(vp.width) + 'px';
              canvas.style.height = Math.floor(vp.height) + 'px';
              canvas.setAttribute('aria-label', 'Página ' + n);
              box.appendChild(canvas);
              return page.render({ canvasContext: canvas.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
            });
          });
        })(i);
      }
      return chain;
    }

    container.querySelector('.pdfv-bar').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b || !doc) return;
      var a = b.dataset.act;
      if (a === 'in') scale = Math.min(4, scale * 1.2);
      if (a === 'out') scale = Math.max(.3, scale / 1.2);
      if (a === 'fit') scale = fitScale;
      render();
    });

    loadLib().then(function (pdfjs) {
      return pdfjs.getDocument({
        url: url, withCredentials: true,
        cMapUrl: '/vendor/pdfjs-cmaps/', cMapPacked: true,
        standardFontDataUrl: '/vendor/pdfjs-fonts/'
      }).promise;
    }).then(function (d) {
      doc = d;
      pagesLabel.textContent = d.numPages + (d.numPages > 1 ? ' páginas' : ' página');
      return d.getPage(1);
    }).then(function (p) {
      fitScale = computeFit(p);
      scale = fitScale;
      return render();
    }).catch(function (err) {
      console.error(err);
      box.innerHTML = '<div class="pdfv-msg">Não foi possível exibir a pré-visualização.<br><a style="color:#fff;text-decoration:underline" href="' + url + '" target="_blank" rel="noopener">Abrir o PDF em nova aba</a></div>';
    });

    var onResize = UI.debounce(function () {
      if (!doc || !container.isConnected) { window.removeEventListener('resize', onResize); return; }
      var wasFit = Math.abs(scale - fitScale) < .01;
      doc.getPage(1).then(function (p) { fitScale = computeFit(p); if (wasFit) { scale = fitScale; render(); } });
    }, 250);
    window.addEventListener('resize', onResize);
  }

  root.VogelPDF = { mount: mount };
})(typeof self !== 'undefined' ? self : this);
