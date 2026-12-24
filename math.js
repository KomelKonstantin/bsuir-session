// Переводит формулы из простого LaTeX в MathML. Работает без интернета и библиотек.
const mathSymbols = {
  cdot: "·", times: "×", pm: "±", mp: "∓", le: "≤", ge: "≥", ne: "≠", approx: "≈", sim: "∼", equiv: "≡", to: "→",
  in: "∈", notin: "∉", cup: "∪", cap: "∩", subset: "⊂", Rightarrow: "⇒", Leftrightarrow: "⇔", parallel: "∥", perp: "⊥",
  dots: "…", cdots: "⋯", vdots: "⋮", ddots: "⋱"
};
const mathLetters = {
  infty: "∞", forall: "∀", exists: "∃", partial: "∂", angle: "∠",
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ϵ", varepsilon: "ε", zeta: "ζ", eta: "η", theta: "θ",
  lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", varphi: "φ", phi: "ϕ", chi: "χ",
  psi: "ψ", omega: "ω", Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω"
};
const mathFunctions = new Set(["sin", "cos", "ln", "log", "lim", "max", "min", "det", "arcsin", "arccos"]);
const mathSets = { R: "ℝ", N: "ℕ", Z: "ℤ", Q: "ℚ", C: "ℂ" };

function mathToHtml(source) {
  const safe = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let at = 0;
  const skip = () => { while (/\s/.test(source[at] ?? "")) at++; };
  const starts = text => source.startsWith(text, at);
  const row = items => items.length === 1 ? items[0] : "<mrow>" + items.join("") + "</mrow>";
  const fence = char => char ? '<mo stretchy="true" symmetric="true" lspace="0" rspace="0">' + safe(char) + "</mo>" : "";

  function rawGroup() {
    skip();
    if (source[at] !== "{") throw new Error("Ожидалась скобка");
    const end = source.indexOf("}", at);
    const text = source.slice(at + 1, end);
    at = end + 1;
    return text;
  }

  function argument() {
    skip();
    if (source[at] === "{") {
      at++;
      const items = sequence(() => source[at] === "}");
      at++;
      return "<mrow>" + items.join("") + "</mrow>";
    }
    if (/\d/.test(source[at])) return "<mn>" + source[at++] + "</mn>";
    return atom().html;
  }

  function delimiter() {
    skip();
    if (source[at] === "\\") { at += 2; return source[at - 1]; }
    const char = source[at++];
    return char === "." ? "" : char;
  }

  function environment(name) {
    const rows = [[]];
    const close = "\\end{" + name + "}";
    while (!starts(close)) {
      const cell = sequence(() => source[at] === "&" || starts("\\\\") || starts(close));
      rows.at(-1).push("<mtd>" + cell.join("") + "</mtd>");
      if (source[at] === "&") at++;
      else if (starts("\\\\")) {
        at += 2;
        skip();
        if (!starts(close)) rows.push([]);
      } else if (at >= source.length) throw new Error("Нет конца окружения");
    }
    at += close.length;
    const table = '<mtable class="m-' + name + '">' + rows.map(cells => "<mtr>" + cells.join("") + "</mtr>").join("") + "</mtable>";
    return name === "cases" ? "<mrow>" + fence("{") + table + "</mrow>" : table;
  }

  function named(name) {
    const next = source.slice(at).trimStart()[0];
    return { html: '<mo lspace="0.14em" rspace="' + (next === "(" ? "0" : "0.17em") + '" movablelimits="false">' + safe(name) + "</mo>",
      under: ["lim", "max", "min"].includes(name) };
  }

  function command() {
    at++;
    const name = /^[A-Za-z]+/.exec(source.slice(at))?.[0];
    if (!name) {
      const char = source[at++];
      if (char === "{" || char === "}") return { html: '<mo stretchy="false">' + char + "</mo>" };
      return { html: '<mspace width="' + ({ ",": ".17em", ";": ".28em" }[char] ?? ".25em") + '"></mspace>' };
    }
    at += name.length;
    if (name === "frac") { const top = argument(); return { html: "<mfrac>" + top + argument() + "</mfrac>" }; }
    if (name === "sqrt") {
      skip();
      if (source[at] !== "[") return { html: "<msqrt>" + argument() + "</msqrt>" };
      at++;
      const index = sequence(() => source[at] === "]");
      at++;
      return { html: "<mroot>" + argument() + row(index) + "</mroot>" };
    }
    if (name === "vec") return { html: '<mover accent="true">' + argument() + '<mo stretchy="false" class="m-arrow">→</mo></mover>' };
    if (name === "overline") return { html: '<mrow class="m-over">' + argument() + "</mrow>" };
    if (name === "text") return { html: "<mtext>" + safe(rawGroup()).replace(/ /g, "\u00a0") + "</mtext>" };
    if (name === "mathbb") { const letter = rawGroup(); return { html: "<mi>" + (mathSets[letter] ?? safe(letter)) + "</mi>" }; }
    if (name === "operatorname") return named(rawGroup());
    if (mathFunctions.has(name)) return named(name);
    if (name === "quad") return { html: '<mspace width="1em"></mspace>' };
    if (name === "begin") return { html: environment(rawGroup()) };
    if (name === "left") {
      const open = delimiter();
      const items = sequence(() => starts("\\right"));
      at += 6;
      return { html: "<mrow>" + fence(open) + items.join("") + fence(delimiter()) + "</mrow>" };
    }
    if (name === "int") return { html: "<mo>∫</mo>" };
    if (name === "sum") return { html: '<mo movablelimits="false">∑</mo>', under: true };
    if (mathLetters[name]) return { html: "<mi>" + mathLetters[name] + "</mi>" };
    if (mathSymbols[name]) return { html: "<mo>" + mathSymbols[name] + "</mo>" };
    throw new Error("Неизвестная команда " + name);
  }

  function atom() {
    skip();
    const char = source[at];
    if (char === undefined) throw new Error("Неожиданный конец формулы");
    if (char === "\\") return command();
    if (char === "{") return { html: argument() };
    const number = /^\d+(?:(?:\{,\}|\.)\d+)?/.exec(source.slice(at))?.[0];
    if (number) { at += number.length; return { html: "<mn>" + number.replace("{,}", ",") + "</mn>" }; }
    at++;
    if (/\p{L}/u.test(char)) return { html: "<mi>" + char + "</mi>" };
    if (char === "|" || char === "/") return { html: '<mo stretchy="false" lspace="0.06em" rspace="0.06em">' + char + "</mo>" };
    if ("()[]".includes(char)) return { html: '<mo stretchy="false">' + char + "</mo>" };
    return { html: "<mo>" + safe(char === "-" ? "−" : char) + "</mo>" };
  }

  function sequence(done) {
    const items = [];
    let afterOperand = false;
    for (skip(); !done(); skip()) {
      if (at >= source.length) throw new Error("Формула не закрыта");
      // Минус после знака равенства или скобки относится к числу и пишется без пробела.
      const sign = /^(?:[+-]|\\pm(?![a-z])|\\mp(?![a-z]))/.exec(source.slice(at))?.[0];
      if (sign && !/^\s*[_^']/.test(source.slice(at + sign.length))) {
        at += sign.length;
        const char = { "+": "+", "-": "−", "\\pm": "±", "\\mp": "∓" }[sign];
        items.push('<mo form="' + (afterOperand ? "infix" : 'prefix" lspace="0" rspace="0') + '">' + char + "</mo>");
        afterOperand = false;
        continue;
      }
      const base = "_^'".includes(source[at]) ? { html: "<mrow></mrow>" } : atom();
      let lower = "", upper = "";
      for (skip(); at < source.length && "_^'".includes(source[at]); skip()) {
        const mark = source[at++];
        if (mark === "_") lower = argument();
        else upper += mark === "'" ? "<mo lspace=\"0\" rspace=\"0\">′</mo>" : argument();
      }
      if (upper) upper = "<mrow>" + upper + "</mrow>";
      const [both, low, high] = base.under ? ["munderover", "munder", "mover"] : ["msubsup", "msub", "msup"];
      const tag = lower && upper ? both : lower ? low : upper ? high : "";
      const html = tag ? "<" + tag + ">" + base.html + lower + upper + "</" + tag + ">" : base.html;
      items.push(html);
      if (!html.startsWith("<mspace")) afterOperand = Boolean(tag) || !/^<mo/.test(html) || /^<mover|>[)\]|]<\/mo>$/.test(html);
    }
    return items;
  }

  // Длинная формула делится на части после знаков отношения и перед плюсом или минусом, чтобы переноситься на телефоне.
  const parts = [[]];
  let depth = 0;
  for (const item of sequence(() => at >= source.length)) {
    if (/>[([]<\/mo>$/.test(item)) depth++;
    if (/>[)\]]<\/mo>$/.test(item)) depth--;
    if (depth === 0 && item.startsWith('<mo form="infix"') && parts.at(-1).length > 5) parts.push([]);
    const relation = depth === 0 && /^<mo>(=|≈|≡|≠|⇒|⇔|≤|≥|→|&lt;|&gt;)<\/mo>$/.test(item);
    parts.at(-1).push(relation ? item.replace("<mo>", '<mo form="infix">') : item);
    if (relation && parts.at(-1).length > 1) parts.push([]);
  }
  return parts.filter(items => items.length).map(items =>
    '<math displaystyle="true">' + row(items) + "</math>").join("<wbr>");
}
