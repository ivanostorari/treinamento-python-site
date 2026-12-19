/* Página inicial: mostra quais aulas e projetos já foram concluídos neste navegador. */
(() => {
  let feitas;
  try { feitas = new Set(JSON.parse(localStorage.getItem("curso-python:concluidas")) || []); } catch { feitas = new Set(); }
  const itens = document.querySelectorAll("[data-aula]");
  let total = 0;
  itens.forEach((el) => {
    if (!el.querySelector("a")) return;
    total++;
    if (!feitas.has(Number(el.dataset.aula))) return;
    el.classList.add("concluida");
    const selo = el.querySelector(".selo");
    if (selo) selo.textContent = "✓ concluída";
  });
  const feitasAqui = [...itens].filter((el) => el.classList.contains("concluida")).length;
  const p = document.getElementById("progresso-curso");
  if (p && feitasAqui) {
    p.hidden = false;
    p.textContent = `Seu progresso: ${feitasAqui} de ${total} aulas e projetos concluídos.`;
  }
})();
