/* 4flux - SPA (roteador por hash + telas)
 *
 * Rotas: #/login #/painel #/quadro/ID #/checkins #/equipe #/admin
 * Cada tela busca dados via API.chamar (docs/04) e injeta HTML em #painel.
 * Permissao real e do servidor; aqui so escondemos o que o perfil nao usa.
 */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var modais = document.getElementById('modais');
  var estado = { usuario: null, empresa: null };
  var checkinAdiado = false; // reabre o modal na proxima navegacao

  /* ---------------- utilitarios ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }
  var ICONES = {
    painel: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    quadro: '<path d="M12 3v18"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
    checkin: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3"/><path d="m9 14 2 2 4-4"/>',
    equipe: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    admin: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
    sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    mais: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    relogio: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    alerta: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    voltar: '<path d="m15 18-6-6 6-6"/>',
    lixo: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'
  };
  function ic(nome) { return '<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' + (ICONES[nome] || '') + '</svg>'; }
  function iniciais(nome) { return (nome || '?').trim().split(/\s+/).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase(); }
  function papelLabel(n) { return { admin_4flux: 'Admin 4flux', gestor: 'Gestor', equipe: 'Equipe' }[n] || n; }
  function fmtData(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] : iso; }
  function hojeStr() { return new Date().toISOString().slice(0, 10); }
  function diasAte(iso) { if (!iso) return 0; return Math.ceil((new Date(iso + 'T23:59:59') - new Date()) / 86400000); }

  function toast(msg, tipo) {
    var d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:100;padding:11px 18px;border-radius:8px;font-size:14px;font-weight:600;color:#fff;box-shadow:0 8px 30px rgba(11,27,63,.25);background:' + (tipo === 'erro' ? '#C93A2B' : '#16213A');
    document.body.appendChild(d);
    setTimeout(function () { d.style.transition = 'opacity .3s'; d.style.opacity = '0'; setTimeout(function () { d.remove(); }, 300); }, 2400);
  }
  function tratarErro(e) {
    if (e && e.codigo === 'SESSAO_INVALIDA') { Auth.limpar(); irPara('login'); return; }
    if (e && e.codigo === 'ASSINATURA_BLOQUEADA') { telaPaywall(); return; }
    toast((e && e.message) || 'Algo deu errado.', 'erro');
  }

  /* ---------------- modais ---------------- */
  function abrirModal(html) { modais.innerHTML = '<div class="overlay" id="overlay"><div class="modal">' + html + '</div></div>';
    document.getElementById('overlay').addEventListener('mousedown', function (e) { if (e.target.id === 'overlay') fecharModal(); }); }
  function fecharModal() { modais.innerHTML = ''; }
  function topoModal(titulo) { return '<div class="modal-topo"><h2>' + esc(titulo) + '</h2><button class="modal-fechar" onclick="__fechar()">' + ic('x') + '</button></div>'; }
  window.__fechar = fecharModal;

  /* ---------------- navegacao / boot ---------------- */
  function irPara(rota) { if (location.hash === '#/' + rota) rotear(); else location.hash = '#/' + rota; }

  function navPara(nivel, ativa) {
    var itens = [];
    if (nivel === 'admin_4flux') { itens.push(['admin', 'Empresas', 'admin']); }
    else {
      itens.push(['painel', 'Painel', 'painel']);
      itens.push(['checkins', 'Check-ins', 'checkin']);
      if (nivel === 'gestor') itens.push(['equipe', 'Equipe', 'equipe']);
    }
    return itens.map(function (it) {
      return '<a class="nav-item ' + (ativa === it[0] ? 'ativo' : '') + '" href="#/' + it[0] + '">' + ic(it[2]) + it[1] + '</a>';
    }).join('');
  }

  function assinaturaBloqueada() {
    var e = estado.empresa;
    if (!e || estado.usuario.nivel_acesso === 'admin_4flux') return false;
    if (e.status_assinatura === 'ativo') return false;
    if (e.status_assinatura === 'trial') return diasAte(e.data_expiracao) < 0;
    return true; // pendente / cancelado
  }
  function paywallBanner() {
    var e = estado.empresa;
    if (!e || e.status_assinatura !== 'trial') return '';
    var d = diasAte(e.data_expiracao);
    if (d < 0) return '';
    return '<div class="paywall-banner">' + ic('alerta') + '<span>Periodo de teste: ' + d + ' dia' + (d === 1 ? '' : 's') + ' restante' + (d === 1 ? '' : 's') + '.</span>' +
      '<a class="btn btn-primario btn-sm" href="' + API.CONFIG.link_assinatura + '" target="_blank" rel="noopener">Assinar agora</a></div>';
  }

  function shell(rotaAtiva, titulo, acoesTopo, conteudo) {
    var u = estado.usuario;
    app.innerHTML =
      '<div class="app"><aside class="lateral">' +
        '<a class="marca" href="#/painel"><span class="marca-simbolo">4</span><span class="marca-nome"><b>4</b>flux</span></a>' +
        navPara(u.nivel_acesso, rotaAtiva) +
        '<div class="espaco"></div>' +
        '<div class="rodape-usuario"><span class="avatar">' + iniciais(u.nome) + '</span><div><div class="nome">' + esc(u.nome) + '</div><div class="papel">' + papelLabel(u.nivel_acesso) + '</div></div></div>' +
        '<button class="nav-item" id="btn_sair">' + ic('sair') + 'Sair</button>' +
      '</aside><div class="conteudo">' +
        '<div class="barra-topo"><h1>' + esc(titulo) + '</h1><div class="acoes">' + (acoesTopo || '') + '</div></div>' +
        '<div class="painel" id="painel">' + paywallBanner() + conteudo + '</div>' +
      '</div></div>';
    document.getElementById('btn_sair').onclick = function () { Auth.logout(); estado = { usuario: null, empresa: null }; irPara('login'); };
  }

  function rotear() {
    var hash = location.hash.replace(/^#\/?/, '');
    var partes = hash.split('/');
    var rota = partes[0] || 'painel';

    if (rota === 'login') { if (Auth.token() && estado.usuario) return irPara('painel'); return telaLogin(); }
    if (!Auth.token()) return telaLogin();
    if (!estado.usuario) {
      return Auth.revalidar().then(function (d) { estado.usuario = d.usuario; estado.empresa = d.empresa; rotear(); }).catch(function () { Auth.limpar(); telaLogin(); });
    }

    // Admin so tem a tela de empresas.
    if (estado.usuario.nivel_acesso === 'admin_4flux') return telaAdmin();
    if (assinaturaBloqueada()) return telaPaywall();

    if (rota === 'quadro') return telaQuadro(partes[1]);
    if (rota === 'checkins') return telaCheckins();
    if (rota === 'equipe') return telaEquipe();
    if (rota === 'admin') return irPara('painel');
    return telaPainel();
  }

  /* ---------------- login ---------------- */
  function telaLogin() {
    var dica = API.modoDemo() ? '<p class="ajuda" style="margin-top:14px">Modo demo. Entre com <b>gestor@demo.4flux</b> / <b>demo123</b>, <b>equipe@demo.4flux</b> / <b>demo123</b> ou <b>admin@4flux.app</b> / <b>admin123</b>.</p>' : '';
    app.innerHTML =
      '<div class="auth-tela"><div class="auth-cartao">' +
        '<a class="marca" href="../index.html"><span class="marca-simbolo">4</span><span class="marca-nome"><b>4</b>flux</span></a>' +
        '<h1>Entrar</h1><p class="sub">Acesse o painel da sua equipe.</p>' +
        '<div id="erro" class="erro-caixa oculto"></div>' +
        '<form id="form_login">' +
          '<div class="campo"><label>Email</label><input id="l_email" type="email" required placeholder="voce@empresa.com"></div>' +
          '<div class="campo"><label>Senha</label><input id="l_senha" type="password" required></div>' +
          '<button class="btn btn-primario btn-bloco" type="submit" id="l_btn">Entrar</button>' +
        '</form>' +
        '<p class="auth-rodape">Nao tem conta? <a href="../cadastro.html">Criar conta</a></p>' + dica +
      '</div></div>';
    var f = document.getElementById('form_login'), erro = document.getElementById('erro'), btn = document.getElementById('l_btn');
    f.onsubmit = function (ev) {
      ev.preventDefault(); erro.classList.add('oculto'); btn.disabled = true; btn.textContent = 'Entrando...';
      Auth.login(document.getElementById('l_email').value.trim().toLowerCase(), document.getElementById('l_senha').value)
        .then(function (d) { estado.usuario = d.usuario; estado.empresa = d.empresa; checkinAdiado = false; irPara('painel'); })
        .catch(function (e) { erro.textContent = e.message; erro.classList.remove('oculto'); btn.disabled = false; btn.textContent = 'Entrar'; });
    };
  }

  function telaPaywall() {
    app.innerHTML =
      '<div class="auth-tela"><div class="auth-cartao centro">' +
        '<a class="marca" href="#/painel" style="justify-content:center"><span class="marca-simbolo">4</span><span class="marca-nome"><b>4</b>flux</span></a>' +
        '<h1 style="margin-top:14px">Assinatura necessaria</h1>' +
        '<p class="sub">Seu periodo de teste terminou. Assine para reabrir o painel da <b>' + esc(estado.empresa ? estado.empresa.nome : '') + '</b>. Seus dados continuam salvos.</p>' +
        '<a class="btn btn-primario btn-bloco" href="' + API.CONFIG.link_assinatura + '" target="_blank" rel="noopener">Assinar agora</a>' +
        '<p class="auth-rodape"><a href="#" id="pw_sair">Sair</a></p>' +
      '</div></div>';
    document.getElementById('pw_sair').onclick = function (e) { e.preventDefault(); Auth.logout(); estado = { usuario: null, empresa: null }; irPara('login'); };
  }

  /* ---------------- painel ---------------- */
  function telaPainel() {
    var u = estado.usuario;
    var acoes = u.nivel_acesso === 'gestor' ? '<button class="btn btn-primario btn-sm" id="btn_novo_quadro">' + ic('mais') + 'Novo quadro</button>' : '';
    shell('painel', 'Painel', acoes, '<div class="carregando">Carregando...</div>');
    if (u.nivel_acesso === 'gestor') document.getElementById('btn_novo_quadro').onclick = novoQuadro;

    var painel = document.getElementById('painel');
    Promise.all([API.chamar('quadros', {}), API.chamar('checkins', {})]).then(function (r) {
      var quadros = r[0].quadros, cks = r[1];
      var bloqueios = (cks.checkins || []).filter(function (c) { return c.tem_bloqueio; });

      var html = '';
      // Metricas rapidas (gestor)
      if (u.nivel_acesso === 'gestor') {
        var totalTarefas = quadros.reduce(function (s, q) { return s + (q.qtd_tarefas || 0); }, 0);
        html += '<div class="grade grade-3">' +
          metrica('Quadros', quadros.length) +
          metrica('Tarefas ativas', totalTarefas) +
          metrica('Bloqueios hoje', bloqueios.length) + '</div>';
      }
      // Bloqueios em destaque
      if (bloqueios.length) {
        html += '<div class="secao-titulo"><h2>Bloqueios de hoje</h2><a href="#/checkins">ver todos</a></div>';
        html += '<div class="checkin-lista">' + bloqueios.map(cardCheckin).join('') + '</div>';
      }
      // Quadros
      html += '<div class="secao-titulo"><h2>' + (u.nivel_acesso === 'equipe' ? 'Meus quadros' : 'Quadros') + '</h2></div>';
      if (!quadros.length) html += vazio('quadro', 'Nenhum quadro por aqui ainda.');
      else html += '<div class="lista-quadros">' + quadros.map(function (q) {
        return '<a class="quadro-card" href="#/quadro/' + q.id_quadro + '"><h3>' + esc(q.nome) + '</h3>' +
          '<div class="meta">' + (q.qtd_tarefas || 0) + ' tarefa' + (q.qtd_tarefas === 1 ? '' : 's') +
          (q.tipo === 'plug_play' ? ' - <span class="etiqueta etiqueta-cinza">Plug&Play</span>' : '') + '</div></a>';
      }).join('') + '</div>';

      painel.innerHTML = paywallBanner() + html;
      verificarCheckin();
    }).catch(tratarErro);
  }
  function metrica(rot, val) { return '<div class="metrica"><div class="rotulo">' + esc(rot) + '</div><div class="valor">' + val + '</div></div>'; }
  function vazio(icone, txt) { return '<div class="vazio-estado">' + ic(icone) + '<p>' + esc(txt) + '</p></div>'; }

  function novoQuadro() {
    abrirModal(topoModal('Novo quadro') +
      '<div class="modal-corpo"><div class="campo"><label>Nome do quadro</label><input id="nq_nome" placeholder="Ex.: Financeiro" autofocus></div>' +
      '<p class="ajuda">Ja vem com as colunas A Fazer, Fazendo e Feito.</p></div>' +
      '<div class="modal-rodape"><button class="btn btn-secundario" onclick="__fechar()">Cancelar</button><button class="btn btn-primario" id="nq_ok">Criar</button></div>');
    document.getElementById('nq_ok').onclick = function () {
      var nome = document.getElementById('nq_nome').value.trim(); if (!nome) return;
      API.chamar('quadro_criar', { nome: nome }).then(function (d) { fecharModal(); irPara('quadro/' + d.id_quadro); }).catch(tratarErro);
    };
  }

  /* ---------------- quadro (kanban) ---------------- */
  function telaQuadro(id_quadro) {
    shell('painel', 'Quadro', '<a class="btn btn-fantasma btn-sm" href="#/painel">' + ic('voltar') + 'Painel</a>', '<div class="carregando">Carregando quadro...</div>');
    API.chamar('quadro', { id_quadro: id_quadro }).then(function (d) { renderQuadro(d); }).catch(tratarErro);
  }

  function renderQuadro(d) {
    var podeEditar = estado.usuario.nivel_acesso !== 'equipe';
    document.querySelector('.barra-topo h1').textContent = d.quadro.nome;
    var acoes = document.querySelector('.barra-topo .acoes');
    acoes.innerHTML = (podeEditar ? '<button class="btn btn-secundario btn-sm" id="q_col">' + ic('mais') + 'Coluna</button>' +
      '<button class="btn btn-fantasma btn-sm" id="q_excluir">' + ic('lixo') + '</button>' : '') +
      '<a class="btn btn-fantasma btn-sm" href="#/painel">' + ic('voltar') + 'Painel</a>';

    var painel = document.getElementById('painel');
    var colunas = d.colunas, tarefas = d.tarefas;
    var html = '<div class="kanban" id="kanban">';
    colunas.forEach(function (c) {
      var cards = tarefas.filter(function (t) { return t.id_coluna === c.id_coluna; });
      html += '<div class="coluna" data-coluna-id="' + c.id_coluna + '">' +
        '<div class="coluna-topo"><span class="coluna-cor" style="background:' + (c.cor || 'var(--azul-claro)') + '"></span><h3>' + esc(c.nome) + '</h3><span class="conta">' + cards.length + '</span></div>' +
        '<div class="coluna-cards" data-coluna="' + c.id_coluna + '">' + cards.map(cardTarefa).join('') + '</div>' +
        '<div class="coluna-add"><button class="btn btn-sm" data-add="' + c.id_coluna + '">' + ic('mais') + 'Adicionar tarefa</button></div>' +
      '</div>';
    });
    html += '</div>';
    painel.innerHTML = paywallBanner() + html;

    // Handlers
    if (podeEditar) {
      document.getElementById('q_col').onclick = function () { novaColuna(d.quadro.id_quadro); };
      document.getElementById('q_excluir').onclick = function () { excluirQuadro(d.quadro); };
    }
    Array.prototype.forEach.call(painel.querySelectorAll('[data-add]'), function (b) {
      b.onclick = function () { modalTarefa(null, b.getAttribute('data-add'), d.quadro.id_quadro); };
    });
    Array.prototype.forEach.call(painel.querySelectorAll('.card'), function (card) {
      card.onclick = function () {
        if (Kanban.foiArrasteRecente()) return; // ignora o clique-fantasma logo apos soltar
        var t = tarefas.find(function (x) { return x.id_tarefa === card.dataset.id; });
        if (t) modalTarefa(t, t.id_coluna, d.quadro.id_quadro);
      };
    });
    // Drag & drop
    Kanban.ativar(document.getElementById('kanban'), function (id_tarefa, id_coluna, ordem) {
      API.chamar('tarefa_mover', { id_tarefa: id_tarefa, id_coluna: id_coluna, ordem: ordem })
        .then(function () { telaQuadro(d.quadro.id_quadro); }).catch(function (e) { tratarErro(e); telaQuadro(d.quadro.id_quadro); });
    });
    verificarCheckin();
  }

  function cardTarefa(t) {
    var etq = (t.etiquetas || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    var atrasado = t.data_entrega && t.data_entrega < hojeStr();
    return '<div class="card" draggable="true" data-id="' + t.id_tarefa + '">' +
      '<div class="titulo">' + esc(t.titulo) + '</div>' +
      (etq.length ? '<div class="etiquetas">' + etq.map(function (e) { return '<span class="etiqueta">' + esc(e) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="rodape">' +
        (t.data_entrega ? '<span class="prazo' + (atrasado ? ' atrasado' : '') + '">' + ic('relogio') + fmtData(t.data_entrega) + '</span>' : '<span></span>') +
        (t.responsavel ? '<span class="avatar" title="' + esc(t.responsavel) + '">' + iniciais(t.responsavel) + '</span>' : '') +
      '</div></div>';
  }

  function modalTarefa(t, id_coluna, id_quadro) {
    var edit = !!t;
    abrirModal(topoModal(edit ? 'Editar tarefa' : 'Nova tarefa') +
      '<div class="modal-corpo">' +
        '<div class="campo"><label>Titulo</label><input id="t_titulo" value="' + esc(t ? t.titulo : '') + '" placeholder="O que precisa ser feito" autofocus></div>' +
        '<div class="campo"><label>Descricao</label><textarea id="t_desc" placeholder="Detalhes (opcional)">' + esc(t ? t.descricao : '') + '</textarea></div>' +
        '<div class="campo"><label>Responsavel</label><input id="t_resp" value="' + esc(t ? t.responsavel : estado.usuario.nome) + '"></div>' +
        '<div class="campo"><label>Data de entrega</label><input id="t_data" type="date" value="' + esc(t ? (t.data_entrega || '').slice(0, 10) : '') + '"></div>' +
        '<div class="campo"><label>Etiquetas</label><input id="t_etq" value="' + esc(t ? t.etiquetas : '') + '" placeholder="Separe por virgula: urgente, cliente"></div>' +
      '</div>' +
      '<div class="modal-rodape">' + (edit ? '<button class="btn btn-perigo" id="t_del">Excluir</button>' : '') +
        '<button class="btn btn-secundario" onclick="__fechar()">Cancelar</button><button class="btn btn-primario" id="t_ok">' + (edit ? 'Salvar' : 'Criar') + '</button></div>');

    document.getElementById('t_ok').onclick = function () {
      var dados = { titulo: document.getElementById('t_titulo').value.trim(), descricao: document.getElementById('t_desc').value.trim(),
        responsavel: document.getElementById('t_resp').value.trim(), data_entrega: document.getElementById('t_data').value,
        etiquetas: document.getElementById('t_etq').value.trim() };
      if (!dados.titulo) return;
      var p = edit ? API.chamar('tarefa_editar', Object.assign({ id_tarefa: t.id_tarefa }, dados))
                   : API.chamar('tarefa_criar', Object.assign({ id_coluna: id_coluna }, dados));
      p.then(function () { fecharModal(); telaQuadro(id_quadro); }).catch(tratarErro);
    };
    if (edit) document.getElementById('t_del').onclick = function () {
      API.chamar('tarefa_excluir', { id_tarefa: t.id_tarefa }).then(function () { fecharModal(); telaQuadro(id_quadro); }).catch(tratarErro);
    };
  }

  function novaColuna(id_quadro) {
    abrirModal(topoModal('Nova coluna') +
      '<div class="modal-corpo"><div class="campo"><label>Nome da coluna</label><input id="c_nome" placeholder="Ex.: Em revisao" autofocus></div></div>' +
      '<div class="modal-rodape"><button class="btn btn-secundario" onclick="__fechar()">Cancelar</button><button class="btn btn-primario" id="c_ok">Criar</button></div>');
    document.getElementById('c_ok').onclick = function () {
      var nome = document.getElementById('c_nome').value.trim(); if (!nome) return;
      API.chamar('coluna_criar', { id_quadro: id_quadro, nome: nome }).then(function () { fecharModal(); telaQuadro(id_quadro); }).catch(tratarErro);
    };
  }

  function excluirQuadro(q) {
    confirmar('Excluir o quadro "' + q.nome + '"?', 'Todas as colunas e tarefas dele serao removidas.', function () {
      API.chamar('quadro_excluir', { id_quadro: q.id_quadro }).then(function () { fecharModal(); irPara('painel'); }).catch(tratarErro);
    });
  }

  function confirmar(titulo, texto, aoConfirmar) {
    abrirModal(topoModal(titulo) + '<div class="modal-corpo"><p style="margin:0;color:var(--cinza)">' + esc(texto) + '</p></div>' +
      '<div class="modal-rodape"><button class="btn btn-secundario" onclick="__fechar()">Cancelar</button><button class="btn btn-perigo" id="cf_ok">Confirmar</button></div>');
    document.getElementById('cf_ok').onclick = aoConfirmar;
  }

  /* ---------------- check-ins ---------------- */
  function cardCheckin(c) {
    return '<div class="checkin-card' + (c.tem_bloqueio ? ' tem-bloqueio' : '') + '">' +
      '<div class="cabeca"><span class="avatar">' + iniciais(c.nome) + '</span><span class="nome">' + esc(c.nome) + '</span>' +
      (c.tem_bloqueio ? '<span class="etiqueta etiqueta-erro" style="margin-left:auto">bloqueio</span>' : '') + '</div>' +
      '<div class="bloco"><div class="rot">Concluiu</div><div class="txt">' + esc(c.feito_hoje || '-') + '</div></div>' +
      '<div class="bloco"><div class="rot">Fara amanha</div><div class="txt">' + esc(c.fara_amanha || '-') + '</div></div>' +
      (c.tem_bloqueio ? '<div class="bloco bloqueio"><div class="rot">Bloqueio</div><div class="txt">' + esc(c.bloqueios) + '</div></div>' : '') +
    '</div>';
  }

  function telaCheckins() {
    var acoes = '<button class="btn btn-primario btn-sm" id="btn_meu_checkin">' + ic('checkin') + 'Meu check-in</button>';
    shell('checkins', 'Check-ins', acoes, '<div class="carregando">Carregando...</div>');
    document.getElementById('btn_meu_checkin').onclick = function () { modalCheckin(true); };

    var painel = document.getElementById('painel');
    API.chamar('checkins', {}).then(function (d) {
      var html = '';
      var ehGestor = estado.usuario.nivel_acesso === 'gestor';
      if (!d.checkins.length) html += vazio('checkin', ehGestor ? 'Ninguem fez check-in hoje ainda.' : 'Voce ainda nao fez o check-in de hoje.');
      else html += '<div class="checkin-lista">' + d.checkins.map(cardCheckin).join('') + '</div>';
      if (ehGestor && d.pendentes && d.pendentes.length) {
        html += '<div class="secao-titulo"><h2>Pendentes hoje</h2></div>';
        html += '<div class="checkin-lista">' + d.pendentes.map(function (n) {
          return '<div class="checkin-card checkin-pendente"><div class="cabeca"><span class="avatar">' + iniciais(n) + '</span><span class="nome">' + esc(n) + '</span><span class="etiqueta etiqueta-cinza" style="margin-left:auto">pendente</span></div></div>';
        }).join('') + '</div>';
      }
      painel.innerHTML = paywallBanner() + html;
    }).catch(tratarErro);
  }

  function modalCheckin(manual) {
    // Carrega o de hoje (se ja existe, preenche para editar).
    API.chamar('checkin_hoje', {}).then(function (r) {
      var c = r.checkin || {};
      abrirModal(topoModal('Check-in de hoje') +
        '<div class="modal-corpo">' +
          '<div class="checkin-intro">Tres perguntas rapidas para o time saber onde voce esta.</div>' +
          '<div class="campo"><label>1. O que voce concluiu hoje?</label><textarea id="ck_feito" autofocus>' + esc(c.feito_hoje || '') + '</textarea></div>' +
          '<div class="campo"><label>2. O que fara amanha?</label><textarea id="ck_amanha">' + esc(c.fara_amanha || '') + '</textarea></div>' +
          '<div class="campo"><label>3. Algum bloqueio?</label><textarea id="ck_bloq" placeholder="Deixe vazio se nao houver">' + esc(c.bloqueios || '') + '</textarea>' +
            '<span class="ajuda">Se preencher, seu gestor ve destacado para ajudar.</span></div>' +
        '</div>' +
        '<div class="modal-rodape">' + (manual ? '' : '<button class="btn btn-fantasma" id="ck_depois">Mais tarde</button>') +
          '<button class="btn btn-primario" id="ck_ok">Enviar check-in</button></div>');

      document.getElementById('ck_ok').onclick = function () {
        API.chamar('checkin_enviar', {
          feito_hoje: document.getElementById('ck_feito').value.trim(),
          fara_amanha: document.getElementById('ck_amanha').value.trim(),
          bloqueios: document.getElementById('ck_bloq').value.trim()
        }).then(function () { fecharModal(); toast('Check-in enviado.'); if (location.hash.indexOf('checkins') >= 0) telaCheckins(); }).catch(tratarErro);
      };
      var dep = document.getElementById('ck_depois');
      if (dep) dep.onclick = function () { checkinAdiado = true; fecharModal(); };
    }).catch(tratarErro);
  }

  // Abre o modal automaticamente para equipe/gestor apos o horario, se ainda nao fez.
  function verificarCheckin() {
    if (checkinAdiado || modais.innerHTML) return;
    var n = estado.usuario.nivel_acesso;
    if (n === 'admin_4flux') return;
    if (new Date().getHours() < API.CONFIG.checkin_hora) return;
    API.chamar('checkin_hoje', {}).then(function (r) { if (!r.feito && !modais.innerHTML && !checkinAdiado) modalCheckin(false); }).catch(function () {});
  }

  /* ---------------- equipe ---------------- */
  function telaEquipe() {
    if (estado.usuario.nivel_acesso !== 'gestor') return irPara('painel');
    shell('equipe', 'Equipe', '<button class="btn btn-primario btn-sm" id="btn_convidar">' + ic('mais') + 'Convidar</button>', '<div class="carregando">Carregando...</div>');
    var painel = document.getElementById('painel');

    Promise.all([API.chamar('equipe', {}), API.chamar('quadros', {})]).then(function (r) {
      var usuarios = r[0].usuarios, quadros = r[1].quadros;
      document.getElementById('btn_convidar').onclick = function () { modalUsuario(null, quadros); };
      var linhas = usuarios.map(function (u) {
        return '<tr><td><b>' + esc(u.nome) + '</b></td><td>' + esc(u.email) + '</td>' +
          '<td>' + papelLabel(u.nivel_acesso) + '</td>' +
          '<td>' + (u.status === 'ativo' ? '<span class="etiqueta etiqueta-ok">ativo</span>' : '<span class="etiqueta etiqueta-cinza">inativo</span>') + '</td>' +
          '<td>' + (u.quadros ? u.quadros.length : 0) + '</td>' +
          '<td style="text-align:right">' + (u.id_user === estado.usuario.id_user ? '<span class="etiqueta etiqueta-cinza">voce</span>' : '<button class="btn btn-fantasma btn-sm" data-edit="' + u.id_user + '">Editar</button>') + '</td></tr>';
      }).join('');
      painel.innerHTML = paywallBanner() +
        '<table class="tabela"><thead><tr><th>Nome</th><th>Email</th><th>Nivel</th><th>Status</th><th>Quadros</th><th></th></tr></thead><tbody>' + linhas + '</tbody></table>';
      Array.prototype.forEach.call(painel.querySelectorAll('[data-edit]'), function (b) {
        b.onclick = function () { modalUsuario(usuarios.find(function (u) { return u.id_user === b.getAttribute('data-edit'); }), quadros); };
      });
    }).catch(tratarErro);
  }

  function modalUsuario(u, quadros) {
    var edit = !!u;
    var checkboxes = quadros.map(function (q) {
      var marcado = edit && u.quadros && u.quadros.indexOf(q.id_quadro) >= 0;
      return '<label style="display:flex;gap:8px;align-items:center;font-weight:400;font-size:13px"><input type="checkbox" style="width:auto" value="' + q.id_quadro + '" ' + (marcado ? 'checked' : '') + '> ' + esc(q.nome) + '</label>';
    }).join('');
    abrirModal(topoModal(edit ? 'Editar membro' : 'Convidar membro') +
      '<div class="modal-corpo">' +
        '<div class="campo"><label>Nome</label><input id="u_nome" value="' + esc(edit ? u.nome : '') + '"></div>' +
        (edit ? '' : '<div class="campo"><label>Email</label><input id="u_email" type="email"></div>' +
                     '<div class="campo"><label>Senha provisoria</label><input id="u_senha" minlength="6" placeholder="A pessoa pode trocar depois"></div>') +
        '<div class="campo"><label>Nivel de acesso</label><select id="u_nivel">' +
          '<option value="equipe"' + (edit && u.nivel_acesso === 'equipe' ? ' selected' : '') + '>Equipe</option>' +
          '<option value="gestor"' + (edit && u.nivel_acesso === 'gestor' ? ' selected' : '') + '>Gestor</option>' +
        '</select></div>' +
        (edit ? '<div class="campo"><label>Status</label><select id="u_status"><option value="ativo"' + (u.status === 'ativo' ? ' selected' : '') + '>Ativo</option><option value="inativo"' + (u.status === 'inativo' ? ' selected' : '') + '>Inativo</option></select></div>' : '') +
        '<div class="campo"><label>Quadros que enxerga</label><div style="display:grid;gap:8px;margin-top:2px">' + (checkboxes || '<span class="ajuda">Nenhum quadro ainda.</span>') + '</div></div>' +
      '</div>' +
      '<div class="modal-rodape">' + (edit ? '<button class="btn btn-perigo" id="u_del">Remover</button>' : '') +
        '<button class="btn btn-secundario" onclick="__fechar()">Cancelar</button><button class="btn btn-primario" id="u_ok">' + (edit ? 'Salvar' : 'Convidar') + '</button></div>');

    function quadrosMarcados() { return Array.prototype.slice.call(modais.querySelectorAll('input[type=checkbox]:checked')).map(function (c) { return c.value; }); }
    document.getElementById('u_ok').onclick = function () {
      var nome = document.getElementById('u_nome').value.trim();
      var nivel = document.getElementById('u_nivel').value;
      var quadrosSel = quadrosMarcados();
      if (edit) {
        API.chamar('usuario_editar', { id_user: u.id_user, nome: nome, nivel_acesso: nivel, status: document.getElementById('u_status').value, quadros: quadrosSel })
          .then(function () { fecharModal(); telaEquipe(); }).catch(tratarErro);
      } else {
        var email = document.getElementById('u_email').value.trim().toLowerCase();
        var senha = document.getElementById('u_senha').value;
        if (!nome || !email || !senha) return toast('Preencha nome, email e senha.', 'erro');
        API.chamar('convidar', { nome: nome, email: email, senha: senha, nivel_acesso: nivel, quadros: quadrosSel })
          .then(function () { fecharModal(); toast('Convite criado.'); telaEquipe(); }).catch(tratarErro);
      }
    };
    if (edit) document.getElementById('u_del').onclick = function () {
      confirmar('Remover ' + u.nome + '?', 'O acesso dessa pessoa sera excluido.', function () {
        API.chamar('usuario_excluir', { id_user: u.id_user }).then(function () { fecharModal(); telaEquipe(); }).catch(tratarErro);
      });
    };
  }

  /* ---------------- admin 4flux ---------------- */
  function telaAdmin() {
    shell('admin', 'Empresas', '', '<div class="carregando">Carregando...</div>');
    var painel = document.getElementById('painel');
    API.chamar('admin_empresas', {}).then(function (d) {
      var emps = d.empresas;
      var ativas = emps.filter(function (e) { return e.status_assinatura === 'ativo'; }).length;
      var trials = emps.filter(function (e) { return e.status_assinatura === 'trial'; }).length;
      var html = '<div class="grade grade-3">' + metrica('Empresas', emps.length) + metrica('Ativas', ativas) + metrica('Em teste', trials) + '</div>';
      html += '<div class="secao-titulo"><h2>Todas as contas</h2></div>';
      html += '<table class="tabela"><thead><tr><th>Empresa</th><th>Status</th><th>Expira</th><th>Usuarios</th><th>Quadros</th><th>Ultimo check-in</th><th></th></tr></thead><tbody>' +
        emps.map(function (e) {
          var badge = { ativo: 'etiqueta-ok', trial: 'etiqueta', pendente: 'etiqueta-aviso', cancelado: 'etiqueta-erro' }[e.status_assinatura] || 'etiqueta-cinza';
          var acao = e.status_assinatura === 'ativo'
            ? '<button class="btn btn-perigo btn-sm" data-cancelar="' + e.id_empresa + '">Cancelar</button>'
            : '<button class="btn btn-primario btn-sm" data-ativar="' + e.id_empresa + '">Ativar</button>';
          return '<tr><td><b>' + esc(e.nome) + '</b></td>' +
            '<td><span class="etiqueta ' + badge + '">' + esc(e.status_assinatura) + '</span></td>' +
            '<td>' + (fmtData(e.data_expiracao) || '-') + '</td><td>' + e.qtd_usuarios + '</td><td>' + e.qtd_quadros + '</td>' +
            '<td>' + (fmtData(e.ultimo_checkin) || '-') + '</td><td style="text-align:right">' + acao + '</td></tr>';
        }).join('') + '</tbody></table>';
      painel.innerHTML = html;
      Array.prototype.forEach.call(painel.querySelectorAll('[data-ativar]'), function (b) {
        b.onclick = function () { API.chamar('admin_assinatura', { id_empresa: b.getAttribute('data-ativar'), status_assinatura: 'ativo' }).then(function () { toast('Empresa ativada.'); telaAdmin(); }).catch(tratarErro); };
      });
      Array.prototype.forEach.call(painel.querySelectorAll('[data-cancelar]'), function (b) {
        b.onclick = function () { confirmar('Cancelar assinatura?', 'O acesso da empresa sera bloqueado ate reativar.', function () { API.chamar('admin_assinatura', { id_empresa: b.getAttribute('data-cancelar'), status_assinatura: 'cancelado' }).then(function () { fecharModal(); toast('Assinatura cancelada.'); telaAdmin(); }).catch(tratarErro); }); };
      });
    }).catch(tratarErro);
  }

  /* ---------------- start ---------------- */
  window.addEventListener('hashchange', function () { checkinAdiado = false; rotear(); });

  if (Auth.token()) {
    Auth.revalidar().then(function (d) { estado.usuario = d.usuario; estado.empresa = d.empresa; rotear(); })
      .catch(function () { Auth.limpar(); telaLogin(); });
  } else {
    rotear();
  }
})();
