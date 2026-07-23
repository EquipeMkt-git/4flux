/* 4flux - sessao no cliente
 *
 * Guarda token + usuario + empresa no localStorage e expoe login/cadastro/
 * logout. O token e opaco (docs/08): quem manda de verdade e o servidor,
 * que revalida o token a cada acao.
 */
window.Auth = (function () {

  var K_TOKEN = '4flux_token', K_USER = '4flux_usuario', K_EMP = '4flux_empresa';

  function ler(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

  function salvar(d) {
    localStorage.setItem(K_TOKEN, JSON.stringify(d.token));
    localStorage.setItem(K_USER, JSON.stringify(d.usuario));
    localStorage.setItem(K_EMP, JSON.stringify(d.empresa || null));
    return d;
  }

  function limpar() { [K_TOKEN, K_USER, K_EMP].forEach(function (k) { localStorage.removeItem(k); }); }

  return {
    token: function () { return ler(K_TOKEN); },
    usuario: function () { return ler(K_USER); },
    empresa: function () { return ler(K_EMP); },

    // Mantem a empresa em cache atualizada (ex.: apos ativacao no admin).
    setEmpresa: function (emp) { localStorage.setItem(K_EMP, JSON.stringify(emp || null)); },

    cadastrar: function (payload) { return API.chamar('cadastrar', payload).then(salvar); },

    login: function (email, senha) { return API.chamar('login', { email: email, senha: senha }).then(salvar); },

    logout: function () {
      var t = this.token();
      limpar();
      // Avisa o servidor (best-effort); nao bloqueia a saida.
      if (t) { try { API.chamar('logout', { token: t }); } catch (e) {} }
    },

    limpar: limpar,

    // Revalida a sessao no servidor ao abrir o app. Resolve com { usuario, empresa }.
    revalidar: function () {
      if (!this.token()) return Promise.reject(new Error('SEM_SESSAO'));
      return API.chamar('sessao', {}).then(function (d) {
        localStorage.setItem(K_USER, JSON.stringify(d.usuario));
        localStorage.setItem(K_EMP, JSON.stringify(d.empresa || null));
        return d;
      });
    }
  };
})();
