/* Worker do tipo módulo. Roda o código do aluno com Pyodide, fora da página, para não travar o navegador. */
const PERSONALIZADO = (self.location.search.match(/pyodide=([^&]+)/) || [])[1];
// Tenta os endereços oficiais do Pyodide na ordem; o primeiro que carregar é usado.
const ENDERECOS = PERSONALIZADO ? [decodeURIComponent(PERSONALIZADO)] : [
  "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/",
  "https://cdn.jsdelivr.net/npm/pyodide@314.0.8/",
];


const HARNESS = `
import sys, io, json, traceback

DICAS_ERRO = {
    "SyntaxError": "Erro de sintaxe: algo está escrito fora das regras do Python. Confira aspas, parênteses e dois-pontos.",
    "IndentationError": "Erro de indentação: confira os espaços no começo das linhas.",
    "NameError": "Nome não encontrado: confira se escreveu certo. Python diferencia maiúsculas de minúsculas.",
    "TypeError": "Tipo errado: você misturou tipos que não combinam, como texto e número.",
    "ValueError": "Valor inválido: por exemplo, converter um texto que não é número com int().",
    "ZeroDivisionError": "Divisão por zero não é permitida.",
    "IndexError": "Posição inexistente na lista ou no texto.",
    "KeyError": "Chave inexistente no dicionário.",
    "EOFError": "O programa pediu mais entradas (input) do que foram fornecidas.",
}

def _rodar(codigo, entradas):
    buf = io.StringIO()
    fila = list(entradas)
    def _input(prompt=""):
        buf.write(str(prompt))
        if not fila:
            raise EOFError("o programa pediu mais entradas do que foram fornecidas")
        v = fila.pop(0)
        buf.write(v + "\\n")
        return v
    ns = {"__name__": "__main__", "input": _input}
    antigo = sys.stdout
    sys.stdout = buf
    erro = None
    try:
        exec(compile(codigo, "seu_codigo.py", "exec"), ns)
    except BaseException as e:
        nome = type(e).__name__
        if isinstance(e, SyntaxError):
            msg = f"Linha {e.lineno}: {nome}: {e.msg}"
        else:
            tb = traceback.extract_tb(e.__traceback__)
            linha = next((f.lineno for f in reversed(tb) if f.filename == "seu_codigo.py"), None)
            msg = (f"Linha {linha}: " if linha else "") + f"{nome}: {e}"
        dica = next((v for k, v in DICAS_ERRO.items() if k == nome), None)
        erro = msg + (f"\\nDica: {dica}" if dica else "")
    finally:
        sys.stdout = antigo
    return buf.getvalue(), erro, ns

def _figuras():
    """Converte as figuras abertas do matplotlib em PNG (base64) e as fecha."""
    imagens = []
    if "matplotlib.pyplot" in sys.modules:
        import base64
        plt = sys.modules["matplotlib.pyplot"]
        for n in plt.get_fignums():
            b = io.BytesIO()
            plt.figure(n).savefig(b, format="png", dpi=90, bbox_inches="tight")
            imagens.append(base64.b64encode(b.getvalue()).decode())
        plt.close("all")
    return imagens

def executar(codigo, entradas_json):
    saida, erro, _ = _rodar(codigo, json.loads(entradas_json))
    return json.dumps({"saida": saida, "erro": erro, "imagens": _figuras()})

def _lanca(f, *a, **k):
    """Chama f e devolve a mensagem da exceção lançada, ou None."""
    try:
        f(*a, **k)
    except Exception as e:
        return str(e)
    return None

def testar(codigo, testes_json):
    resultados = []
    for t in json.loads(testes_json):
        saida, erro, ns = _rodar(codigo, t.get("entradas", []))
        linhas = saida.rstrip("\\n").split("\\n") if saida.strip() else []
        linhas = [l.rstrip() for l in linhas]
        ctx = {"saida": saida, "linhas": linhas, "erro": erro, "ns": ns, "codigo": codigo, "_lanca": _lanca}
        try:
            ok = bool(eval(t["verificacao"], dict(ctx)))
        except Exception:
            ok = False
        resultados.append({"descricao": t["descricao"], "ok": ok, "falha": t.get("falha"), "erro": erro})
    _figuras()
    return json.dumps(resultados)
`;

const PACOTES = ["numpy", "pandas", "matplotlib", "sklearn", "scipy", "seaborn", "sqlite3", "plotly", "joblib"];
const DO_PYPI = ["seaborn", "plotly"];   // puro Python: vêm do PyPI via micropip
const carregados = new Set();

let pronto = (async () => {
  let ultimoErro;
  for (const url of ENDERECOS) {
    try {
      const { loadPyodide } = await import(url + "pyodide.mjs");
      const py = await loadPyodide({ indexURL: url });
      py.runPython(HARNESS);
      return py;
    } catch (e) { ultimoErro = e; }
  }
  throw ultimoErro;
})();

self.onmessage = async (ev) => {
  const { id, tipo, codigo, entradas, testes } = ev.data;
  try {
    const py = await pronto;
    const faltando = py.pyimport("pyodide.code").find_imports(codigo).toJs()
      .filter((m) => PACOTES.includes(m) && !carregados.has(m));
    if (faltando.length) {
      self.postMessage({ id, pacotes: faltando });
      await py.loadPackagesFromImports(codigo);
      const doPyPI = faltando.filter((m) => DO_PYPI.includes(m));
      if (doPyPI.length) {
        await py.loadPackage("micropip");
        await py.pyimport("micropip").install(doPyPI);
      }
      faltando.forEach((m) => carregados.add(m));
      if (faltando.includes("matplotlib") || faltando.includes("seaborn")) py.runPython("import matplotlib; matplotlib.use('Agg')");
      self.postMessage({ id, pacotesProntos: true });
    }
    let r;
    if (tipo === "executar") {
      r = py.globals.get("executar")(codigo, JSON.stringify(entradas || []));
    } else {
      r = py.globals.get("testar")(codigo, JSON.stringify(testes || []));
    }
    self.postMessage({ id, ok: true, resultado: JSON.parse(r) });
  } catch (e) {
    self.postMessage({ id, ok: false, mensagem: String(e) });
  }
};
self.postMessage({ id: 0, carregando: true });
pronto.then(() => self.postMessage({ id: 0, pronto: true }));
