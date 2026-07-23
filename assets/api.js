/* 4flux - cliente da API
 *
 * Um unico ponto para falar com o back-end. Enquanto CONFIG.apps_script_url
 * estiver vazio, roda em MODO DEMO (contra assets/seed-demo.js) e o app
 * inteiro funciona no navegador. Preencha a URL /exec do Apps Script para
 * ligar o back-end real - o contrato (docs/04) e identico.
 *
 * Padrao de rede identico aos outros projetos 4blue: POST com corpo
 * text/plain (evita preflight CORS no Web App) e GET com query string.
 */
window.API = (function () {

  var CONFIG = {
    // Cole aqui a URL /exec do Apps Script (Implantar > App da Web). Vazio = modo demo.
    apps_script_url: 'https://script.google.com/macros/s/AKfycbx_DJaZpRtCvM42TOKuEoTCUSEYwcyt5TOMI5kEHXL_wsyHsQoCMJq4a-Ja147AbULr/exec',
    // Hora (0-23) a partir da qual o modal de check-in aparece para a equipe.
    checkin_hora: 17,
    // Link externo de assinatura (paywall). Ex.: link do MercadoPago.
    link_assinatura: 'https://mpago.la/SEU-LINK-DE-ASSINATURA'
  };

  // Acoes de leitura vao por GET; o resto por POST.
  var LEITURAS = ['sessao', 'quadros', 'quadro', 'equipe', 'checkin_hoje', 'checkins', 'admin_empresas'];

  function modoDemo() { return !CONFIG.apps_script_url; }

  // Injeta o token da sessao automaticamente quando existir.
  function comToken(dados) {
    dados = dados || {};
    if (dados.token == null && window.Auth && Auth.token()) dados.token = Auth.token();
    return dados;
  }

  function interpretar(env) {
    if (env && env.ok) return env.dados || {};
    var msg = (env && env.erro) || 'Erro desconhecido.';
    var e = new Error(msg); e.codigo = msg; throw e;
  }

  function chamarReal(acao, dados) {
    var url = CONFIG.apps_script_url;
    if (LEITURAS.indexOf(acao) >= 0) {
      var qs = ['acao=' + encodeURIComponent(acao)];
      Object.keys(dados).forEach(function (k) {
        if (dados[k] != null) qs.push(encodeURIComponent(k) + '=' + encodeURIComponent(dados[k]));
      });
      return fetch(url + '?' + qs.join('&')).then(function (r) { return r.json(); });
    }
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // evita preflight CORS
      body: JSON.stringify(Object.assign({ acao: acao }, dados))
    }).then(function (r) { return r.json(); });
  }

  /* Resolve para `dados` em caso de sucesso; lanca Error(erro) em caso de falha.
   * Erros de sessao/assinatura chegam com e.codigo = 'SESSAO_INVALIDA' | 'ASSINATURA_BLOQUEADA'. */
  function chamar(acao, dados) {
    dados = comToken(dados);
    var p = modoDemo() ? window.DEMO.chamar(acao, dados)
                       : chamarReal(acao, dados).catch(function () { throw new Error('Falha de conexao com o servidor.'); });
    return p.then(interpretar);
  }

  return { CONFIG: CONFIG, chamar: chamar, modoDemo: modoDemo };
})();
