/* 4flux - base de exemplo em memoria (modo demo)
 *
 * Implementa o MESMO contrato de acoes do back-end (docs/04), so que
 * 100% no navegador. Enquanto CONFIG.apps_script_url estiver vazio,
 * api.js roteia para DEMO.chamar(acao, dados). Serve para desenvolver a
 * UI e demonstrar o produto cheio antes de publicar o Apps Script.
 *
 * Aviso: aqui a senha fica em texto puro pois e so demonstracao local.
 * No back-end real a senha vira hash + salt (Auth.gs, docs/08).
 */
window.DEMO = (function () {

  function uid(p) { return p + Math.random().toString(36).slice(2, 8); }
  function hoje() { return new Date().toISOString().slice(0, 10); }
  function agora() { return new Date().toISOString(); }
  function maisDias(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function ok(dados) { return Promise.resolve({ ok: true, dados: dados || {} }); }
  function erro(msg) { return Promise.resolve({ ok: false, erro: msg }); }

  var db = { empresas: [], usuarios: [], quadros: [], colunas: [], tarefas: [], checkins: [], sessoes: [], membros: [] };

  /* Templates Plug&Play - mesma fonte usada no onboarding (docs/06). */
  var TEMPLATES = [
    { nome: 'Gestao de Pessoas', colunas: [
        { nome: 'Documentos Pendentes', cor: '#FBEFD8' },
        { nome: 'Treinamento Inicial', cor: '#DCE7FF' },
        { nome: 'Acompanhamento 30 dias', cor: '#E3E9F4' },
        { nome: 'Efetivado', cor: '#D7F0E4' } ],
      cards_exemplo: [ { coluna: 0, titulo: 'Contrato do novo vendedor', etiquetas: 'exemplo' } ] },
    { nome: 'Rotinas Diarias', colunas: [
        { nome: 'Segunda', cor: '#E3E9F4' }, { nome: 'Terca', cor: '#E3E9F4' },
        { nome: 'Quarta', cor: '#E3E9F4' }, { nome: 'Quinta', cor: '#E3E9F4' },
        { nome: 'Sexta', cor: '#E3E9F4' } ],
      cards_exemplo: [ { coluna: 0, titulo: 'Conferir caixa da semana', etiquetas: 'rotina' } ] },
    { nome: 'Metas do Mes', colunas: [
        { nome: 'A Atingir', cor: '#FBEFD8' }, { nome: 'Em Progresso', cor: '#DCE7FF' },
        { nome: 'Concluida', cor: '#D7F0E4' } ],
      cards_exemplo: [ { coluna: 0, titulo: 'Definir meta de vendas do mes', etiquetas: 'exemplo' } ] }
  ];

  /* Cria quadros/colunas/cards de um template para uma empresa. */
  function onboarding(id_empresa) {
    TEMPLATES.forEach(function (tpl, iq) {
      var idq = uid('qdr_');
      db.quadros.push({ id_quadro: idq, id_empresa: id_empresa, nome: tpl.nome, tipo: 'plug_play', ordem: iq, data_criacao: agora() });
      var idsCol = [];
      tpl.colunas.forEach(function (c, ic) {
        var idc = uid('col_');
        idsCol.push(idc);
        db.colunas.push({ id_coluna: idc, id_quadro: idq, nome: c.nome, ordem: ic, cor: c.cor || '' });
      });
      (tpl.cards_exemplo || []).forEach(function (card, ci) {
        db.tarefas.push({ id_tarefa: uid('trf_'), id_coluna: idsCol[card.coluna], id_quadro: idq,
          titulo: card.titulo, descricao: '', responsavel: '', data_entrega: '',
          etiquetas: card.etiquetas || '', ordem: ci, status: 'aberta', data_criacao: agora() });
      });
    });
  }

  function semear() {
    // Admin do 4flux (sem empresa)
    db.usuarios.push({ id_user: 'usr_admin', nome: 'Admin 4flux', email: 'admin@4flux.app',
      senha: 'admin123', id_empresa: '', nivel_acesso: 'admin_4flux', status: 'ativo', data_criacao: agora() });

    // Empresa demo, ativa
    db.empresas.push({ id_empresa: 'emp_demo', nome: 'Padaria do Joao', plano: 'pro',
      status_assinatura: 'ativo', data_expiracao: maisDias(24), email_gestor: 'gestor@demo.4flux', data_criacao: agora() });
    db.usuarios.push({ id_user: 'usr_gestor', nome: 'Joao Gestor', email: 'gestor@demo.4flux',
      senha: 'demo123', id_empresa: 'emp_demo', nivel_acesso: 'gestor', status: 'ativo', data_criacao: agora() });
    db.usuarios.push({ id_user: 'usr_equipe', nome: 'Maria Equipe', email: 'equipe@demo.4flux',
      senha: 'demo123', id_empresa: 'emp_demo', nivel_acesso: 'equipe', status: 'ativo', data_criacao: agora() });

    onboarding('emp_demo');

    // Equipe enxerga os dois primeiros quadros
    var qs = db.quadros.filter(function (q) { return q.id_empresa === 'emp_demo'; });
    db.membros.push({ id_quadro: qs[0].id_quadro, id_user: 'usr_equipe' });
    db.membros.push({ id_quadro: qs[1].id_quadro, id_user: 'usr_equipe' });

    // Uns cards a mais no quadro de Metas
    var metas = qs[2];
    var colMetas = db.colunas.filter(function (c) { return c.id_quadro === metas.id_quadro; });
    db.tarefas.push({ id_tarefa: uid('trf_'), id_coluna: colMetas[1].id_coluna, id_quadro: metas.id_quadro,
      titulo: 'Fechar parceria com fornecedor', descricao: 'Negociar preco do trigo', responsavel: 'usr_gestor',
      data_entrega: maisDias(3), etiquetas: 'urgente,cliente', ordem: 0, status: 'aberta', data_criacao: agora() });

    // Check-in de hoje da Maria, com bloqueio (para o relatorio nascer com dado)
    db.checkins.push({ id_checkin: uid('chk_'), data: hoje(), id_user: 'usr_equipe', id_empresa: 'emp_demo',
      feito_hoje: 'Organizei a vitrine e atendi 12 clientes.', fara_amanha: 'Repor estoque de paes doces.',
      bloqueios: 'Forno 2 esta com defeito, preciso de manutencao.', data_hora: agora() });
  }

  /* ---- helpers de sessao/isolamento ---- */
  function usuarioPorToken(token) {
    var s = db.sessoes.find(function (x) { return x.token === token; });
    if (!s) return null;
    return db.usuarios.find(function (u) { return u.id_user === s.id_user; }) || null;
  }
  function empresaDe(u) { return db.empresas.find(function (e) { return e.id_empresa === u.id_empresa; }) || null; }
  function liberada(e) {
    if (!e) return false;
    if (e.status_assinatura === 'ativo') return true;
    if (e.status_assinatura === 'trial') return e.data_expiracao >= hoje();
    return false;
  }
  function pubUser(u) { return { id_user: u.id_user, nome: u.nome, email: u.email, id_empresa: u.id_empresa, nivel_acesso: u.nivel_acesso }; }
  function pubEmp(e) { return e ? { id_empresa: e.id_empresa, nome: e.nome, plano: e.plano, status_assinatura: e.status_assinatura, data_expiracao: e.data_expiracao } : null; }
  function novaSessao(u) { var t = uid('tok_'); db.sessoes.push({ token: t, id_user: u.id_user, criado_em: agora(), expira_em: maisDias(30) }); return t; }
  function vePorMembro(u, id_quadro) {
    if (u.nivel_acesso !== 'equipe') return true;
    return db.membros.some(function (m) { return m.id_quadro === id_quadro && m.id_user === u.id_user; });
  }

  /* ---- roteador de acoes ---- */
  function chamar(acao, dados) {
    dados = dados || {};

    if (acao === 'cadastrar') {
      var em = (dados.email || '').toLowerCase();
      if (!dados.nome || !em || !dados.senha || !dados.nome_empresa) return erro('Preencha todos os campos.');
      if (db.usuarios.some(function (u) { return u.email === em; })) return erro('Este email ja esta cadastrado.');
      var ide = uid('emp_');
      db.empresas.push({ id_empresa: ide, nome: dados.nome_empresa, plano: 'pro', status_assinatura: 'trial',
        data_expiracao: maisDias(7), email_gestor: em, data_criacao: agora() });
      var g = { id_user: uid('usr_'), nome: dados.nome, email: em, senha: dados.senha, id_empresa: ide,
        nivel_acesso: 'gestor', status: 'ativo', data_criacao: agora() };
      db.usuarios.push(g);
      onboarding(ide);
      return ok({ token: novaSessao(g), usuario: pubUser(g), empresa: pubEmp(empresaDe(g)) });
    }

    if (acao === 'login') {
      var eml = (dados.email || '').toLowerCase();
      var u = db.usuarios.find(function (x) { return x.email === eml && x.senha === dados.senha; });
      if (!u) return erro('Email ou senha incorretos.');
      if (u.status !== 'ativo') return erro('Usuario inativo. Fale com o gestor.');
      return ok({ token: novaSessao(u), usuario: pubUser(u), empresa: pubEmp(empresaDe(u)) });
    }

    // A partir daqui, exige sessao
    var eu = usuarioPorToken(dados.token);
    if (acao === 'webhook_pagamento') {
      var alvo = db.empresas.find(function (e) { return e.id_empresa === dados.id_empresa || e.email_gestor === dados.email_gestor; });
      if (!alvo) return erro('Empresa nao encontrada.');
      alvo.status_assinatura = 'ativo'; alvo.data_expiracao = maisDias(30);
      return ok({ id_empresa: alvo.id_empresa });
    }
    if (!eu) return erro('SESSAO_INVALIDA');

    if (acao === 'logout') { db.sessoes = db.sessoes.filter(function (s) { return s.token !== dados.token; }); return ok({}); }
    if (acao === 'sessao') return ok({ usuario: pubUser(eu), empresa: pubEmp(empresaDe(eu)) });

    var emp = empresaDe(eu);
    var ehAdmin = eu.nivel_acesso === 'admin_4flux';
    var ehGestor = eu.nivel_acesso === 'gestor';

    /* Admin do 4flux */
    if (acao === 'admin_empresas') {
      if (!ehAdmin) return erro('Sem permissao.');
      var lista = db.empresas.map(function (e) {
        var us = db.usuarios.filter(function (u) { return u.id_empresa === e.id_empresa; });
        var qs = db.quadros.filter(function (q) { return q.id_empresa === e.id_empresa; });
        var cks = db.checkins.filter(function (c) { return c.id_empresa === e.id_empresa; }).map(function (c) { return c.data; }).sort();
        return { id_empresa: e.id_empresa, nome: e.nome, plano: e.plano, status_assinatura: e.status_assinatura,
          data_expiracao: e.data_expiracao, qtd_usuarios: us.length, qtd_quadros: qs.length,
          ultimo_checkin: cks.length ? cks[cks.length - 1] : '' };
      });
      return ok({ empresas: lista });
    }
    if (acao === 'admin_assinatura') {
      if (!ehAdmin) return erro('Sem permissao.');
      var alvo2 = db.empresas.find(function (e) { return e.id_empresa === dados.id_empresa; });
      if (!alvo2) return erro('Empresa nao encontrada.');
      alvo2.status_assinatura = dados.status_assinatura;
      if (dados.data_expiracao) alvo2.data_expiracao = dados.data_expiracao;
      else if (dados.status_assinatura === 'ativo') alvo2.data_expiracao = maisDias(30);
      return ok({});
    }

    // Acoes do app exigem empresa liberada (admin nao tem empresa/app)
    if (!ehAdmin && !liberada(emp)) return erro('ASSINATURA_BLOQUEADA');

    /* Quadros */
    if (acao === 'quadros') {
      var qds = db.quadros.filter(function (q) { return q.id_empresa === eu.id_empresa && vePorMembro(eu, q.id_quadro); })
        .sort(function (a, b) { return a.ordem - b.ordem; })
        .map(function (q) { return { id_quadro: q.id_quadro, nome: q.nome, tipo: q.tipo, ordem: q.ordem,
          qtd_tarefas: db.tarefas.filter(function (t) { return t.id_quadro === q.id_quadro; }).length }; });
      return ok({ quadros: qds });
    }
    if (acao === 'quadro') {
      var q = db.quadros.find(function (x) { return x.id_quadro === dados.id_quadro && x.id_empresa === eu.id_empresa; });
      if (!q) return erro('Quadro nao encontrado.');
      if (!vePorMembro(eu, q.id_quadro)) return erro('Sem acesso a este quadro.');
      var cols = db.colunas.filter(function (c) { return c.id_quadro === q.id_quadro; }).sort(function (a, b) { return a.ordem - b.ordem; });
      var trfs = db.tarefas.filter(function (t) { return t.id_quadro === q.id_quadro; }).sort(function (a, b) { return a.ordem - b.ordem; });
      return ok({ quadro: q, colunas: cols, tarefas: trfs });
    }
    if (acao === 'quadro_criar') {
      if (eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      var idq = uid('qdr_');
      var ordem = db.quadros.filter(function (x) { return x.id_empresa === eu.id_empresa; }).length;
      db.quadros.push({ id_quadro: idq, id_empresa: eu.id_empresa, nome: dados.nome || 'Novo quadro', tipo: dados.tipo || 'customizado', ordem: ordem, data_criacao: agora() });
      ['A Fazer', 'Fazendo', 'Feito'].forEach(function (n, i) { db.colunas.push({ id_coluna: uid('col_'), id_quadro: idq, nome: n, ordem: i, cor: '' }); });
      return ok({ id_quadro: idq });
    }
    if (acao === 'quadro_editar') {
      var qe = db.quadros.find(function (x) { return x.id_quadro === dados.id_quadro && x.id_empresa === eu.id_empresa; });
      if (!qe || eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      qe.nome = dados.nome; return ok({});
    }
    if (acao === 'quadro_excluir') {
      var qx = db.quadros.find(function (x) { return x.id_quadro === dados.id_quadro && x.id_empresa === eu.id_empresa; });
      if (!qx || eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      db.tarefas = db.tarefas.filter(function (t) { return t.id_quadro !== qx.id_quadro; });
      db.colunas = db.colunas.filter(function (c) { return c.id_quadro !== qx.id_quadro; });
      db.membros = db.membros.filter(function (m) { return m.id_quadro !== qx.id_quadro; });
      db.quadros = db.quadros.filter(function (x) { return x.id_quadro !== qx.id_quadro; });
      return ok({});
    }

    /* Colunas - dono do quadro precisa ser da empresa */
    function quadroDaEmpresa(id_quadro) { return db.quadros.find(function (x) { return x.id_quadro === id_quadro && x.id_empresa === eu.id_empresa; }); }
    if (acao === 'coluna_criar') {
      if (!quadroDaEmpresa(dados.id_quadro) || eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      var o = db.colunas.filter(function (c) { return c.id_quadro === dados.id_quadro; }).length;
      var idc = uid('col_');
      db.colunas.push({ id_coluna: idc, id_quadro: dados.id_quadro, nome: dados.nome || 'Nova coluna', ordem: o, cor: dados.cor || '' });
      return ok({ id_coluna: idc });
    }
    if (acao === 'coluna_editar') {
      var col = db.colunas.find(function (c) { return c.id_coluna === dados.id_coluna; });
      if (!col || !quadroDaEmpresa(col.id_quadro) || eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      if (dados.nome != null) col.nome = dados.nome;
      if (dados.ordem != null) col.ordem = dados.ordem;
      if (dados.cor != null) col.cor = dados.cor;
      return ok({});
    }
    if (acao === 'coluna_excluir') {
      var cd = db.colunas.find(function (c) { return c.id_coluna === dados.id_coluna; });
      if (!cd || !quadroDaEmpresa(cd.id_quadro) || eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      var irmas = db.colunas.filter(function (c) { return c.id_quadro === cd.id_quadro && c.id_coluna !== cd.id_coluna; }).sort(function (a, b) { return a.ordem - b.ordem; });
      if (irmas.length) db.tarefas.forEach(function (t) { if (t.id_coluna === cd.id_coluna) t.id_coluna = irmas[0].id_coluna; });
      else db.tarefas = db.tarefas.filter(function (t) { return t.id_coluna !== cd.id_coluna; });
      db.colunas = db.colunas.filter(function (c) { return c.id_coluna !== cd.id_coluna; });
      return ok({});
    }

    /* Tarefas */
    function colunaDaEmpresa(id_coluna) {
      var c = db.colunas.find(function (x) { return x.id_coluna === id_coluna; });
      return c && quadroDaEmpresa(c.id_quadro) ? c : null;
    }
    if (acao === 'tarefa_criar') {
      var c1 = colunaDaEmpresa(dados.id_coluna);
      if (!c1) return erro('Coluna invalida.');
      if (!vePorMembro(eu, c1.id_quadro)) return erro('Sem acesso a este quadro.');
      var o2 = db.tarefas.filter(function (t) { return t.id_coluna === dados.id_coluna; }).length;
      var idt = uid('trf_');
      db.tarefas.push({ id_tarefa: idt, id_coluna: dados.id_coluna, id_quadro: c1.id_quadro,
        titulo: dados.titulo || 'Nova tarefa', descricao: dados.descricao || '', responsavel: dados.responsavel || '',
        data_entrega: dados.data_entrega || '', etiquetas: dados.etiquetas || '', ordem: o2, status: 'aberta', data_criacao: agora() });
      return ok({ id_tarefa: idt });
    }
    if (acao === 'tarefa_editar') {
      var t1 = db.tarefas.find(function (t) { return t.id_tarefa === dados.id_tarefa; });
      if (!t1 || !quadroDaEmpresa(t1.id_quadro)) return erro('Tarefa nao encontrada.');
      ['titulo', 'descricao', 'responsavel', 'data_entrega', 'etiquetas', 'status'].forEach(function (k) { if (dados[k] != null) t1[k] = dados[k]; });
      return ok({});
    }
    if (acao === 'tarefa_mover') {
      var t2 = db.tarefas.find(function (t) { return t.id_tarefa === dados.id_tarefa; });
      if (!t2 || !quadroDaEmpresa(t2.id_quadro)) return erro('Tarefa nao encontrada.');
      var cDest = colunaDaEmpresa(dados.id_coluna);
      if (!cDest || cDest.id_quadro !== t2.id_quadro) return erro('Coluna destino invalida.');
      t2.id_coluna = dados.id_coluna;
      t2.ordem = (dados.ordem != null) ? dados.ordem : t2.ordem;
      return ok({});
    }
    if (acao === 'tarefa_excluir') {
      var t3 = db.tarefas.find(function (t) { return t.id_tarefa === dados.id_tarefa; });
      if (!t3 || !quadroDaEmpresa(t3.id_quadro)) return erro('Tarefa nao encontrada.');
      db.tarefas = db.tarefas.filter(function (t) { return t.id_tarefa !== dados.id_tarefa; });
      return ok({});
    }

    /* Equipe */
    if (acao === 'equipe') {
      if (eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      var us = db.usuarios.filter(function (u) { return u.id_empresa === eu.id_empresa; })
        .map(function (u) {
          return { id_user: u.id_user, nome: u.nome, email: u.email, nivel_acesso: u.nivel_acesso, status: u.status,
            quadros: db.membros.filter(function (m) { return m.id_user === u.id_user; }).map(function (m) { return m.id_quadro; }) };
        });
      return ok({ usuarios: us });
    }
    if (acao === 'convidar') {
      if (eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      var em2 = (dados.email || '').toLowerCase();
      if (!dados.nome || !em2 || !dados.senha) return erro('Preencha nome, email e senha.');
      if (db.usuarios.some(function (u) { return u.email === em2; })) return erro('Este email ja existe.');
      var novo = { id_user: uid('usr_'), nome: dados.nome, email: em2, senha: dados.senha, id_empresa: eu.id_empresa,
        nivel_acesso: dados.nivel_acesso === 'gestor' ? 'gestor' : 'equipe', status: 'ativo', data_criacao: agora() };
      db.usuarios.push(novo);
      (dados.quadros || []).forEach(function (idq) { db.membros.push({ id_quadro: idq, id_user: novo.id_user }); });
      return ok({ id_user: novo.id_user });
    }
    if (acao === 'usuario_editar') {
      if (eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      var uu = db.usuarios.find(function (u) { return u.id_user === dados.id_user && u.id_empresa === eu.id_empresa; });
      if (!uu) return erro('Usuario nao encontrado.');
      if (dados.nome != null) uu.nome = dados.nome;
      if (dados.nivel_acesso != null) uu.nivel_acesso = dados.nivel_acesso;
      if (dados.status != null) uu.status = dados.status;
      if (dados.quadros != null) {
        db.membros = db.membros.filter(function (m) { return m.id_user !== uu.id_user; });
        dados.quadros.forEach(function (idq) { db.membros.push({ id_quadro: idq, id_user: uu.id_user }); });
      }
      return ok({});
    }
    if (acao === 'usuario_excluir') {
      if (eu.nivel_acesso === 'equipe') return erro('Sem permissao.');
      if (dados.id_user === eu.id_user) return erro('Voce nao pode excluir a si mesmo.');
      db.usuarios = db.usuarios.filter(function (u) { return !(u.id_user === dados.id_user && u.id_empresa === eu.id_empresa); });
      db.membros = db.membros.filter(function (m) { return m.id_user !== dados.id_user; });
      return ok({});
    }

    /* Check-ins */
    if (acao === 'checkin_hoje') {
      var meu = db.checkins.find(function (c) { return c.id_user === eu.id_user && c.data === hoje(); });
      return ok({ feito: !!meu, checkin: meu || null });
    }
    if (acao === 'checkin_enviar') {
      var ja = db.checkins.find(function (c) { return c.id_user === eu.id_user && c.data === hoje(); });
      if (ja) { ja.feito_hoje = dados.feito_hoje || ''; ja.fara_amanha = dados.fara_amanha || ''; ja.bloqueios = dados.bloqueios || ''; ja.data_hora = agora(); }
      else db.checkins.push({ id_checkin: uid('chk_'), data: hoje(), id_user: eu.id_user, id_empresa: eu.id_empresa,
        feito_hoje: dados.feito_hoje || '', fara_amanha: dados.fara_amanha || '', bloqueios: dados.bloqueios || '', data_hora: agora() });
      return ok({});
    }
    if (acao === 'checkins') {
      var data = dados.data || hoje();
      var nome = function (id) { var u = db.usuarios.find(function (x) { return x.id_user === id; }); return u ? u.nome : id; };
      if (eu.nivel_acesso === 'equipe') {
        var meus = db.checkins.filter(function (c) { return c.id_user === eu.id_user && c.data === data; })
          .map(function (c) { return { nome: nome(c.id_user), feito_hoje: c.feito_hoje, fara_amanha: c.fara_amanha, bloqueios: c.bloqueios, tem_bloqueio: !!(c.bloqueios || '').trim() }; });
        return ok({ checkins: meus, pendentes: [] });
      }
      var doDia = db.checkins.filter(function (c) { return c.id_empresa === eu.id_empresa && c.data === data; });
      var feitos = doDia.map(function (c) { return { nome: nome(c.id_user), feito_hoje: c.feito_hoje, fara_amanha: c.fara_amanha, bloqueios: c.bloqueios, tem_bloqueio: !!(c.bloqueios || '').trim() }; })
        .sort(function (a, b) { return (b.tem_bloqueio ? 1 : 0) - (a.tem_bloqueio ? 1 : 0); });
      var feitosIds = doDia.map(function (c) { return c.id_user; });
      var pend = db.usuarios.filter(function (u) { return u.id_empresa === eu.id_empresa && u.nivel_acesso !== 'admin_4flux' && feitosIds.indexOf(u.id_user) < 0; }).map(function (u) { return u.nome; });
      return ok({ checkins: feitos, pendentes: pend });
    }

    return erro('Acao desconhecida: ' + acao);
  }

  /* Persistencia do modo demo: sobrevive a recarregar/trocar de pagina
   * (ex.: cadastro.html -> app/). Se o schema mudar, VER invalida o cache. */
  var VER = '1', LSK = '4flux_demo_db';
  function persistir() { try { localStorage.setItem(LSK, JSON.stringify({ v: VER, db: db })); } catch (e) {} }
  function carregar() {
    try {
      var bruto = JSON.parse(localStorage.getItem(LSK));
      if (bruto && bruto.v === VER && bruto.db) { db = bruto.db; return; }
    } catch (e) {}
    semear(); persistir();
  }
  function resetar() { try { localStorage.removeItem(LSK); } catch (e) {} db = { empresas: [], usuarios: [], quadros: [], colunas: [], tarefas: [], checkins: [], sessoes: [], membros: [] }; semear(); persistir(); }

  // Persiste apos cada chamada (as mutacoes sao sincronas antes do Promise resolver).
  var chamarInterno = chamar;
  function chamarPersistindo(acao, dados) { var r = chamarInterno(acao, dados); persistir(); return r; }

  carregar();
  return { chamar: chamarPersistindo, resetar: resetar, TEMPLATES: TEMPLATES, _db: db };
})();
