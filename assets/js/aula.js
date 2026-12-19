/* Lógica da página de aula: abas, vídeos, slides, prática com testes e quiz. */
(() => {
  const dados = JSON.parse(document.getElementById("dados").textContent);
  const chave = (k) => `curso-python:aula${dados.numero}:${k}`;
  const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(chave(k))) ?? padrao; } catch { return padrao; } };
  const gravar = (k, v) => localStorage.setItem(chave(k), JSON.stringify(v));
  const $ = (s, el = document) => el.querySelector(s);
  const criar = (tag, attrs = {}, texto) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (texto !== undefined) el.textContent = texto;
    return el;
  };
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  /* ---------- Abas ---------- */
  const botoesAba = document.querySelectorAll(".abas button");
  function abrirAba(id) {
    botoesAba.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aba === id)));
    document.querySelectorAll(".painel").forEach((p) => (p.hidden = p.id !== id));
    history.replaceState(null, "", id === "aula" ? location.pathname + location.search : "#" + id);
  }
  botoesAba.forEach((b) => b.addEventListener("click", () => abrirAba(b.dataset.aba)));
  abrirAba(location.hash.slice(1) && document.getElementById(location.hash.slice(1)) ? location.hash.slice(1) : "aula");

  /* ---------- Player com lista de vídeos ---------- */
  function montarPlayer(raiz, videos, nomeVistos) {
    const video = $("video", raiz);
    const titulo = $(".titulo-video", raiz);
    const lista = $(".lista-videos", raiz);
    const visor = $(".visor-slides", raiz);
    const vistos = new Set(ler(nomeVistos, []));
    let atual = 0;
    let slideAtual = 0;

    const botoes = videos.map((v, i) => {
      const li = criar("li");
      const b = criar("button", { type: "button" });
      b.append(criar("span", { class: "num" }, String(i + 1)), criar("span", {}, v.titulo), criar("span", { class: "dur" }, fmt(v.duracao)));
      b.addEventListener("click", () => tocar(i, true));
      li.append(b);
      lista.append(li);
      return b;
    });

    function marcar() {
      botoes.forEach((b, i) => {
        b.setAttribute("aria-current", String(i === atual));
        b.parentElement.classList.toggle("visto", vistos.has(videos[i].id));
      });
    }
    function mostrarSlide() {
      if (!visor) return;
      const v = videos[atual];
      $("img", visor).src = v.slides[slideAtual];
      $("img", visor).alt = `Slide ${slideAtual + 1} de ${v.slides.length}: ${v.titulo}`;
      $(".pos", visor).textContent = `${slideAtual + 1} / ${v.slides.length}`;
    }
    function tocar(i, auto) {
      atual = i;
      const v = videos[i];
      video.src = v.mp4;
      video.poster = v.poster;
      $("track", video)?.remove();
      const tr = criar("track", { kind: "captions", srclang: "pt-BR", label: "Português", src: v.vtt, default: "" });
      video.append(tr);
      titulo.textContent = `${i + 1}. ${v.titulo}`;
      slideAtual = 0;
      mostrarSlide();
      marcar();
      if (auto) video.play().catch(() => {});
    }
    video.addEventListener("ended", () => {
      vistos.add(videos[atual].id);
      gravar(nomeVistos, [...vistos]);
      marcar();
      document.dispatchEvent(new Event("video-visto"));
      if (atual + 1 < videos.length) tocar(atual + 1, true);
    });
    if (visor) {
      $(".ant", visor).addEventListener("click", () => { slideAtual = Math.max(0, slideAtual - 1); mostrarSlide(); });
      $(".prox", visor).addEventListener("click", () => {
        slideAtual = Math.min(videos[atual].slides.length - 1, slideAtual + 1); mostrarSlide();
      });
    }
    tocar(0, false);
  }
  montarPlayer($("#aula"), dados.videos, "videos-vistos");
  montarPlayer($("#exercicios-video"), dados.videos_exercicios, "exercicios-vistos");

  /* ---------- Menu lateral de aulas ---------- */
  const menu = $("#menu-aulas");
  const btnMenu = $("#abrir-menu");
  function atualizarMenu() {
    if (!menu) return;
    let feitas;
    try { feitas = new Set(JSON.parse(localStorage.getItem("curso-python:concluidas")) || []); } catch { feitas = new Set(); }
    const itens = menu.querySelectorAll("li[data-aula]");
    let n = 0;
    itens.forEach((li) => { const ok = feitas.has(Number(li.dataset.aula)); li.classList.toggle("concluida", ok); if (ok) n++; });
    $("#menu-progresso").textContent = `${n} de ${itens.length} concluídas`;
  }
  if (btnMenu && menu) {
    btnMenu.addEventListener("click", () => {
      const aberto = menu.classList.toggle("aberto");
      btnMenu.setAttribute("aria-expanded", String(aberto));
    });
  }
  const itemAtual = menu?.querySelector('[aria-current="page"]');
  if (itemAtual) menu.scrollTop = Math.max(0, itemAtual.offsetTop - menu.clientHeight / 2);
  atualizarMenu();

  /* ---------- Aula concluída ---------- */
  const CHAVE_CONCLUIDAS = "curso-python:concluidas";
  const lerConcluidas = () => { try { return new Set(JSON.parse(localStorage.getItem(CHAVE_CONCLUIDAS)) || []); } catch { return new Set(); } };
  const btnConcluir = $("#btn-concluir");
  const estadoConcluida = $("#estado-concluida");
  function mostrarConcluida(msg) {
    if (!btnConcluir) return;
    const feita = lerConcluidas().has(dados.numero);
    btnConcluir.setAttribute("aria-pressed", String(feita));
    btnConcluir.textContent = feita ? "✓ Aula concluída (clique para desmarcar)" : "✓ Marcar aula como concluída";
    btnConcluir.classList.toggle("secundario", feita);
    btnConcluir.classList.toggle("verde", !feita);
    estadoConcluida.textContent = msg || (feita ? "Concluída. Siga para a próxima aula quando quiser."
      : "Quando você assistir todos os vídeos, ela é marcada sozinha.");
  }
  function definirConcluida(feita, msg) {
    const lista = lerConcluidas();
    if (feita) lista.add(dados.numero); else lista.delete(dados.numero);
    localStorage.setItem(CHAVE_CONCLUIDAS, JSON.stringify([...lista]));
    mostrarConcluida(msg);
    atualizarMenu();
  }
  function viuTudo() {
    const vistos = new Set([...ler("videos-vistos", []), ...ler("exercicios-vistos", [])]);
    return [...dados.videos, ...dados.videos_exercicios].every((v) => vistos.has(v.id));
  }
  if (btnConcluir) {
    btnConcluir.addEventListener("click", () => {
      const marcar = !lerConcluidas().has(dados.numero);
      gravar("desmarcada", !marcar); // quem desmarcou à mão não é remarcado ao abrir a página
      definirConcluida(marcar);
    });
    document.addEventListener("video-visto", () => {
      if (viuTudo() && !lerConcluidas().has(dados.numero))
        definirConcluida(true, "Você assistiu todos os vídeos, então marquei esta aula como concluída.");
    });
    if (viuTudo() && !lerConcluidas().has(dados.numero) && !ler("desmarcada", false)) definirConcluida(true);
    else mostrarConcluida();
  }

  /* ---------- Prática com Pyodide ---------- */
  const baseWorker = $("#pratica").dataset.worker;
  const workerUrl = baseWorker + (location.search ? (baseWorker.includes("?") ? "&" : "?") + location.search.slice(1) : "");
  let worker, pedidos = {}, proximoId = 1, carregado = false;
  const estado = $("#estado");

  function novoWorker() {
    worker?.terminate();
    carregado = false;
    worker = new Worker(workerUrl, { type: "module" });
    estado.textContent = "Carregando o Python no navegador (só na primeira vez demora um pouco)…";
    worker.onmessage = (ev) => {
      const m = ev.data;
      if (m.pronto) { carregado = true; estado.textContent = "Python pronto."; return; }
      if (m.carregando) return;
      const p = pedidos[m.id];
      if (!p) return;
      if (m.pacotes) {
        clearTimeout(p.timer);
        p.timer = setTimeout(p.estourar, 180000);
        estado.textContent = "Baixando " + m.pacotes.join(", ") + " (só na primeira vez)…";
        return;
      }
      if (m.pacotesProntos) {
        clearTimeout(p.timer);
        p.timer = setTimeout(p.estourar, 15000);
        estado.textContent = "Python pronto.";
        return;
      }
      delete pedidos[m.id];
      clearTimeout(p.timer);
      m.ok ? p.resolve(m.resultado) : p.reject(new Error(m.mensagem));
    };
  }
  novoWorker();

  function pedir(msg) {
    return new Promise((resolve, reject) => {
      const id = proximoId++;
      const limite = carregado ? 8000 : 90000;
      const estourar = () => {
        delete pedidos[id];
        novoWorker();
        reject(new Error("O código demorou demais e foi interrompido. Será que existe um laço que nunca termina?"));
      };
      const timer = setTimeout(estourar, limite);
      pedidos[id] = { resolve, reject, timer, estourar };
      worker.postMessage({ id, ...msg });
    });
  }

  const feitos = new Set(ler("exercicios-feitos", []));
  const listaEx = $(".lista-ex");
  const editor = $("#editor");
  const entradas = $("#entradas");
  const saida = $("#saida");
  const listaTestes = $("#testes");
  const areaDicas = $("#dicas");
  const btnDica = $("#btn-dica");
  const btnSolucao = $("#btn-solucao");
  let exAtual = 0, dicasMostradas = 0;

  const botoesEx = dados.exercicios.map((ex, i) => {
    const li = criar("li");
    const b = criar("button", { type: "button" }, `${i + 1}. ${ex.titulo}`);
    b.addEventListener("click", () => abrirEx(i));
    li.append(b);
    listaEx.append(li);
    return b;
  });
  function marcarEx() {
    botoesEx.forEach((b, i) => {
      b.setAttribute("aria-current", String(i === exAtual));
      b.classList.toggle("feito", feitos.has(dados.exercicios[i].id));
    });
    $("#progresso-ex").textContent = `${feitos.size} de ${dados.exercicios.length} exercícios concluídos`;
  }
  function abrirEx(i) {
    exAtual = i;
    const ex = dados.exercicios[i];
    $("#titulo-ex").textContent = `${i + 1}. ${ex.titulo}`;
    $("#enunciado").innerHTML = ex.enunciado; // conteúdo do próprio curso
    editor.value = ler("codigo:" + ex.id, null) ?? ex.codigo_inicial;
    entradas.value = "";
    saida.textContent = "";
    listaTestes.innerHTML = "";
    areaDicas.innerHTML = "";
    dicasMostradas = 0;
    btnDica.disabled = false;
    btnDica.textContent = `Dica (${ex.dicas.length} disponíveis)`;
    btnSolucao.hidden = true;
    marcarEx();
  }

  editor.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b } = editor;
      editor.setRangeText("    ", a, b, "end");
    }
  });
  editor.addEventListener("input", () => gravar("codigo:" + dados.exercicios[exAtual].id, editor.value));

  const areaFiguras = criar("div", { class: "figuras" });
  saida.after(areaFiguras);
  function mostrarSaida(texto, erro, imagens = []) {
    areaFiguras.innerHTML = "";
    imagens.forEach((b64, i) => areaFiguras.append(criar("img", { src: "data:image/png;base64," + b64, alt: "Gráfico " + (i + 1) + " gerado pelo seu código" })));
    saida.textContent = texto || (erro ? "" : imagens.length ? "(gráfico abaixo)" : "(o programa não mostrou nada na tela)");
    if (erro) {
      const span = criar("span", { class: "erro" }, (texto ? "\n" : "") + erro);
      saida.append(span);
    }
  }

  $("#btn-executar").addEventListener("click", async () => {
    saida.textContent = "Executando…";
    try {
      const r = await pedir({ tipo: "executar", codigo: editor.value, entradas: entradas.value ? entradas.value.split("\n") : [] });
      mostrarSaida(r.saida, r.erro, r.imagens || []);
    } catch (e) { mostrarSaida("", e.message); }
  });

  $("#btn-testar").addEventListener("click", async () => {
    const ex = dados.exercicios[exAtual];
    listaTestes.innerHTML = "";
    saida.textContent = "Testando…";
    try {
      const resultados = await pedir({ tipo: "testar", codigo: editor.value, testes: ex.testes });
      const r0 = await pedir({ tipo: "executar", codigo: editor.value, entradas: (ex.testes[0].entradas || []) });
      mostrarSaida(r0.saida, r0.erro, r0.imagens || []);
      let todos = true;
      for (const r of resultados) {
        todos &&= r.ok;
        const li = criar("li", { class: r.ok ? "ok" : "falha" }, (r.ok ? "✓ " : "✗ ") + r.descricao + (!r.ok && r.falha ? ` — ${r.falha}` : ""));
        listaTestes.append(li);
      }
      if (todos) {
        feitos.add(ex.id);
        gravar("exercicios-feitos", [...feitos]);
        marcarEx();
        const ok = criar("li", { class: "parabens" },
          exAtual + 1 < dados.exercicios.length ? "Muito bem! Todos os testes passaram. Vá para o próximo exercício." :
          "Excelente! Você concluiu todos os exercícios desta aula.");
        listaTestes.append(ok);
      }
    } catch (e) { mostrarSaida("", e.message); }
  });

  btnDica.addEventListener("click", () => {
    const ex = dados.exercicios[exAtual];
    if (dicasMostradas >= ex.dicas.length) return;
    const d = criar("div", { class: "dica" }, `Dica ${dicasMostradas + 1}: ${ex.dicas[dicasMostradas]}`);
    areaDicas.append(d);
    dicasMostradas++;
    btnDica.textContent = dicasMostradas < ex.dicas.length ? `Mais uma dica (${ex.dicas.length - dicasMostradas} restantes)` : "Sem mais dicas";
    btnDica.disabled = dicasMostradas >= ex.dicas.length;
    if (dicasMostradas >= 2) btnSolucao.hidden = false;
  });
  btnSolucao.addEventListener("click", () => {
    if (confirmarSolucao.hidden === false) return;
    confirmarSolucao.hidden = false;
  });
  const confirmarSolucao = $("#confirmar-solucao");
  $("#sim-solucao").addEventListener("click", () => {
    editor.value = dados.exercicios[exAtual].solucao;
    gravar("codigo:" + dados.exercicios[exAtual].id, editor.value);
    confirmarSolucao.hidden = true;
  });
  $("#nao-solucao").addEventListener("click", () => (confirmarSolucao.hidden = true));
  $("#btn-reiniciar").addEventListener("click", () => {
    editor.value = dados.exercicios[exAtual].codigo_inicial;
    gravar("codigo:" + dados.exercicios[exAtual].id, editor.value);
    saida.textContent = "";
    listaTestes.innerHTML = "";
  });
  abrirEx(0);

  /* ---------- Quiz ---------- */
  const quiz = $(".quiz");
  dados.resumo.quiz.forEach((q, i) => {
    const bloco = criar("div");
    bloco.append(criar("p", { class: "pergunta" }, `${i + 1}. ${q.pergunta}`));
    q.opcoes.forEach((op, j) => {
      const label = criar("label");
      const input = criar("input", { type: "radio", name: `q${i}`, value: String(j) });
      label.append(input, document.createTextNode(" " + op));
      input.addEventListener("change", () => {
        bloco.querySelectorAll("label").forEach((l) => l.classList.remove("certa", "errada"));
        label.classList.add(j === q.correta ? "certa" : "errada");
      });
      bloco.append(label);
    });
    quiz.append(bloco);
  });
})();
