/* 4flux - arrastar-e-soltar do kanban (HTML5 drag and drop, sem libs)
 *
 * Kanban.ativar(root, aoMover):
 *   root    = elemento container do kanban (com .coluna-cards[data-coluna] e .card[data-id])
 *   aoMover = funcao(id_tarefa, id_coluna_destino, ordem) chamada ao soltar.
 *
 * Estrategia: move o card no DOM na hora (otimista) e chama aoMover. Se o
 * servidor recusar, quem chamou re-renderiza a partir do estado real (docs/04).
 */
window.Kanban = (function () {

  function elementoAposCursor(zona, y) {
    var cards = Array.prototype.slice.call(zona.querySelectorAll('.card:not(.arrastando)'));
    var maisProximo = { offset: -Infinity, elemento: null };
    cards.forEach(function (card) {
      var box = card.getBoundingClientRect();
      var offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > maisProximo.offset) maisProximo = { offset: offset, elemento: card };
    });
    return maisProximo.elemento;
  }

  function ordemDe(card, zona) {
    var cards = Array.prototype.slice.call(zona.querySelectorAll('.card'));
    return cards.indexOf(card);
  }

  function limparRealce(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.coluna.arrastando-sobre'), function (c) { c.classList.remove('arrastando-sobre'); });
  }

  var ultimoArraste = 0; // guarda o instante do ultimo drop, para o app ignorar o clique-fantasma

  function ativar(root, aoMover) {
    var arrastado = null;

    root.addEventListener('dragstart', function (e) {
      var card = e.target.closest && e.target.closest('.card');
      if (!card) return;
      arrastado = card;
      card.classList.add('arrastando');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', card.dataset.id); } catch (x) {}
    });

    root.addEventListener('dragend', function () {
      if (arrastado) arrastado.classList.remove('arrastando');
      arrastado = null;
      ultimoArraste = Date.now();
      limparRealce(root);
    });

    root.addEventListener('dragover', function (e) {
      var zona = e.target.closest && e.target.closest('.coluna-cards');
      if (!zona || !arrastado) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      limparRealce(root);
      var coluna = zona.closest('.coluna');
      if (coluna) coluna.classList.add('arrastando-sobre');
      var depois = elementoAposCursor(zona, e.clientY);
      if (depois == null) zona.appendChild(arrastado);
      else zona.insertBefore(arrastado, depois);
    });

    root.addEventListener('drop', function (e) {
      var zona = e.target.closest && e.target.closest('.coluna-cards');
      if (!zona || !arrastado) return;
      e.preventDefault();
      limparRealce(root);
      var id_tarefa = arrastado.dataset.id;
      var id_coluna = zona.dataset.coluna;
      var ordem = ordemDe(arrastado, zona);
      arrastado.classList.remove('arrastando');
      var card = arrastado;
      arrastado = null;
      if (typeof aoMover === 'function') aoMover(id_tarefa, id_coluna, ordem, card);
    });
  }

  return { ativar: ativar, foiArrasteRecente: function () { return Date.now() - ultimoArraste < 250; } };
})();
