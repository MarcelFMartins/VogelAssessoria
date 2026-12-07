/* ===================================================
   VOGEL RH — Relatório gerencial (Padrão Vogel DISC, 15 etapas)
   e devolutiva individual (sem comparações internas)
   =================================================== */
(function () {
  'use strict';
  var D = window.VogelDISC, C = window.VogelCharts, UI = window.VogelUI, A = window.VogelAnalysis;
  var esc = UI.esc, pf = function (v, d) { return D.fmtPct(v, d); };
  var COL = A.COLORS;
  var params = new URLSearchParams(location.search);
  var id = Number(params.get('id'));
  var tipo = params.get('tipo') === 'devolutiva' ? 'devolutiva' : 'gerencial';
  var docEl = document.getElementById('doc');

  window.VogelApp = { onUnauthorized: function () { location.href = '/admin/'; } };

  document.getElementById('t-ger').href = '?id=' + id;
  document.getElementById('t-dev').href = '?id=' + id + '&tipo=devolutiva';
  document.getElementById(tipo === 'devolutiva' ? 't-dev' : 't-ger').classList.add('on');
  document.getElementById('back').href = '/admin/#/candidatos/' + id;
  document.getElementById('print').addEventListener('click', function () { window.print(); });

  if (!id) { docEl.innerHTML = '<div class="r-loading">Candidato não informado.</div>'; return; }

  Promise.all([UI.api('/candidates/' + id), UI.api('/disc/population')]).then(function (res) {
    var c = res[0].candidate;
    var pop = res[1].candidates;
    if (!c.pct) { docEl.innerHTML = '<div class="r-loading">Este candidato ainda não respondeu ao questionário.</div>'; return; }
    var an = A.analyze(c, pop);
    var fileName = (tipo === 'devolutiva' ? 'Devolutiva_DISC_' : 'Relatorio_DISC_') + c.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_');
    document.title = fileName;
    docEl.innerHTML = tipo === 'devolutiva' ? devolutiva(c, an) : gerencial(c, an);
  }).catch(function (err) {
    if (err.status === 401) return;
    docEl.innerHTML = '<div class="r-loading">Não foi possível carregar: ' + esc(err.message) + '</div>';
  });

  function headBlock(kind) {
    return '<div class="doc-top"></div><header class="r-head"><div class="r-brand"><strong>VOGEL</strong><span>Assessoria Contábil &amp; Consultoria</span></div>' +
      '<div class="right"><b>' + kind + '</b>' + esc(UI.fmtLongDate()).toUpperCase() + '</div></header>';
  }

  function dist(an) {
    var top = an.primary;
    return '<div class="r-dist">' + D.DIM_ORDER.map(function (k) {
      var isTop = an.profile.indexOf(k) === 0 || an.pct[k] === an.pct[top];
      return '<div class="row' + (isTop ? ' top' : '') + '"><span>' + k + ' · ' + D.DIMS[k].name + '</span><span class="track"><span class="fill" style="width:' + an.pct[k] + '%"></span></span><span class="c">' + an.counts[k] + '/16</span><span class="v">' + pf(an.pct[k]) + '</span></div>';
    }).join('') + '</div>';
  }

  function highlight(an) {
    var tops = an.profile.length > 1 && an.pct[an.profile[0]] === an.pct[an.profile[1]] ? an.profile.split('') : [an.primary];
    var name = tops.map(function (k) { return k; }).join('') + ' | ' + tops.map(function (k) { return D.DIMS[k].name; }).join(' · ');
    return '<div class="r-highlight"><div><small>Dimensão predominante' + (tops.length > 1 ? ' (empate)' : '') + '</small><strong>' + esc(name) + '</strong><p>' + esc(an.profileSummary) + '</p></div><div class="big">' + pf(an.pct[an.primary]) + '</div></div>';
  }

  /* ═══ DEVOLUTIVA INDIVIDUAL — 1 página, sem dados internos ═══ */
  function devolutiva(c, an) {
    return '<article class="doc devolutiva">' + headBlock('Devolutiva individual') +
      '<h1 class="r-title">Avaliação comportamental</h1><p class="r-sub">DISC / Perfil profissional</p>' +
      '<div class="r-name"><strong>' + esc(c.name) + '</strong><span>16 de 16 respostas</span></div>' +
      highlight(an) +
      '<section class="r-sec"><h2>Distribuição das respostas</h2>' + dist(an) + '</section>' +
      '<section class="r-sec"><h2>O que suas respostas indicam</h2><p>' + esc(an.indicates) + '</p></section>' +
      '<section class="r-sec"><h2>Pontos fortes identificados</h2><ul class="dots">' + an.devStrengths.slice(0, 4).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></section>' +
      '<section class="r-sec"><h2>Oportunidades de desenvolvimento</h2><p>' + esc(an.devOpportunity) + '</p></section>' +
      '<div class="r-foot">Sobre a avaliação: questionário adaptado, inspirado no DISC, sem validação psicométrica. Os percentuais representam a frequência das alternativas escolhidas, e não uma medida científica de personalidade ou competência. As interpretações são hipóteses para reflexão.</div>' +
      '<div class="r-pagefoot"><span>Vogel Assessoria Contábil &amp; Consultoria</span><span>01 / 01</span></div>' +
      '</article>';
  }

  /* ═══ RELATÓRIO GERENCIAL ═══ */
  function sec(n, title, body, cls) {
    return '<section class="r-sec ' + (cls || '') + '"><h2><span class="n">' + String(n).padStart(2, '0') + '</span>' + title + '</h2>' + body + '</section>';
  }
  function list(items) { return '<ul class="r-list">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
  function delta(v) {
    var cls = Math.abs(v) < 6.25 ? 'neu' : v > 0 ? 'pos' : 'neg';
    return '<td class="num ' + cls + '">' + (v > 0 ? '+' : '') + v.toFixed(2).replace('.', ',') + ' p.p.</td>';
  }
  function rk(r) { return r ? r.position + 'º de ' + r.total : '—'; }

  function compareRef(c, an, rid) {
    var ref = D.REFERENCES[rid];
    var rel = an.relations.find(function (r) { return r.id === rid; });
    var first = c.name.split(' ')[0];
    var series = [{ label: first, color: COL.candidate, pct: an.pct, cand: true }, { label: ref.name, color: COL[rid], pct: an.refs[rid] }];
    return '<div class="r-grid"><div>' + C.legend(series) + '<div style="margin-top:.6rem">' + C.compareBars(series) + '</div></div>' +
      '<div><div class="kpis" style="grid-template-columns:1fr 1fr"><div class="kpi"><small>Aderência</small><strong>' + pf(an.sims[rid], 1) + '</strong><span>' + rk(an.ranking[rid]) + ' candidatos</span></div>' +
      '<div class="kpi"><small>Respostas iguais</small><strong>' + rel.agreement.same + '/' + rel.agreement.total + '</strong><span>questões de referência</span></div></div>' +
      '<table class="rt" style="margin-top:.7rem"><thead><tr><th>Dim.</th><th class="num">' + esc(first) + '</th><th class="num">' + ref.name + '</th><th class="num">Diferença</th></tr></thead><tbody>' +
      D.DIM_ORDER.map(function (k) { return '<tr><td>' + k + ' · ' + D.DIMS[k].name + '</td><td class="num">' + pf(an.pct[k]) + '</td><td class="num">' + pf(an.refs[rid][k]) + '</td>' + delta(an.diffs[rid][k]) + '</tr>'; }).join('') +
      '</tbody></table>' +
      '<p class="small" style="margin-top:.6rem"><b>' + ref.name + ' (perfil ' + ref.profile + '):</b> foco ' + ref.management.foco.toLowerCase() + ', decisão por ' + ref.management.decisao.toLowerCase() + ', contribuição em ' + ref.management.contribuicao.toLowerCase() + '.</p>' +
      '</div></div>';
  }

  function gerencial(c, an) {
    var first = c.name.split(' ')[0];
    var refSeries = [
      { label: first, color: COL.candidate, pct: an.pct, cand: true },
      { label: 'Matheus', color: COL.matheus, pct: an.refs.matheus },
      { label: 'Monica', color: COL.monica, pct: an.refs.monica },
      { label: 'Ref. vaga', color: COL.vaga, pct: an.refs.vaga, dashed: true }
    ];
    if (an.poolAvg) refSeries.push({ label: 'Média candidatos', color: COL.pool, pct: an.poolAvg });
    var sw = c.swot || an.swot;
    var comp = c.competencies || {};
    var iv = c.interview || {};
    var compFilled = D.COMPETENCIES.filter(function (k) { return comp[k.key] >= 1; }).length;

    var h = '<article class="doc">' + headBlock('Relatório gerencial · uso interno') +
      '<h1 class="r-title">Análise comportamental</h1><p class="r-sub">Padrão Vogel DISC v' + D.VERSION + ' · ' + esc(c.position || 'Auxiliar Administrativo') + '</p>' +
      '<div class="kpis"><div class="kpi"><small>Perfil</small><strong>' + esc(an.profile) + '</strong><span>' + esc(an.style) + '</span></div>' +
      '<div class="kpi"><small>Aderência à vaga</small><strong>' + pf(an.sims.vaga, 1) + '</strong><span>' + rk(an.ranking.vaga) + '</span></div>' +
      '<div class="kpi"><small>Aderência à gestão</small><strong>' + pf(an.sims.gestao, 1) + '</strong><span>' + rk(an.ranking.gestao) + '</span></div>' +
      '<div class="kpi"><small>Competências</small><strong>' + (c.competencyScore != null ? String(c.competencyScore).replace('.', ',') : '—') + '</strong><span>' + (compFilled ? compFilled + '/9 avaliadas' : 'pendente') + '</span></div></div>';

    // 01
    h += sec(1, 'Identificação do candidato', '<div class="tw"><table class="rt"><tbody>' +
      '<tr><td style="width:34%"><b>Nome</b></td><td>' + esc(c.name) + '</td></tr>' +
      '<tr><td><b>Celular</b></td><td>' + esc(c.phone) + '</td></tr>' +
      '<tr><td><b>E-mail</b></td><td>' + esc(c.email) + '</td></tr>' +
      '<tr><td><b>Vaga</b></td><td>' + esc(c.position) + '</td></tr>' +
      '<tr><td><b>Status no processo</b></td><td>' + esc(UI.STATUS_LABEL[c.status] || c.status) + '</td></tr>' +
      '<tr><td><b>Candidatura</b></td><td>' + UI.fmtDate(c.createdAt, true) + '</td></tr>' +
      '<tr><td><b>Questionário concluído</b></td><td>' + UI.fmtDate(c.testCompletedAt, true) + ' · tempo de resposta ' + UI.fmtDuration(c.testDurationSec) + '</td></tr>' +
      '</tbody></table></div>');
    // 02
    h += sec(2, 'Resultado individual DISC', highlight(an) + dist(an) + '<p class="r-note">Cada resposta vale 1 ponto (6,25 p.p.). Total conferido: 16 pontos.</p>');
    // 03
    h += sec(3, 'Gráfico do perfil comportamental', '<div class="r-charts"><div>' + C.donut(an.pct, { size: 180, label: an.profile }) + '<div class="cap">Distribuição DISC</div></div>' +
      '<div>' + C.donutLegend(an.pct, an.counts) + '</div>' +
      '<div style="width:280px;max-width:100%">' + C.radar(refSeries.slice(0, 4), { size: 280 }) + '<div class="cap">Radar: candidato × Matheus × Monica × vaga</div></div></div>');
    // 04
    h += sec(4, 'Análise das características declaradas', '<p>' + esc(an.indicates) + '</p><div class="tw" style="margin-top:.6rem"><table class="rt"><thead><tr><th>Característica</th><th>' + esc(first) + '</th><th>Matheus</th><th>Monica</th></tr></thead><tbody>' +
      an.characteristics.map(function (r) {
        return '<tr><td><b>' + esc(r.label) + '</b></td><td>' + esc(r.candidate) + '</td><td class="' + (r.matchMatheus ? 'match' : '') + '">' + esc(r.matheus) + (r.matchMatheus ? ' ✓' : '') + '</td><td class="' + (r.matchMonica ? 'match' : '') + '">' + esc(r.monica) + (r.matchMonica ? ' ✓' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="r-note">✓ = mesma alternativa escolhida pela referência.</p>', 'can-break');
    // 05
    h += sec(5, 'Pontos fortes e aspectos a investigar', '<div class="r-grid"><div class="r-box swot-s"><h4>Pontos fortes</h4>' + list(an.strengths) + '</div><div class="r-box swot-w"><h4>Aspectos a investigar</h4>' + list(an.investigate) + '</div></div>');
    // 06 / 07
    h += sec(6, 'Comparação com Matheus', compareRef(c, an, 'matheus'));
    h += sec(7, 'Comparação com Monica', compareRef(c, an, 'monica'));
    // 08
    h += sec(8, 'Comparação com a referência ilustrativa da vaga', '<div class="tw"><table class="rt"><thead><tr><th>Dimensão</th><th class="num">Candidato</th><th class="num">Referência</th><th class="num">Diferença</th><th>Necessidade da função</th><th>Leitura</th></tr></thead><tbody>' +
      an.jobRows.map(function (r) { return '<tr><td>' + r.dim + ' · ' + D.DIMS[r.dim].name + '</td><td class="num">' + pf(r.candidate) + '</td><td class="num">' + pf(r.reference, 0) + '</td>' + delta(r.diff) + '<td>' + esc(r.need) + '</td><td>' + esc(r.reading) + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="r-note">Referência ilustrativa, sem caráter eliminatório. Aderência descritiva: ' + pf(an.sims.vaga, 1) + '.</p>');
    // 09
    h += sec(9, 'Composição comportamental da equipe', '<div class="tw"><table class="rt"><thead><tr><th>Dim.</th><th class="num">Matheus</th><th class="num">Monica</th><th class="num">Candidato</th><th class="num">Ref. vaga</th><th class="num">Média com candidato</th><th class="num">Variação</th></tr></thead><tbody>' +
      D.DIM_ORDER.map(function (k) { return '<tr><td>' + k + '</td><td class="num">' + pf(an.refs.matheus[k]) + '</td><td class="num">' + pf(an.refs.monica[k]) + '</td><td class="num"><b>' + pf(an.pct[k]) + '</b></td><td class="num">' + pf(an.refs.vaga[k], 0) + '</td><td class="num">' + pf(an.team[k], 3) + '</td>' + delta(an.teamDelta[k]) + '</tr>'; }).join('') +
      '</tbody></table></div><p class="r-note">Média com candidato = (Matheus + Monica + candidato) ÷ 3. Variação em relação à média atual da gestão. Equilíbrio entre dimensões: ' + pf(an.gestaoBalance, 1) + ' → ' + pf(an.teamBalance, 1) + ' (100% = distribuição uniforme).</p>' +
      '<div style="margin-top:.8rem">' + C.legend(refSeries) + '<div style="margin-top:.6rem">' + C.compareBars(refSeries) + '</div></div>', 'can-break');
    // 09b — candidatos
    var others = an.peers;
    h += sec('9b', 'Comparação com os demais candidatos', an.poolSize ? (
      '<div class="tw"><table class="rt"><thead><tr><th>Dimensão</th><th class="num">Candidato</th><th class="num">Média dos candidatos</th><th class="num">Diferença</th><th class="num">Percentil</th></tr></thead><tbody>' +
      D.DIM_ORDER.map(function (k) { return '<tr><td>' + k + ' · ' + D.DIMS[k].name + '</td><td class="num">' + pf(an.pct[k]) + '</td><td class="num">' + pf(an.poolAvg[k]) + '</td>' + delta(an.diffs.pool[k]) + '<td class="num">P' + Math.round(an.percentiles[k]) + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="r-note">Base: ' + an.poolSize + ' outro(s) candidato(s) com questionário concluído. Percentil = % dos demais com valor menor.</p>' +
      '<div class="r-grid" style="margin-top:.8rem"><div><h3>Posição no ranking de aderência</h3><table class="rt"><tbody>' +
      '<tr><td>Referência da vaga</td><td class="num">' + rk(an.ranking.vaga) + '</td></tr><tr><td>Média da gestão</td><td class="num">' + rk(an.ranking.gestao) + '</td></tr>' +
      '<tr><td>Matheus</td><td class="num">' + rk(an.ranking.matheus) + '</td></tr><tr><td>Monica</td><td class="num">' + rk(an.ranking.monica) + '</td></tr>' +
      (an.ranking.competencias ? '<tr><td>Competências (entrevista)</td><td class="num">' + rk(an.ranking.competencias) + '</td></tr>' : '') +
      '</tbody></table></div><div><h3>Perfis mais semelhantes</h3><table class="rt"><tbody>' +
      others.slice(0, 5).map(function (p) { return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.profile) + '</td><td class="num">' + pf(p.similarity, 1) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>') : '<p class="r-muted">Primeiro questionário concluído no processo: ainda não há outros candidatos para comparação.</p>');
    // 10
    h += sec(10, 'Análise SWOT individual (hipóteses)', '<div class="r-grid">' +
      '<div class="r-box swot-s"><h4>Forças</h4>' + list(sw.strengths) + '</div><div class="r-box swot-w"><h4>Fraquezas potenciais</h4>' + list(sw.weaknesses) + '</div>' +
      '<div class="r-box swot-o"><h4>Oportunidades</h4>' + list(sw.opportunities) + '</div><div class="r-box swot-t"><h4>Ameaças</h4>' + list(sw.threats) + '</div></div>' +
      '<p class="r-note">' + (c.swot ? 'SWOT revisada pela gestão.' : 'SWOT gerada a partir das respostas; revisar após a entrevista.') + '</p>', 'page-break');
    // 11
    h += sec(11, 'Potenciais sinergias e conflitos', '<div class="r-grid">' + an.relations.map(function (r) {
      return '<div class="r-box"><h4>Com ' + esc(r.name) + ' · aderência ' + pf(r.similarity, 1) + '</h4><b class="small" style="color:#2f7a57">Sinergias</b>' + list(r.synergies.concat(r.complements)) + '<b class="small" style="color:#a94442;display:block;margin-top:.4rem">Possíveis conflitos</b>' + list(r.conflicts) + '</div>';
    }).join('') + '</div>');
    // 12
    h += sec(12, 'Estratégia de liderança e treinamento', '<div class="r-grid"><div class="r-box"><h4>Liderança</h4>' + list(an.leadership) + '</div><div class="r-box"><h4>Treinamento</h4>' + list(an.training) + '</div></div>');
    // 13
    h += sec(13, 'Cinco perguntas para entrevista presencial', D.INTERVIEW.map(function (q, i) {
      var ans = iv[q.key];
      return '<div class="qa"><b>' + (i + 1) + '. ' + esc(q.title) + '</b><p>' + esc(q.q) + '</p><div class="ans' + (ans ? '' : ' empty') + '">' + (ans ? esc(ans) : 'Resposta não registrada.') + '</div></div>';
    }).join('') + '<h3>Aprofundamentos sugeridos para este perfil</h3>' + list(an.probes) +
      (iv._extra ? '<h3>Observações gerais</h3><div class="opinion">' + esc(iv._extra) + '</div>' : '') +
      (iv._date ? '<p class="r-note">Entrevista realizada em ' + UI.fmtDate(iv._date + 'T12:00:00') + '.</p>' : ''), 'can-break');
    // 14
    var compRows = D.COMPETENCIES.map(function (k) {
      var n = comp[k.key];
      return '<tr><td>' + esc(k.label) + '</td><td class="num">' + k.weight + '%</td><td class="num">' + (n || '—') + '</td><td class="num">' + (n ? (k.weight * n / 5).toFixed(1).replace('.', ',') : '—') + '</td></tr>';
    }).join('');
    h += sec(14, 'Parecer gerencial fundamentado em evidências', '<div class="tw"><table class="rt"><thead><tr><th>Competência</th><th class="num">Peso</th><th class="num">Nota (1–5)</th><th class="num">Pontos</th></tr></thead><tbody>' + compRows +
      '<tr><td><b>Pontuação ponderada (0 a 100)</b></td><td class="num">100%</td><td></td><td class="num"><b>' + (c.competencyScore != null ? String(c.competencyScore).replace('.', ',') : '—') + '</b></td></tr></tbody></table></div>' +
      (comp._notes ? '<h3>Evidências observadas</h3><div class="opinion">' + esc(comp._notes) + '</div>' : '') +
      '<h3>Parecer</h3>' + (c.opinion ? '<div class="opinion">' + esc(c.opinion) + '</div>' : '<div class="opinion" style="color:#8794a6"><i>Parecer ainda não registrado. Síntese automática para apoio:</i><br>' + esc(an.synthesis) + '</div>'), 'can-break');
    // 15
    h += sec(15, 'Devolutiva individual', '<p class="r-muted">A devolutiva para envio ao candidato (sem comparações internas, dados da gestão ou de outros candidatos) está disponível em <a href="?id=' + c.id + '&tipo=devolutiva"><b>Devolutiva</b></a>, no topo desta página.</p>');

    h += '<div class="r-foot"><b>Limites metodológicos.</b> O instrumento é uma adaptação inspirada no DISC, sem validação psicométrica. Os percentuais são frequências de alternativas, não medições de personalidade, competência ou aptidão. Pontuações baixas ou nulas não demonstram ausência de habilidades. As médias são descritivas, não indicadores de desempenho coletivo. As hipóteses gerenciais devem ser verificadas por entrevista, experiência e teste prático. O resultado não deve ser utilizado isoladamente para decidir pela contratação.</div>' +
      '<div class="r-pagefoot"><span>Uso interno · Padrão DISC v' + D.VERSION + '</span><span>Gerado em ' + UI.fmtDate(new Date(), true) + '</span></div></article>';
    return h;
  }
})();
