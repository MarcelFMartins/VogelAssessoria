/* ===================================================
   VOGEL RH — Gráficos (SVG/HTML, sem dependências)
   =================================================== */
(function (root) {
  'use strict';
  var D = root.VogelDISC;
  var ORDER = D.DIM_ORDER;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pf(v, d) { return D.fmtPct(v, d); }

  /* Rosca DISC (D no topo, sentido horário) */
  function donut(pct, opts) {
    opts = opts || {};
    var size = opts.size || 170, th = opts.thickness || 24, r = (size - th) / 2, c = size / 2, C = 2 * Math.PI * r;
    var offset = 0, gap = opts.gap == null ? 1.5 : opts.gap;
    var segs = ORDER.map(function (k) {
      var len = (pct[k] || 0) / 100 * C;
      var seg = len > 0 ? '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + D.DIMS[k].color + '" stroke-width="' + th +
        '" stroke-dasharray="' + Math.max(0, len - gap) + ' ' + (C - Math.max(0, len - gap)) + '" stroke-dashoffset="' + (-offset) + '" transform="rotate(-90 ' + c + ' ' + c + ')"><title>' + D.DIMS[k].name + ': ' + pf(pct[k]) + '</title></circle>' : '';
      offset += len;
      return seg;
    }).join('');
    var label = opts.label != null ? opts.label : '';
    var fs = label.length > 2 ? size * .2 : size * .26;
    return '<svg class="donut" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" role="img" aria-label="Distribuição DISC ' + esc(label) + '">' +
      '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="#eef1f6" stroke-width="' + th + '"/>' + segs +
      (label ? '<text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="Inter,system-ui,sans-serif" font-weight="800" font-size="' + fs + '" fill="#1a2d4a">' + esc(label) + '</text>' : '') +
      (opts.sub ? '<text x="50%" y="' + (c + fs * .75) + '" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="' + size * .065 + '" fill="#8d99ab">' + esc(opts.sub) + '</text>' : '') +
      '</svg>';
  }

  function donutLegend(pct, counts) {
    return '<div class="donut-legend">' + ORDER.map(function (k) {
      return '<div><i style="background:' + D.DIMS[k].color + '"></i>' + k + ' · ' + D.DIMS[k].name + '<b>' + (counts ? counts[k] + '/16 · ' : '') + pf(pct[k]) + '</b></div>';
    }).join('') + '</div>';
  }

  /* Barras comparativas por dimensão.
     series: [{ label, color, pct, cand: bool, dashed: bool }] */
  function compareBars(series, opts) {
    opts = opts || {};
    var max = opts.max || 100;
    return '<div class="bars">' + ORDER.map(function (k) {
      return '<div><div class="bar-group-title"><span class="tag" style="background:' + D.DIMS[k].color + '">' + k + '</span>' + D.DIMS[k].name + '</div>' +
        series.map(function (s) {
          var v = s.pct ? s.pct[k] : 0;
          var bg = s.dashed ? 'repeating-linear-gradient(90deg,' + s.color + ' 0 6px,' + s.color + '55 6px 9px)' : s.color;
          return '<div class="bar-row' + (s.cand ? ' is-cand' : '') + '"><span class="who" title="' + esc(s.label) + '">' + esc(s.label) + '</span>' +
            '<span class="bar-track"><span class="bar-fill" style="width:' + Math.min(100, v / max * 100) + '%;background:' + bg + '"></span></span>' +
            '<span class="val">' + pf(v) + '</span></div>';
        }).join('') + '</div>';
    }).join('') + '</div>';
  }

  function legend(series) {
    return '<div class="legend">' + series.map(function (s) {
      return '<span><i class="' + (s.dashed ? 'dash' : '') + '" style="background:' + s.color + '"></i>' + esc(s.label) + '</span>';
    }).join('') + '</div>';
  }

  /* Radar de 4 eixos (D topo, I direita, S base, C esquerda) */
  function radar(series, opts) {
    opts = opts || {};
    var size = opts.size || 300, c = size / 2, R = size / 2 - 34;
    var maxV = Math.max(50, Math.ceil(Math.max.apply(null, series.map(function (s) { return Math.max(s.pct.D, s.pct.I, s.pct.S, s.pct.C); })) / 12.5) * 12.5);
    var ang = { D: -90, I: 0, S: 90, C: 180 };
    function pt(k, v) { var a = ang[k] * Math.PI / 180; var rr = v / maxV * R; return [c + rr * Math.cos(a), c + rr * Math.sin(a)]; }
    var grid = '';
    for (var g = 1; g <= 4; g++) {
      var gv = maxV * g / 4;
      grid += '<polygon points="' + ORDER.map(function (k) { return pt(k, gv).join(','); }).join(' ') + '" fill="none" stroke="#e3e8f0" stroke-width="1"/>';
      grid += '<text x="' + (c + 4) + '" y="' + (c - gv / maxV * R - 3) + '" font-size="9" fill="#a3aec0" font-family="Inter,sans-serif">' + Math.round(gv) + '%</text>';
    }
    var axes = ORDER.map(function (k) {
      var p = pt(k, maxV), lp = pt(k, maxV * 1.16);
      return '<line x1="' + c + '" y1="' + c + '" x2="' + p[0] + '" y2="' + p[1] + '" stroke="#e3e8f0"/>' +
        '<text x="' + lp[0] + '" y="' + lp[1] + '" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="800" fill="' + D.DIMS[k].color + '" font-family="Inter,sans-serif">' + k + '</text>';
    }).join('');
    var polys = series.map(function (s) {
      var pts = ORDER.map(function (k) { return pt(k, s.pct[k]).join(','); }).join(' ');
      return '<polygon points="' + pts + '" fill="' + s.color + '" fill-opacity="' + (s.cand ? .22 : .06) + '" stroke="' + s.color + '" stroke-width="' + (s.cand ? 2.6 : 1.6) + '"' + (s.dashed ? ' stroke-dasharray="5 4"' : '') + ' stroke-linejoin="round"><title>' + esc(s.label) + '</title></polygon>' +
        (s.cand ? ORDER.map(function (k) { var p = pt(k, s.pct[k]); return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="' + s.color + '"/>'; }).join('') : '');
    }).join('');
    return '<svg viewBox="0 0 ' + size + ' ' + size + '" width="100%" style="max-width:' + size + 'px;display:block;margin:auto" role="img" aria-label="Radar comparativo DISC">' + grid + axes + polys + '</svg>';
  }

  /* Colunas de linha do tempo (candidaturas × testes) */
  function timeline(data) {
    var w = 600, h = 170, pad = 22, n = data.length;
    var max = Math.max(1, Math.max.apply(null, data.map(function (d) { return Math.max(d.applications, d.tests); })));
    var bw = (w - pad * 2) / n;
    var bars = data.map(function (d, i) {
      var x = pad + i * bw;
      var ha = d.applications / max * (h - 40), ht = d.tests / max * (h - 40);
      var label = new Date(d.date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      return '<g><title>' + label + ': ' + d.applications + ' candidatura(s), ' + d.tests + ' teste(s)</title>' +
        '<rect x="' + (x + bw * .12) + '" y="' + (h - 20 - ha) + '" width="' + bw * .38 + '" height="' + Math.max(ha, d.applications ? 2 : 0) + '" rx="2" fill="#4a72b0"/>' +
        '<rect x="' + (x + bw * .5) + '" y="' + (h - 20 - ht) + '" width="' + bw * .38 + '" height="' + Math.max(ht, d.tests ? 2 : 0) + '" rx="2" fill="#7fc3a1"/>' +
        (i % 5 === 0 || i === n - 1 ? '<text x="' + (x + bw / 2) + '" y="' + (h - 5) + '" text-anchor="middle" font-size="9" fill="#8d99ab" font-family="Inter,sans-serif">' + label + '</text>' : '') + '</g>';
    }).join('');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" preserveAspectRatio="none" style="height:190px;display:block"><line x1="' + pad + '" x2="' + (w - pad) + '" y1="' + (h - 20) + '" y2="' + (h - 20) + '" stroke="#e3e8f0"/>' +
      '<text x="' + pad + '" y="12" font-size="9" fill="#a3aec0" font-family="Inter,sans-serif">máx. ' + max + '/dia</text>' + bars + '</svg>';
  }

  function meter(label, value, color, sub) {
    var v = value == null ? 0 : value;
    return '<div class="meter"><div class="meter-top"><span>' + esc(label) + (sub ? ' <span class="faint small">' + esc(sub) + '</span>' : '') + '</span><strong>' + (value == null ? '—' : pf(v, 1)) + '</strong></div>' +
      '<div class="meter-track"><span style="width:' + Math.min(100, v) + '%;background:' + (color || '#4a72b0') + '"></span></div></div>';
  }

  function strip(pct) {
    if (!pct) return '<span class="faint small">—</span>';
    return '<span class="dimdots" title="' + ORDER.map(function (k) { return k + ' ' + pf(pct[k], 1); }).join(' · ') + '">' +
      ORDER.map(function (k) { return '<span style="width:' + pct[k] + '%;background:' + D.DIMS[k].color + '"></span>'; }).join('') + '</span>';
  }

  function ring(v) {
    if (v == null) return '<span class="faint small">—</span>';
    return '<span class="score-ring" style="--v:' + v + '" title="' + String(v).replace('.', ',') + ' de 100">' + Math.round(v) + '</span>';
  }

  function heatColor(v) {
    // 0–100 → branco → azul
    var t = Math.max(0, Math.min(1, (v - 20) / 80));
    var r = Math.round(255 - t * (255 - 74)), g = Math.round(255 - t * (255 - 114)), b = Math.round(255 - t * (255 - 176));
    return 'rgb(' + r + ',' + g + ',' + b + ');color:' + (t > .55 ? '#fff' : '#1c2738');
  }

  root.VogelCharts = { donut: donut, donutLegend: donutLegend, compareBars: compareBars, legend: legend, radar: radar, timeline: timeline, meter: meter, strip: strip, ring: ring, heatColor: heatColor, esc: esc };
})(typeof self !== 'undefined' ? self : this);
