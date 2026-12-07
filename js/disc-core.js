/* ===================================================
   VOGEL — Núcleo DISC (Padrão Vogel DISC v1.0)
   Compartilhado entre o site, o painel admin e o servidor.
   Não alterar a ordem das questões ou das alternativas:
   o gabarito depende dela.
   =================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VogelDISC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.0';
  var LETTERS = ['A', 'B', 'C', 'D'];
  var DIM_ORDER = ['D', 'I', 'S', 'C'];

  var DIMS = {
    D: { key: 'D', name: 'Dominância', color: '#D06A6A', adj: 'executor', focus: 'iniciativa, objetividade e foco em resultados' },
    I: { key: 'I', name: 'Influência', color: '#DDB03A', adj: 'comunicativo', focus: 'comunicação, relacionamento e entusiasmo' },
    S: { key: 'S', name: 'Estabilidade', color: '#559E7E', adj: 'colaborativo', focus: 'paciência, cooperação e constância' },
    C: { key: 'C', name: 'Conformidade', color: '#4F86C0', adj: 'analítico', focus: 'organização, precisão e qualidade' }
  };

  /* Questionário original — 16 questões, 4 alternativas cada */
  var QUESTIONS = [
    { topic: 'Nova tarefa', text: 'Ao receber uma nova tarefa, normalmente você:', options: ['Toma a iniciativa e começa a executar.', 'Conversa com outras pessoas para trocar ideias.', 'Procura entender a rotina antes de começar.', 'Analisa as instruções e verifica os detalhes.'], tags: ['Iniciativa imediata', 'Troca de ideias', 'Entender a rotina', 'Análise das instruções'] },
    { topic: 'Várias tarefas', text: 'Quando possui várias tarefas para realizar:', options: ['Organiza as atividades por prioridade e prazo.', 'Executa uma tarefa de cada vez, mantendo a tranquilidade.', 'Busca interagir com a equipe para facilitar o trabalho.', 'Procura resolver tudo com rapidez e objetividade.'], tags: ['Prioridade e prazo', 'Uma tarefa por vez', 'Interação com a equipe', 'Rapidez e objetividade'] },
    { topic: 'Cliente insatisfeito', text: 'Ao atender um cliente insatisfeito:', options: ['Escuta com paciência e procura compreendê-lo.', 'Busca resolver imediatamente o problema.', 'Verifica as informações antes de apresentar uma solução.', 'Utiliza a comunicação para melhorar o relacionamento.'], tags: ['Escuta paciente', 'Resolução imediata', 'Verificação das informações', 'Comunicação e relacionamento'] },
    { topic: 'Mudanças', text: 'Quando ocorre uma mudança inesperada na rotina:', options: ['Enxerga uma oportunidade de aprender algo novo.', 'Analisa os impactos e reorganiza os procedimentos.', 'Adapta-se rapidamente e toma decisões.', 'Procura compreender a mudança antes de se adaptar.'], tags: ['Oportunidade de aprendizado', 'Análise dos impactos', 'Adaptação rápida', 'Compreensão prévia'] },
    { topic: 'O que valoriza', text: 'Em um ambiente de trabalho, você valoriza mais:', options: ['Organização, qualidade e precisão.', 'Autonomia e resultados.', 'Estabilidade e cooperação.', 'Comunicação e relacionamento.'], tags: ['Organização e precisão', 'Autonomia e resultados', 'Estabilidade e cooperação', 'Comunicação e relacionamento'] },
    { topic: 'Identificação de erros', text: 'Quando identifica um erro em um documento:', options: ['Comunica o responsável e procura colaborar.', 'Analisa a origem do erro e confere as demais informações.', 'Conversa com a equipe para encontrar uma solução.', 'Procura corrigir o problema imediatamente.'], tags: ['Colaboração com o responsável', 'Investigação da origem', 'Discussão em equipe', 'Correção imediata'] },
    { topic: 'Trabalho em equipe', text: 'Ao trabalhar em equipe, você costuma:', options: ['Assumir a iniciativa das atividades.', 'Incentivar e motivar os colegas.', 'Colaborar e oferecer apoio.', 'Acompanhar a qualidade das entregas.'], tags: ['Iniciativa', 'Motivação dos colegas', 'Cooperação', 'Controle de qualidade'] },
    { topic: 'Feedback', text: 'Quando recebe uma orientação sobre algo que precisa melhorar:', options: ['Analisa os pontos apresentados e busca corrigir suas falhas.', 'Escuta com tranquilidade e procura melhorar gradualmente.', 'Conversa sobre o assunto e compartilha seu ponto de vista.', 'Concentra-se em alcançar melhores resultados rapidamente.'], tags: ['Análise e correção', 'Melhoria gradual', 'Diálogo', 'Foco em resultados'] },
    { topic: 'Novos desafios', text: 'Diante de uma atividade que nunca realizou:', options: ['Busca orientação e aprende gradualmente.', 'Aceita o desafio e procura executá-la.', 'Pesquisa procedimentos e instruções.', 'Conversa com alguém que tenha experiência.'], tags: ['Aprendizado gradual', 'Aceitação do desafio', 'Pesquisa de procedimentos', 'Apoio de quem tem experiência'] },
    { topic: 'Volume de trabalho', text: 'Em períodos de maior volume de trabalho:', options: ['Mantém a comunicação ativa com a equipe.', 'Organiza os prazos e estabelece controles.', 'Acelera o ritmo para alcançar os resultados.', 'Mantém a calma e a constância nas atividades.'], tags: ['Comunicação ativa', 'Organização e controle', 'Aceleração do ritmo', 'Calma e constância'] },
    { topic: 'Autodescrição', text: 'Qual característica melhor representa você?', options: ['Criterioso e organizado.', 'Determinado e objetivo.', 'Paciente e cooperativo.', 'Comunicativo e entusiasmado.'], tags: ['Criterioso e organizado', 'Determinado e objetivo', 'Paciente e cooperativo', 'Comunicativo e entusiasmado'] },
    { topic: 'Tomada de decisão', text: 'Quando precisa solucionar um problema:', options: ['Procura uma solução que mantenha a harmonia.', 'Examina os fatos antes de decidir.', 'Compartilha ideias e busca diferentes opiniões.', 'Toma a iniciativa e busca uma solução prática.'], tags: ['Busca pela harmonia', 'Análise dos fatos', 'Troca de opiniões', 'Solução prática'] },
    { topic: 'Atividade preferida', text: 'Qual tipo de atividade mais combina com você?', options: ['Resolver problemas e assumir responsabilidades.', 'Atender pessoas e estabelecer relacionamentos.', 'Executar rotinas e auxiliar os colegas.', 'Conferir documentos e organizar informações.'], tags: ['Resolver problemas', 'Atender pessoas', 'Rotinas e apoio aos colegas', 'Conferência e organização'] },
    { topic: 'Comunicação', text: 'Como você prefere receber uma tarefa?', options: ['Com instruções claras e detalhadas.', 'Com orientação e acompanhamento.', 'Por meio de uma conversa aberta.', 'Com autonomia para definir como executá-la.'], tags: ['Orientação objetiva', 'Acompanhamento próximo', 'Troca de ideias', 'Autonomia'] },
    { topic: 'Prazos apertados', text: 'Quando precisa cumprir um prazo curto:', options: ['Mantém a tranquilidade e segue a rotina.', 'Prioriza a execução e a conclusão da tarefa.', 'Planeja as etapas e acompanha o prazo.', 'Busca apoio e comunicação com a equipe.'], tags: ['Tranquilidade e rotina', 'Execução', 'Planejamento', 'Apoio da equipe'] },
    { topic: 'Característica destacada', text: 'Qual característica você considera mais presente em seu comportamento profissional?', options: ['Facilidade de comunicação.', 'Atenção aos detalhes.', 'Iniciativa e determinação.', 'Paciência e comprometimento.'], tags: ['Facilidade de comunicação', 'Atenção aos detalhes', 'Iniciativa e determinação', 'Paciência e comprometimento'] }
  ];

  /* Gabarito permanente de correção (Padrão Vogel DISC v1.0, seção 5) */
  var KEY = [
    ['D', 'I', 'S', 'C'], ['C', 'S', 'I', 'D'], ['S', 'D', 'C', 'I'], ['I', 'C', 'D', 'S'],
    ['C', 'D', 'S', 'I'], ['S', 'C', 'I', 'D'], ['D', 'I', 'S', 'C'], ['C', 'S', 'I', 'D'],
    ['S', 'D', 'C', 'I'], ['I', 'C', 'D', 'S'], ['C', 'D', 'S', 'I'], ['S', 'C', 'I', 'D'],
    ['D', 'I', 'S', 'C'], ['C', 'S', 'I', 'D'], ['S', 'D', 'C', 'I'], ['I', 'C', 'D', 'S']
  ];

  /* Linhas do quadro "Comparação das características profissionais" (q = nº da questão) */
  var CHARACTERISTICS = [
    { label: 'Estilo de trabalho', q: null },
    { label: 'Tomada de decisão', q: 12 },
    { label: 'Comunicação', q: 14 },
    { label: 'Novos desafios', q: 9 },
    { label: 'Trabalho em equipe', q: 7 },
    { label: 'Prazos apertados', q: 15 },
    { label: 'Identificação de erros', q: 6 },
    { label: 'Mudanças', q: 4 },
    { label: 'Volume de trabalho', q: 10 },
    { label: 'Característica destacada', q: 16 }
  ];

  /* Referências permanentes da gestão (seção 1 do Padrão) */
  var REFERENCES = {
    matheus: {
      id: 'matheus', name: 'Matheus', fullName: 'Matheus Vogel', role: 'Gestão — foco estratégico',
      counts: { D: 4, I: 3, S: 1, C: 8 }, profile: 'CD', tagline: 'Analítico e executor',
      summary: 'Organização e análise, com iniciativa para executar.',
      knownAnswers: { 4: 'A', 6: 'C', 7: 'A', 10: 'B', 12: 'B', 14: 'C', 15: 'C', 16: 'B' },
      characteristics: ['Analítico e executor', 'Análise dos fatos', 'Troca de ideias', 'Experimentação', 'Iniciativa', 'Planejamento', 'Discussão em equipe', 'Oportunidade de aprendizado', 'Organização e controle', 'Atenção aos detalhes'],
      management: { foco: 'Estratégico', decisao: 'Análise dos fatos', prazos: 'Planejamento', projetos: 'Experimentação', erros: 'Discussão em equipe', desenvolvimento: 'Delegação', contribuicao: 'Estratégia e crescimento' }
    },
    monica: {
      id: 'monica', name: 'Monica', fullName: 'Monica Vogel', role: 'Gestão — foco operacional',
      counts: { D: 5, I: 1, S: 5, C: 5 }, profile: 'DSC', tagline: 'Operacional e executora',
      summary: 'Execução e constância, com atenção à qualidade.',
      knownAnswers: { 4: 'D', 6: 'D', 7: 'D', 9: 'A', 10: 'D', 12: 'D', 14: 'A', 15: 'B', 16: 'D' },
      characteristics: ['Operacional e executora', 'Solução prática', 'Orientação objetiva', 'Aprendizado gradual', 'Controle de qualidade', 'Execução', 'Correção imediata', 'Compreensão prévia', 'Calma e constância', 'Paciência e comprometimento'],
      management: { foco: 'Operacional', decisao: 'Solução prática', prazos: 'Execução', projetos: 'Compreensão prévia', erros: 'Correção imediata', desenvolvimento: 'Desenvolvimento da equipe', contribuicao: 'Continuidade e qualidade' }
    }
  };

  /* Perfil de referência ilustrativo da vaga (seção 3) */
  var JOB_REFERENCE = {
    pct: { D: 10, I: 30, S: 30, C: 30 },
    needs: {
      D: 'Iniciativa e resolução de problemas',
      I: 'Comunicação e atendimento aos clientes',
      S: 'Paciência, cooperação e continuidade',
      C: 'Organização, precisão e qualidade'
    }
  };

  /* Matriz de competências (seção 4) */
  var COMPETENCIES = [
    { key: 'comunicacao', label: 'Comunicação e atendimento ao público', weight: 20 },
    { key: 'iniciativa', label: 'Iniciativa e proatividade', weight: 15 },
    { key: 'organizacao', label: 'Organização e atenção aos detalhes', weight: 15 },
    { key: 'autonomia', label: 'Autonomia e resolução de problemas', weight: 15 },
    { key: 'aprendizado', label: 'Capacidade de aprendizado', weight: 10 },
    { key: 'agilidade', label: 'Agilidade e produtividade', weight: 10 },
    { key: 'responsabilidade', label: 'Responsabilidade e comprometimento', weight: 5 },
    { key: 'equipe', label: 'Trabalho em equipe', weight: 5 },
    { key: 'adaptabilidade', label: 'Adaptabilidade', weight: 5 }
  ];

  /* Entrevista padrão (seção 8) */
  var INTERVIEW = [
    { key: 'iniciativa', title: 'Iniciativa', q: 'Você terminou suas atividades e seus gestores estão ocupados. Como agiria?' },
    { key: 'atendimento', title: 'Atendimento', q: 'Um cliente solicita uma informação urgente que você não sabe responder. Como conduziria o atendimento?' },
    { key: 'prioridades', title: 'Prioridades', q: 'Um contrato vence hoje, o telefone toca e chega um cliente. Como organizaria as demandas?' },
    { key: 'autonomia', title: 'Autonomia e aprendizado', q: 'Conte uma situação em que precisou executar uma atividade nova sem todas as orientações. Como resolveu?' },
    { key: 'motivacao', title: 'Motivação', q: 'O que espera encontrar na Vogel e como gostaria de evoluir profissionalmente?' }
  ];

  /* ─── Cálculos ─────────────────────────────────── */
  function emptyCounts() { return { D: 0, I: 0, S: 0, C: 0 }; }

  function normalizeAnswers(answers) {
    if (!Array.isArray(answers) || answers.length !== QUESTIONS.length) return null;
    var out = [];
    for (var i = 0; i < answers.length; i++) {
      var a = String(answers[i] || '').trim().toUpperCase();
      if (LETTERS.indexOf(a) === -1) return null;
      out.push(a);
    }
    return out;
  }

  function score(answers) {
    var norm = normalizeAnswers(answers);
    if (!norm) return null;
    var counts = emptyCounts();
    norm.forEach(function (a, i) { counts[KEY[i][LETTERS.indexOf(a)]]++; });
    return { answers: norm, counts: counts, pct: pctFromCounts(counts), profile: profileOf(counts) };
  }

  function pctFromCounts(counts) {
    var total = DIM_ORDER.reduce(function (s, k) { return s + (Number(counts[k]) || 0); }, 0) || 1;
    var pct = {};
    DIM_ORDER.forEach(function (k) { pct[k] = (Number(counts[k]) || 0) / total * 100; });
    return pct;
  }

  /* Dimensão(ões) predominante(s). Empates no topo entram todos (ordem DISC);
     sem empate, a segunda dimensão entra se for única e ≥ 25%. */
  function profileOf(countsOrPct) {
    var pct = pctFromCounts(countsOrPct);
    var sorted = DIM_ORDER.slice().sort(function (a, b) { return pct[b] - pct[a] || DIM_ORDER.indexOf(a) - DIM_ORDER.indexOf(b); });
    var top = pct[sorted[0]];
    var tops = DIM_ORDER.filter(function (k) { return Math.abs(pct[k] - top) < 1e-9; });
    if (tops.length > 1) return tops.join('');
    var second = pct[sorted[1]];
    var seconds = DIM_ORDER.filter(function (k) { return Math.abs(pct[k] - second) < 1e-9; });
    if (seconds.length === 1 && second >= 25 - 1e-9) return sorted[0] + sorted[1];
    return sorted[0];
  }

  function primaryOf(pct) {
    return DIM_ORDER.slice().sort(function (a, b) { return pct[b] - pct[a] || DIM_ORDER.indexOf(a) - DIM_ORDER.indexOf(b); })[0];
  }

  /* Aderência entre duas distribuições: soma das sobreposições (0–100) */
  function similarity(a, b) {
    return DIM_ORDER.reduce(function (s, k) { return s + Math.min(a[k] || 0, b[k] || 0); }, 0);
  }

  function average(list) {
    var out = { D: 0, I: 0, S: 0, C: 0 };
    if (!list.length) return out;
    list.forEach(function (p) { DIM_ORDER.forEach(function (k) { out[k] += p[k] || 0; }); });
    DIM_ORDER.forEach(function (k) { out[k] /= list.length; });
    return out;
  }

  function styleLabel(profile) {
    var p = String(profile || '');
    if (p.length === 1) {
      return { D: 'Executor e objetivo', I: 'Comunicativo e sociável', S: 'Constante e colaborativo', C: 'Analítico e criterioso' }[p] || '—';
    }
    if (p.length === 2) {
      var a = DIMS[p[0]].adj; var b = DIMS[p[1]].adj;
      return a.charAt(0).toUpperCase() + a.slice(1) + ' e ' + b;
    }
    if (p.length === 4) return 'Equilibrado entre as quatro dimensões';
    var adjs = p.split('').map(function (k) { return DIMS[k].adj; });
    return 'Versátil: ' + adjs.slice(0, -1).join(', ') + ' e ' + adjs[adjs.length - 1];
  }

  function dimOf(qIndex, letter) { return KEY[qIndex][LETTERS.indexOf(letter)]; }

  function tagOf(qNumber, letter) {
    var q = QUESTIONS[qNumber - 1];
    var i = LETTERS.indexOf(letter);
    return q && i >= 0 ? q.tags[i] : null;
  }

  function referencePct(id) { return pctFromCounts(REFERENCES[id].counts); }

  function managementAverage() { return average([referencePct('matheus'), referencePct('monica')]); }

  function fmtPct(v, digits) {
    if (v == null || isNaN(v)) return '—';
    var d = digits == null ? 2 : digits;
    return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
  }

  return {
    VERSION: VERSION, LETTERS: LETTERS, DIM_ORDER: DIM_ORDER, DIMS: DIMS,
    QUESTIONS: QUESTIONS, KEY: KEY, CHARACTERISTICS: CHARACTERISTICS,
    REFERENCES: REFERENCES, JOB_REFERENCE: JOB_REFERENCE, COMPETENCIES: COMPETENCIES, INTERVIEW: INTERVIEW,
    normalizeAnswers: normalizeAnswers, score: score, pctFromCounts: pctFromCounts, profileOf: profileOf,
    primaryOf: primaryOf, similarity: similarity, average: average, styleLabel: styleLabel,
    dimOf: dimOf, tagOf: tagOf, referencePct: referencePct, managementAverage: managementAverage, fmtPct: fmtPct
  };
});
