/* ===================================================
   VOGEL RH — Motor de análise DISC
   Gera comparações, percentis, SWOT, sinergias, estratégia e perguntas
   seguindo o Padrão Vogel DISC v1.0. Textos são HIPÓTESES de trabalho.
   =================================================== */
(function (root) {
  'use strict';
  var D = root.VogelDISC;
  var ORDER = D.DIM_ORDER;
  var HIGH = 37.5;   // ≥ 6/16
  var MID = 25;      // ≥ 4/16
  var LOW = 12.5;    // ≤ 2/16

  var PEOPLE_COLORS = { candidate: '#D9822B', matheus: '#2E4A6B', monica: '#8C9BAD', vaga: '#3F9C74', pool: '#B7C3D3', gestao: '#5B7BA6' };

  var LIB = {
    D: {
      strengths: ['Iniciativa para assumir tarefas e resolver problemas.', 'Foco em resultados e na conclusão das atividades.', 'Agilidade para decidir em situações urgentes.'],
      weaknesses: ['Possível impaciência com processos lentos ou muito detalhados.', 'Tendência a decidir rapidamente sem consultar a equipe.', 'Risco de pular etapas de conferência sob pressão.'],
      investigate: ['Iniciativa diante de situações sem orientação clara.', 'Postura para assumir responsabilidades e decidir com autonomia.'],
      devOpportunity: 'equilibrar a agilidade com escuta e conferência antes de concluir',
      lead: 'Delegar metas claras com autonomia e pontos de controle definidos; oferecer desafios e explicar o “porquê” das regras.',
      training: 'Autonomia e resolução de problemas: estudos de caso práticos e responsabilidades assumidas de forma progressiva.'
    },
    I: {
      strengths: ['Facilidade de comunicação e relacionamento com clientes.', 'Capacidade de motivar colegas e favorecer o bom clima.', 'Abertura à troca de ideias e ao trabalho colaborativo.'],
      weaknesses: ['Possível dispersão em tarefas repetitivas e de conferência.', 'Tendência a priorizar conversas em detrimento de prazos.', 'Menor atenção a detalhes de documentação.'],
      investigate: ['Comunicação e atendimento ao público (peso de 20% na matriz).', 'Desenvoltura em contatos telefônicos e presenciais com clientes.'],
      devOpportunity: 'equilibrar a comunicação com foco em prazos, registros e detalhes',
      lead: 'Feedbacks frequentes e reconhecimento; envolver no atendimento; registrar combinados e prazos por escrito.',
      training: 'Atendimento ao cliente e comunicação: roteiros de atendimento, telefone e WhatsApp profissional.'
    },
    S: {
      strengths: ['Paciência e constância nas rotinas.', 'Cooperação e apoio aos colegas.', 'Calma sob pressão e em períodos de vencimentos.'],
      weaknesses: ['Possível resistência a mudanças repentinas.', 'Dificuldade em dizer não ou expor discordâncias.', 'Ritmo mais cauteloso diante de urgências.'],
      investigate: ['Constância em atividades repetitivas e de longo prazo.', 'Paciência com clientes e colegas em situações de tensão.'],
      devOpportunity: 'lidar com mudanças e urgências com mais flexibilidade e expor opiniões com segurança',
      lead: 'Instruções passo a passo e mudanças comunicadas com antecedência; acompanhamento próximo no início e ambiente estável.',
      training: 'Gestão de rotinas e constância: planner diário, rotinas recorrentes e calendário de obrigações.'
    },
    C: {
      strengths: ['Organização, precisão e atenção aos detalhes.', 'Análise das informações antes de decidir.', 'Cumprimento de procedimentos e controle de prazos.'],
      weaknesses: ['Possível excesso de análise e lentidão em decisões.', 'Exigência elevada consigo e com os outros.', 'Desconforto com situações sem procedimentos claros.'],
      investigate: ['Atenção aos detalhes na conferência de documentos fiscais e trabalhistas.', 'Organização e cumprimento de procedimentos.'],
      devOpportunity: 'equilibrar análise e agilidade nas decisões e agir em situações sem procedimentos claros',
      lead: 'Procedimentos documentados, critérios de qualidade e prazos explícitos; espaço para perguntas e mudanças sempre justificadas.',
      training: 'Conferência e organização: checklists de documentos, padrões de arquivo e uso dos sistemas do escritório.'
    }
  };

  var DIFF_TEXT = {
    D: { higher: 'tende a querer agir mais rápido que {ref}; vale combinar limites claros de autonomia.', lower: '{ref} pode esperar mais iniciativa; definir responsabilidades e prazos explicitamente.' },
    I: { higher: 'pode buscar mais interação do que {ref} costuma oferecer; criar momentos curtos de alinhamento.', lower: 'comunicação mais reservada que a de {ref}; incentivar retornos ativos sobre o andamento.' },
    S: { higher: 'prefere mais estabilidade que {ref}; antecipar e explicar as mudanças.', lower: 'ritmo mais dinâmico que o de {ref}; equilibrar urgência com constância nas rotinas.' },
    C: { higher: 'pode exigir mais detalhamento e procedimentos do que {ref} costuma fornecer.', lower: '{ref} pode perceber menor detalhamento; usar checklists e conferência dupla nas entregas.' }
  };

  var PROBE = {
    low: {
      D: 'Conte uma situação em que precisou tomar uma decisão sem poder consultar ninguém. O que fez e qual foi o resultado?',
      I: 'Um cliente liga irritado porque uma guia foi paga com atraso. Como você conduziria essa conversa?',
      S: 'Como você mantém a qualidade em uma tarefa repetitiva ao longo de vários dias seguidos?',
      C: 'Descreva, passo a passo, como você confere um documento importante antes de enviá-lo.'
    },
    high: {
      D: 'Conte uma vez em que discordou da forma de trabalho do seu gestor. Como agiu?',
      I: 'Como organiza o dia quando há muitos atendimentos e prazos ao mesmo tempo?',
      S: 'Fale de uma mudança repentina no trabalho e de como você se adaptou a ela.',
      C: 'Conte uma situação em que precisou entregar algo rápido sem todas as informações. Como decidiu?'
    }
  };

  function sortDims(pct) { return ORDER.slice().sort(function (a, b) { return pct[b] - pct[a] || ORDER.indexOf(a) - ORDER.indexOf(b); }); }
  function uniq(arr) { var s = {}; return arr.filter(function (x) { if (!x || s[x]) return false; s[x] = 1; return true; }); }
  function lc(s) { return s ? s.charAt(0).toLowerCase() + s.slice(1) : s; }
  function stripDot(s) { return String(s || '').replace(/\.$/, ''); }
  function pf(v) { return D.fmtPct(v); }

  /* Percentil: % dos outros candidatos com valor menor (empates contam metade) */
  function percentile(value, others) {
    if (!others.length) return null;
    var below = 0;
    others.forEach(function (o) { if (o < value - 1e-9) below += 1; else if (Math.abs(o - value) < 1e-9) below += .5; });
    return below / others.length * 100;
  }

  function rankOf(value, values, desc) {
    var sorted = values.slice().sort(function (a, b) { return desc ? b - a : a - b; });
    return sorted.findIndex(function (v) { return Math.abs(v - value) < 1e-9; }) + 1;
  }

  /**
   * @param cand  candidato serializado pela API (com pct, counts, answers, profile)
   * @param population lista de { id, name, pct, profile, competencyScore } (todos com teste concluído)
   */
  function analyze(cand, population) {
    population = population || [];
    var pct = cand.pct;
    if (!pct) return null;
    var counts = cand.counts;
    var answers = cand.answers || null;
    var profile = cand.profile || D.profileOf(counts);
    var dims = sortDims(pct);
    var primary = dims[0];
    var secondary = pct[dims[1]] >= MID && pct[dims[1]] < pct[primary] ? dims[1] : (profile.length > 1 ? profile[1] : null);
    var refs = {
      matheus: D.referencePct('matheus'),
      monica: D.referencePct('monica'),
      gestao: D.managementAverage(),
      vaga: D.JOB_REFERENCE.pct
    };
    var others = population.filter(function (p) { return p.id !== cand.id && p.pct; });
    var all = population.filter(function (p) { return p.pct; });
    if (!all.some(function (p) { return p.id === cand.id; })) all = all.concat([{ id: cand.id, name: cand.name, pct: pct, profile: profile, competencyScore: cand.competencyScore }]);
    var poolAvg = others.length ? D.average(others.map(function (o) { return o.pct; })) : null;

    var sims = {
      matheus: D.similarity(pct, refs.matheus),
      monica: D.similarity(pct, refs.monica),
      gestao: D.similarity(pct, refs.gestao),
      vaga: D.similarity(pct, refs.vaga),
      pool: poolAvg ? D.similarity(pct, poolAvg) : null
    };

    /* Comparações com outros candidatos */
    var perc = {};
    ORDER.forEach(function (k) { perc[k] = percentile(pct[k], others.map(function (o) { return o.pct[k]; })); });
    var peers = others.map(function (o) {
      return { id: o.id, name: o.name, profile: o.profile, pct: o.pct, similarity: D.similarity(pct, o.pct) };
    }).sort(function (a, b) { return b.similarity - a.similarity; });

    function rankBy(fn) {
      var vals = all.map(fn);
      return { position: rankOf(fn({ pct: pct, id: cand.id, competencyScore: cand.competencyScore }), vals, true), total: all.length };
    }
    var ranking = {
      vaga: rankBy(function (p) { return D.similarity(p.pct, refs.vaga); }),
      gestao: rankBy(function (p) { return D.similarity(p.pct, refs.gestao); }),
      matheus: rankBy(function (p) { return D.similarity(p.pct, refs.matheus); }),
      monica: rankBy(function (p) { return D.similarity(p.pct, refs.monica); })
    };
    var scored = all.filter(function (p) { return p.competencyScore != null; });
    if (cand.competencyScore != null && scored.length) {
      ranking.competencias = { position: rankOf(cand.competencyScore, scored.map(function (p) { return p.competencyScore; }), true), total: scored.length };
    }

    /* Diferenças por dimensão (pontos percentuais) */
    var diffs = {};
    ['matheus', 'monica', 'gestao', 'vaga'].concat(poolAvg ? ['pool'] : []).forEach(function (r) {
      var ref = r === 'pool' ? poolAvg : refs[r];
      diffs[r] = {};
      ORDER.forEach(function (k) { diffs[r][k] = pct[k] - ref[k]; });
    });

    /* Composição da equipe: (Matheus + Monica + candidato) ÷ 3 */
    var team = D.average([refs.matheus, refs.monica, pct]);
    var teamDelta = {};
    ORDER.forEach(function (k) { teamDelta[k] = team[k] - refs.gestao[k]; });
    var teamBalance = D.similarity(team, { D: 25, I: 25, S: 25, C: 25 });
    var gestaoBalance = D.similarity(refs.gestao, { D: 25, I: 25, S: 25, C: 25 });

    /* Características declaradas */
    var characteristics = D.CHARACTERISTICS.map(function (row, i) {
      var cv = row.q ? (answers ? D.tagOf(row.q, answers[row.q - 1]) : '—') : D.styleLabel(profile);
      var ma = D.REFERENCES.matheus, mo = D.REFERENCES.monica;
      return {
        label: row.label, q: row.q, candidate: cv,
        matheus: ma.characteristics[i], monica: mo.characteristics[i],
        dim: row.q && answers ? D.dimOf(row.q - 1, answers[row.q - 1]) : null,
        matchMatheus: !!(row.q && answers && ma.knownAnswers[row.q] === answers[row.q - 1]),
        matchMonica: !!(row.q && answers && mo.knownAnswers[row.q] === answers[row.q - 1])
      };
    });
    function agreement(refId) {
      if (!answers) return null;
      var known = D.REFERENCES[refId].knownAnswers;
      var qs = Object.keys(known);
      var same = qs.filter(function (q) { return known[q] === answers[q - 1]; }).length;
      return { same: same, total: qs.length, pct: same / qs.length * 100 };
    }
    var agreements = { matheus: agreement('matheus'), monica: agreement('monica') };

    /* Pontos fortes / aspectos a investigar */
    var strongDims = dims.filter(function (k) { return pct[k] >= MID; });
    if (!strongDims.length) strongDims = [primary];
    var lowDims = ORDER.filter(function (k) { return pct[k] <= LOW; });
    var strengths = [];
    strongDims.forEach(function (k, idx) { strengths = strengths.concat(LIB[k].strengths.slice(0, idx === 0 ? 3 : 2)); });
    strengths = uniq(strengths);
    var investigate = [];
    lowDims.forEach(function (k) { investigate = investigate.concat(LIB[k].investigate); });
    LIB[primary].weaknesses.slice(0, 2).forEach(function (w) { investigate.push(w.replace(/^Possível /, 'Verificar possível ').replace(/^Tendência/, 'Verificar tendência').replace(/^Risco/, 'Verificar risco')); });
    investigate = uniq(investigate);

    /* Texto “o que suas respostas indicam” */
    var indicates = 'Suas respostas indicam preferência por ' + D.DIMS[primary].focus +
      (secondary ? ', associada a ' + D.DIMS[secondary].focus : '') + '.';
    if (answers) {
      var t16 = D.tagOf(16, answers[15]), t12 = D.tagOf(12, answers[11]), t15 = D.tagOf(15, answers[14]), t9 = D.tagOf(9, answers[8]);
      indicates += ' Entre as situações apresentadas, você destaca ' + lc(t16) + ' como característica profissional, ' +
        lc(t12) + ' na solução de problemas, ' + lc(t15) + ' diante de prazos curtos e ' + lc(t9) + ' diante de atividades novas.';
    }
    var profileSummary = 'Perfil ' + profile + ': ' + D.DIMS[primary].focus.split(',')[0] +
      (secondary ? ' e ' + D.DIMS[secondary].focus.split(',')[0] : '') +
      (profile.length > 2 ? ', com distribuição equilibrada entre ' + profile.split('').map(function (k) { return D.DIMS[k].name; }).join(', ') : '') + '.';

    /* Devolutiva — pontos fortes e oportunidades (sem comparações internas) */
    var devStrengths = strengths.slice(0, 3);
    if (answers) devStrengths.push('Autodeclaração: ' + lc(stripDot(D.QUESTIONS[10].options[D.LETTERS.indexOf(answers[10])])) + '; característica mais presente: ' + lc(stripDot(D.tagOf(16, answers[15]))) + '.');
    var devOpp = 'Experimentar formas de ' + LIB[primary].devOpportunity +
      (lowDims.length ? ' e desenvolver ' + lowDims.map(function (k) { return D.DIMS[k].focus.split(',')[0]; }).join(' e ') : '') +
      '. Essas propostas são sugestões de reflexão, não dificuldades comprovadas.';

    /* SWOT individual (hipóteses) */
    var swot = buildSwot({ pct: pct, primary: primary, dims: dims, lowDims: lowDims, strongDims: strongDims, strengths: strengths, answers: answers, sims: sims, refs: refs });

    /* Sinergias e conflitos */
    var relations = ['matheus', 'monica'].map(function (rid) {
      var r = refs[rid];
      var name = D.REFERENCES[rid].name;
      var synergies = [], conflicts = [], complements = [];
      ORDER.forEach(function (k) {
        if (pct[k] >= MID && r[k] >= MID) synergies.push('Compartilha com ' + name + ' a preferência por ' + D.DIMS[k].focus + ' (' + pf(pct[k]) + ' × ' + pf(r[k]) + ').');
        if (pct[k] >= MID && r[k] <= LOW) complements.push('Complementa ' + name + ' em ' + D.DIMS[k].name + ' — ' + D.DIMS[k].focus + ' (' + pf(pct[k]) + ' × ' + pf(r[k]) + ').');
        var diff = pct[k] - r[k];
        if (Math.abs(diff) >= 18.75) {
          conflicts.push(D.DIMS[k].name + ' (' + (diff > 0 ? '+' : '') + diff.toFixed(2).replace('.', ',') + ' p.p.): ' + DIFF_TEXT[k][diff > 0 ? 'higher' : 'lower'].replace('{ref}', name));
        }
      });
      if (!synergies.length) synergies.push('Poucas preferências em comum com ' + name + '; a convivência tende a ser complementar.');
      if (!conflicts.length) conflicts.push('Nenhuma diferença acentuada (≥ 18,75 p.p.) em relação a ' + name + '.');
      return { id: rid, name: name, similarity: sims[rid], synergies: synergies, complements: complements, conflicts: conflicts, agreement: agreements[rid] };
    });

    /* Estratégia de liderança e treinamento */
    var leadership = [LIB[primary].lead];
    if (secondary) leadership.push('Como dimensão secundária (' + D.DIMS[secondary].name + '): ' + lc(LIB[secondary].lead));
    leadership.push(sims.monica >= sims.matheus
      ? 'Maior afinidade com o estilo de Monica (' + pf(sims.monica) + '): ela tende a ser a referência natural no dia a dia operacional; Matheus pode atuar no desenvolvimento estratégico.'
      : 'Maior afinidade com o estilo de Matheus (' + pf(sims.matheus) + '): ele tende a ser a referência natural em planejamento e análise; Monica pode apoiar a execução operacional.');
    var training = ['Integração às rotinas contábeis, fiscais e de departamento pessoal da Vogel (calendário de vencimentos).'];
    lowDims.forEach(function (k) { training.push(LIB[k].training); });
    if (pct.I < D.JOB_REFERENCE.pct.I - 10 && lowDims.indexOf('I') === -1) training.push(LIB.I.training);
    if (pct[primary] >= HIGH) training.push('Equilíbrio do estilo predominante (' + D.DIMS[primary].name + '): ' + LIB[primary].devOpportunity + '.');
    training = uniq(training);

    /* Perguntas de entrevista: 5 padrão + aprofundamentos */
    var lowest = dims[3];
    var probes = uniq([PROBE.high[primary], PROBE.low[lowest]].concat(lowDims.filter(function (k) { return k !== lowest; }).map(function (k) { return PROBE.low[k]; }))).slice(0, 3);

    /* Comparação com a referência da vaga */
    var jobRows = ORDER.map(function (k) {
      var diff = pct[k] - D.JOB_REFERENCE.pct[k];
      var reading = Math.abs(diff) < 6.25 ? 'Próximo à referência' : diff > 0 ? 'Acima da referência' : 'Abaixo da referência — investigar por evidências práticas';
      return { dim: k, candidate: pct[k], reference: D.JOB_REFERENCE.pct[k], diff: diff, need: D.JOB_REFERENCE.needs[k], reading: reading };
    });

    /* Síntese automática (rascunho de parecer) */
    var synthesis = cand.name.split(' ')[0] + ' apresenta perfil ' + profile + ' (' + D.styleLabel(profile).toLowerCase() + '), com predominância de ' +
      D.DIMS[primary].name + ' (' + pf(pct[primary]) + '). A aderência descritiva à referência da vaga é de ' + pf(sims.vaga) +
      ', a Matheus ' + pf(sims.matheus) + ' e a Monica ' + pf(sims.monica) + '. ' +
      (pct.I >= MID ? 'A preferência por Influência pode complementar a gestão, que concentra menor frequência nessa dimensão. ' : 'Comunicação e atendimento — necessidades centrais da vaga — devem ser verificados na entrevista e no teste prático. ') +
      'Estas leituras são hipóteses e não substituem entrevista, referências e teste prático.';

    return {
      pct: pct, counts: counts, profile: profile, primary: primary, secondary: secondary, dims: dims, lowDims: lowDims,
      style: D.styleLabel(profile), refs: refs, poolAvg: poolAvg, poolSize: others.length, sims: sims, diffs: diffs,
      percentiles: perc, peers: peers, ranking: ranking, team: team, teamDelta: teamDelta, teamBalance: teamBalance, gestaoBalance: gestaoBalance,
      characteristics: characteristics, agreements: agreements, strengths: strengths, investigate: investigate,
      indicates: indicates, profileSummary: profileSummary, devStrengths: devStrengths, devOpportunity: devOpp,
      swot: swot, relations: relations, leadership: leadership, training: training, probes: probes, jobRows: jobRows, synthesis: synthesis
    };
  }

  function buildSwot(a) {
    var pct = a.pct;
    var S = a.strengths.slice(0, 5);
    if (a.answers) {
      S.push('Característica declarada: ' + lc(stripDot(D.tagOf(16, a.answers[15]))) + '.');
      S.push('Na tomada de decisão: ' + lc(stripDot(D.tagOf(12, a.answers[11]))) + '.');
    }
    var W = LIB[a.primary].weaknesses.slice(0, 3);
    if (a.dims[1] && pct[a.dims[1]] >= MID) W.push(LIB[a.dims[1]].weaknesses[0]);
    a.lowDims.forEach(function (k) { W.push('Menor preferência declarada por ' + D.DIMS[k].focus.split(',')[0] + ' (' + pf(pct[k]) + ') — a investigar.'); });

    var O = [];
    if (pct.I >= MID) O.push('Complementar a gestão (média de 12,5% em Influência) no atendimento e na comunicação com clientes.');
    if (pct.S >= MID) O.push('Trazer constância às rotinas administrativas, liberando a gestão para atividades estratégicas.');
    if (pct.C >= 31.25) O.push('Apoiar controles internos, conferência de documentos e indicadores do escritório.');
    if (pct.D >= MID) O.push('Assumir frentes de trabalho com autonomia e apoiar a expansão de serviços da Vogel.');
    O.push(a.sims.monica >= a.sims.matheus
      ? 'Afinidade com o estilo operacional de Monica, facilitando o alinhamento no dia a dia.'
      : 'Afinidade com o estilo analítico de Matheus, facilitando planejamento e organização conjuntos.');
    O.push('Assumir rotinas administrativas delegadas pela gestão, com treinamento estruturado.');
    O.push('Desenvolvimento profissional em rotinas contábeis, fiscais e de departamento pessoal.');

    var T = [];
    if (pct.D >= HIGH) T.push('Atritos com o ritmo analítico da gestão (média de 40,6% em Conformidade) caso decisões sejam tomadas sem consulta.');
    if (pct.I >= HIGH) T.push('Dispersão em períodos de vencimentos, com alto volume de conferência.');
    if (pct.S >= HIGH) T.push('Dificuldade de adaptação a mudanças frequentes de legislação e prioridades.');
    if (pct.C >= 43.75) T.push('Sobreposição de estilo com a gestão (concentração em Conformidade), reduzindo a diversidade de perfis da equipe.');
    if (pct.I <= LOW) T.push('Atendimento ao cliente — necessidade central da vaga (referência de 30%) — pode exigir desenvolvimento.');
    if (pct.C <= LOW) T.push('Risco de erros de conferência em obrigações com prazo legal.');
    T.push('Sobrecarga em períodos de vencimentos fiscais e trabalhistas.');
    T.push('Rotatividade, caso expectativas de crescimento não sejam alinhadas desde o início.');

    return { strengths: uniq(S).slice(0, 7), weaknesses: uniq(W).slice(0, 7), opportunities: uniq(O).slice(0, 7), threats: uniq(T).slice(0, 7) };
  }

  root.VogelAnalysis = { analyze: analyze, COLORS: PEOPLE_COLORS, LIB: LIB, percentile: percentile, thresholds: { HIGH: HIGH, MID: MID, LOW: LOW } };
})(typeof self !== 'undefined' ? self : this);
