"use strict";

/* Проверка письменных ответов бланка ОАиП.
   accept – допустимые ответы целиком; need – что обязательно должно быть в ответе; bad – признак ошибки;
   exact – важны пробелы и регистр (вывод на экран). */

const loopCheck = ["цикл", /\b(for|while)\s*\(/i];
const inputCheck = ["ввод с клавиатуры", /\b(scanf|getchar|fgets|gets|getc|fgetc|scanf_s|gets_s)\s*\(/i];
const outputCheck = ["вывод результата", /\b(printf|puts|putchar)\s*\(/i];
const countCheck = ["счётчик (n++)", /\+\+|\+=\s*1\b|\b(\w+)\s*=\s*\1\s*\+\s*1\b/i];
const sumCheck = ["накопление суммы (s += …)", /\+=|\b(\w+)\s*=\s*\1\s*\+|\b(\w+)\s*=\s*\w+(\[\w+\])?\s*\+\s*\2\b/i];
const productCheck = ["накопление произведения (r *= …)", /\*=|\b(\w+)\s*=\s*\1\s*\*|\b(\w+)\s*=\s*\w+\s*\*\s*\2\b|return[^;]*\*\s*\w+\s*\(/i];
const symbolCheck = (symbol, code) => ["сравнение с символом «" + symbol + "»", new RegExp("[=!]=\\s*('" + symbol + "'|" + code + "\\b)|'" + symbol + "'\\s*[=!]=")];

/* Множитель внутри цикла: меняется ли он (факториал) или остаётся прежним (степень). */
function factorChanges(code) {
  const match = /(\w+)\s*\*=\s*(\w+)/.exec(code) ?? /\b(\w+)\s*=\s*\1\s*\*\s*\(?\s*(\w+)/.exec(code);
  const other = match ? null : /\b(\w+)\s*=\s*(\w+)\s*\*\s*\1\b/.exec(code);
  const name = match?.[2] ?? other?.[2];
  return name ? new RegExp("(\\+\\+|--)\\s*" + name + "\\b|\\b" + name + "\\s*(\\+\\+|--|[+-]=)|\\b" + name + "\\s*=\\s*" + name + "\\s*[+-]").test(code) : null;
}

const rules = {
  2: { need: [["видна от точки определения до конца файла (во всей программе)", /до\s+конца|вс(я|ей|ю|е|ё|ем|ём|ех)\s+(программ|файл|функц)|весь\s+(файл|код)|люб(ой|ого|ом)\s+(функц|мест|част)/]] },
  4: { exact: true, accept: ["A=     4.5000"], hint: "Важны регистр и число пробелов: после «=» их пять." },
  11: { need: [["один if стоит внутри другого", /внутр|влож[^]*(друг|if)|друг(ого|ом|ой)|if\s*\([^]*if\s*\(/], ["пример кода с двумя if", /if\s*\([^]*if\s*\(/]] },
  12: { need: [["n = 6", /(^|[^\d.[])6(?![\d.])/], ["p = &x[3]", /x\s*\[\s*3\s*\]|x\s*\+\s*3/]] },
  15: { need: [["a = 3", /a\s*=\s*3(?![\d.])|^\s*3[\s,;и]+3\s*$|a\s*=\s*c\s*=\s*3/], ["c = 3", /c\s*=\s*3(?![\d.])|^\s*3[\s,;и]+3\s*$|c\s*=\s*a\s*=\s*3/]] },
  21: { need: [["открыть файл (fopen)", /fopen|откры/], ["записать данные (fprintf, fputs, fwrite)", /fprintf|fputs|fputc|fwrite|putc|запис(ать|ыва|ь\s+дан)|вывести/], ["закрыть файл (fclose)", /fclose|закры/]] },
  22: { need: [["на 2 байта", /2|два|двух/], ["назад", /назад|влево|к\s+началу|[-–−]\s*2/], ["от текущей позиции", /текущ/]], bad: /впер[её]д|вправо|от\s+(начала|конца)/ },
  24: { need: [["3 раза", /^\D*3\D*$|^\s*(три|трижды)(\s|$)/]] },
  25: { need: [["объявление вида int a[10];", /\bint\s+[a-z_]\w*\s*\[\s*([1-9]\d*|[a-z_]\w*)\s*\]|\bint\s+[a-z_]\w*\s*\[\s*\]\s*=\s*\{/]], bad: /\]\s*\[/ },
  26: { need: [["индексы 9 и 19", /^\D*9\D+19\D*$/]] },
  34: { need: [["видна от точки объявления до конца файла, а с extern – и в других файлах", /до\s+конца|вс(я|ей|ю|е|ё|ем|ём|ех)\s+(программ|файл|функц)|весь\s+(файл|код)|друг(их|ом|ие)\s+(файл|функц)|люб(ой|ого|ом)\s+(функц|мест|част)/]] },
  35: { need: [["файл открывается для чтения", /чтен|чита|счит/], ["посимвольно", /символ|по\s+одному/], ["до конца файла", /конц|eof|вс(е|ё|его)\s+(содерж|файл)|весь/], ["вывод на экран", /экран|вывод|печат|консол/]] },
  36: { need: [["это проверка пароля", /парол/], ["что будет при неверном пароле", /неверн|неправ|не\s*(совпа|верн|прав|рав)|invalid|отлича/], ["возвращается 0 или 1", /0|1|нол|нул|един/]] },
  37: { need: [["объявление вида char s[] = \"minsk\";", /\bchar\s+[a-z_]\w*\s*\[\s*\w*\s*\]\s*=\s*\{?\s*["']|\bchar\s*\*\s*[a-z_]\w*\s*=\s*"/]] },
  40: { need: [["for", /\bfor\b/], ["while", /while[^]*while|while[^a-z]+do[^a-z]*$/], ["do … while", /\bdo\b/]], bad: /until|\bif\b|switch|goto/ },
  41: { need: [["обращение по адресу (через указатель)", /адрес|указател/], ["получаем само значение (объект)", /значен|доступ|содерж|объект|обращ|данн/], ["пример, например *p = 7", /\*\s*[a-z_]\w*/]] },
  43: { need: [["выделяется память", /выдел/], ["20 байт", /20|двадцат/], ["адрес записывается в указатель", /указател|адрес/]] },
  48: { need: [["+ (сложение)", /^\s*["']?\+|^\s*(операция\s+|у\s+)?["']?(плюс|сложен)/]] },
  51: { need: [["положительное число", /полож|больше\s+(0|нуля)|>\s*0|^\s*\+?[1-9]\d{0,2}\s*$/]] },
  53: { exact: true, accept: ["[   42]"], hint: "Важно число пробелов: поле шириной 5, перед 42 три пробела." },
  54: { exact: true, accept: ["[3.14  ]"], hint: "Важно число пробелов: поле шириной 6, после 3.14 два пробела." },
  55: { need: [["scanf(\"%d %lf\", &k, &x);", /scanf\s*\(\s*"%d\s*%lf"\s*,\s*&\s*k\s*,\s*&\s*x\s*\)|scanf\s*\(\s*"%d"\s*,\s*&\s*k\s*\)[^]*scanf\s*\(\s*"%lf"\s*,\s*&\s*x\s*\)/]] },
  63: { need: [["strcmp(s1, s2) == 0", /strcmp\s*\(\s*s[12]\s*,\s*s[12]\s*\)\s*==\s*0|!\s*strcmp|strcmp[^]*(вернет|возвращает|равн[ао])\s*(0|нул)/], ["почему нельзя ==: сравниваются адреса", /адрес|указател/]] },
  64: { need: [["w – запись с начала, старое содержимое стирается", /w[^]*(запис|созда|стир|очищ|удал)/], ["a – дозапись в конец", /дозап|добав|в\s+конец|дописы/]] },
  65: { need: [["NULL", /null|нулев|пуст|^\s*0\s*$/]], bad: /не\s+null|ненулев/ },
  67: { need: [["закрывает файл (поток)", /закры/], ["зачем: сбросить буфер, сохранить данные, освободить ресурсы", /буфер|сохран|освобо|потер|запис|сброс|ресурс/]] },
  70: { need: [["глобальная и static равны 0", /(^|[^\d.])0(?![\d.])|нул|нол/], ["у обычной локальной значение не определено", /не\s*опред|мусор|случайн|люб(ое|ая)|произвольн/]], bad: /локальн[а-я]*[\s:=–-]*(равна\s+)?(0|нул|нол)|глобальн[а-я]*[\s:=–-]*(мусор|не\s*опред|случайн)/ },
  71: { need: [["auto", /auto/], ["register", /register/], ["static", /static/], ["extern", /extern/]] },
  74: { need: [["объявление функции (тип, имя, параметры)", /объявл|описан|заголов|сигнатур/], ["зачем: компилятор проверяет вызов до определения функции", /компилят|провер|до\s+(первого\s+|е[её]\s+)?(вызов|определ|использ)|раньше|перед/]] },
  75: { need: [["функция не возвращает значения", /не\s+возвращ|ничего|без\s+возвр|нет\s+возвр/]] },
  81: { exact: true, accept: ["BC"], hint: "Важен регистр букв." },
  85: { need: [["целочисленный тип", /цел|^\s*["']?(int|char|enum)\b(?!\s+\w)|перечисл/]], bad: /^\s*(веществ|double|float|строк)|(,|или|\sи)\s*(веществ|double|float|строк)|люб/ },
  87: { need: [["выделение malloc(n * sizeof(int))", /malloc\s*\(\s*(n\s*\*\s*sizeof|sizeof\s*\(?\s*\*?\s*\w+\s*\)?\s*\*\s*n)|calloc\s*\(\s*n\s*,\s*sizeof/], ["освобождение free(a)", /free\s*\(\s*[a-z_]\w*\s*\)/]] },
  88: { need: [["calloc заполняет память нулями", /нул|нол|инициализ|очищ|(^|\s)0(\s|$|[.,])/], ["calloc принимает число элементов и размер одного", /числ|количеств|кол-во|два|2|размер/]], bad: /^\s*malloc\s+(заполн|обнул|инициал|очищ)|calloc\s+не\s+(заполн|обнул|инициал|очищ)/ },
  89: { need: [["realloc", /realloc/]] },
  90: { need: [["речь о выделенной памяти", /памят/], ["она не освобождена", /не\s*(был[ао]?\s+)?(освоб|очищ|удал)|без\s+free|забы|нет\s+free|не\s+вызва|потер/]] },
  94: { exact: true, accept: ["65 C"], hint: "Важен регистр: 'A' + 2 – это заглавная C." },
  96: { need: [["неявное выполняет компилятор автоматически", /неявн[^]*(компилят|автомат|сам)/], ["явное задаёт программист, например (double)a", /явн[^]*(программист|\(\s*(double|int|float|char|тип)|вручную|указ|скобк)/]] },
  8: { need: [inputCheck, loopCheck, symbolCheck("0", 48), countCheck, outputCheck] },
  52: { need: [inputCheck, loopCheck, symbolCheck("d", 100), countCheck, outputCheck] },
  28: { need: [loopCheck, ["числа от 1 до 10", /<=\s*10\b|<\s*11\b|=\s*10\s*;[^]*--/], sumCheck, outputCheck] },
  108: { need: [["массив из 6 чисел", /\[\s*(6|[A-Za-z_]\w*)\s*\]/], loopCheck, ["сравнение элемента с максимумом", /\]\s*>=?\s*\w+|\w+\s*<=?\s*\w+\s*\[/], outputCheck] },
  109: { need: [inputCheck, ["цикл или strlen", /\b(for|while)\s*\(|strlen\s*\(/], ["счётчик (n++) или strlen", /\+\+|\+=\s*1\b|strlen\s*\(/], ["остановка в конце строки ('\\n', '\\0' или EOF)", /'\\[n0]'|EOF|strlen\s*\(|\b10\b/], outputCheck], ban: [["лишнее сравнение с конкретным символом", /==\s*'[^\\]'/]] },
  110: { need: [inputCheck, ["цикл или рекурсия", /\b(for|while)\s*\(|return[^;]*\*\s*\w+\s*\(/], productCheck, ["умножение на каждое число от 1 до n", { test: code => factorChanges(code) !== false }], outputCheck] },
  111: { need: [inputCheck, loopCheck, ["8 чисел", /\b[78]\b/], ["проверка чётности (x % 2 == 0)", /%\s*2\s*\)?\s*==\s*0|!\s*\(\s*\w+(\[\w+\])?\s*%\s*2|%\s*2\s*\)?\s*!=\s*1|&\s*1/], countCheck, outputCheck] },
  112: { need: [inputCheck, loopCheck, sumCheck, ["вещественный тип (double)", /\b(double|float)\b/], ["деление суммы на количество", /\w\s*\)?\s*\/\s*\(?\s*\w/], outputCheck] },
  113: { need: [inputCheck, loopCheck, ["последняя цифра (n % 10)", /%\s*10\b/], ["отбрасывание цифры (n /= 10)", /\/=?\s*10\b/], sumCheck, outputCheck] },
  114: { need: [inputCheck, loopCheck, ["проверка остатка от деления (n % d)", /[\w)]\s*%\s*\(?\s*[A-Za-z_]/], ["сравнение остатка с нулём", /%[^;{]*(==|!=)\s*0|!\s*\(\s*\w+\s*%/], outputCheck] },
  115: { need: [inputCheck, loopCheck, countCheck, ["проверка конца строки ('\\0')", /'\\[0n]'|(while\s*\(|;)\s*\*?\s*\w+\s*(\[[^\]]*\])?\s*(!=\s*0\s*)?[;)]/], outputCheck], ban: [["лишнее сравнение с конкретным символом", /==\s*'[^\\]'/], ["нельзя использовать strlen", /strlen\s*\(/]] },
  116: { need: [["массив из 5 чисел", /\[\s*(5|[A-Za-z_]\w*)\s*\]/], loopCheck, ["обратный порядок (i--)", /--|-=\s*1\b|\[\s*(4|5\s*-\s*1|n\s*-\s*1)\s*-\s*\w+\s*\]/i], outputCheck] },
  117: { need: [["массив из 7 чисел", /\[\s*(7|[A-Za-z_]\w*)\s*\]/], loopCheck, ["проверка на отрицательность (a[i] < 0)", /<\s*0\b|0\s*>\s*\w/], sumCheck, outputCheck] },
  118: { need: [inputCheck, ["цикл или рекурсия", /\b(for|while)\s*\(|return[^;]*\*\s*\w+\s*\(/], productCheck, ["умножение каждый раз на само число a", { test: code => factorChanges(code) !== true }], outputCheck], ban: [["нельзя использовать pow", /\bpow\s*\(/]] }
};

const yes = /^(да(?![а-я])|можно|верн|правильн|корректн|допустим|yes\s*$)(?![^]*(^|\s)(нет|нельзя|неверн|неправильн|некоррект)(?![а-я]))/;
const no = /^(нет(?![а-я])|нельзя|не\s+(верн|правильн|коррект|допуст|может|получ|компил|будет|является)|неверн|неправильн|некоррект|недопуст|ошибк|no(?![a-z]))/;
const quotes = text => text.replace(/[«»“”„]/g, '"').replace(/[‘’]/g, "'").replace(/[−–—]/g, "-");
/* Одинаковые на вид русские и латинские буквы считаем одинаковыми. */
const latin = text => text.replace(/[асеорхуАСЕОРХВНКМТ]/g, letter => "aceopxyACEOPXBHKMT"["асеорхуАСЕОРХВНКМТ".indexOf(letter)]);
const plain = text => latin(quotes(text).toLowerCase().replaceAll("ё", "е")).replace(/^["']+|["';.]+$/g, "")
  .replace(/\s*([=,+\-*/()[\]:])\s*/g, "$1").replace(/\s+/g, " ").trim();
const list = text => plain(quotes(text).replace(/[,;]\s+|\s+и\s+/g, " "));
const withoutComments = code => code.replace(/\/\*[^]*?\*\//g, " ").replace(/\/\/.*/g, " ");

function structProblems(code, prompt) {
  const problems = [];
  const body = /struct\b[^{;=()]*\{([^}]*)\}/.exec(code)?.[1];
  if (body === undefined) problems.push("определение структуры: struct Имя { … };");
  else {
    const fields = body.split(";").filter(part => /^\s*[A-Za-z_][\w\s*]*\s[\s*]*[A-Za-z_]/.test(part)).reduce((sum, part) => sum + part.split(",").length, 0);
    if (fields < 4) problems.push("не меньше четырёх полей в структуре (сейчас " + fields + ")");
  }
  if (!/\w\s*=\s*\{/.test(code)) problems.push("инициализация переменной: = { … }");
  if (!/\]\s*=\s*\{/.test(code)) problems.push("массив структур с инициализацией: a[3] = { … }");
  if (/пять переменных/.test(prompt)) {
    const names = new Set();
    const type = /typedef\s+struct/.test(code) ? /\}\s*(\w+)\s*;/.exec(code)?.[1] : null;
    const flat = code.replace(/=\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, "");
    for (const match of flat.matchAll(new RegExp("(?:struct\\s+\\w+" + (type ? "|\\b" + type : "") + ")\\s+([^;{}()]+);", "g")))
      for (const name of match[1].split(",")) if (!name.includes("[")) names.add(name.trim());
    const tail = /struct[^{;]*\{[^}]*\}\s*([^;]+);/.exec(flat);
    if (tail && !type) for (const name of tail[1].split(",")) if (!name.includes("[")) names.add(name.trim());
    names.delete("");
    if (names.size < 5) problems.push("пять переменных структурного типа (сейчас " + names.size + ")");
  }
  if (!/(\w+)\s*\[[^\]]+\]\s*\.\s*(\w+)\s*([=!]=|[<>]=?)\s*\1\s*\[[^\]]+\]\s*\.\s*\2/.test(code)
    && !/strcmp\s*\(\s*(\w+)\s*\[[^\]]+\]\s*\.\s*(\w+)\s*,\s*\1\s*\[[^\]]+\]\s*\.\s*\2/.test(code))
    problems.push("сравнение поля двух элементов: a[0].поле > a[1].поле");
  return problems;
}

function bracketProblems(code) {
  const text = code.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, "");
  const count = symbol => text.split(symbol).length - 1;
  return [["{", "}"], ["(", ")"], ["[", "]"]].filter(([open, close]) => count(open) !== count(close)).map(([open, close]) => "парные скобки " + open + " " + close);
}

/* Возвращает { ok, missing, hint }: ok – засчитан ли ответ, missing – чего не хватает. */
function grade(item, answer) {
  const text = quotes(answer).trim();
  const rule = rules[item.id.replace("oab-", "")] ?? {};
  if (!text) return { ok: false, empty: true, missing: [] };
  if (item.kind === "short" && text.includes("#include")) return { ok: false, missing: [], hint: "Здесь нужен короткий ответ, а не программа." };
  if (item.kind !== "short") {
    const code = withoutComments(text);
    const bare = code.replace(/"(?:\\.|[^"\\\n])*"/g, '""');
    const missing = item.kind === "struct" ? structProblems(code, JSON.stringify(item.prompt)) : [
      ...(/\bmain\s*\(/.test(code) ? [] : ["функция main"]),
      ...rule.need.filter(([, test]) => !test.test(bare)).map(([label]) => label),
      ...(rule.ban ?? []).filter(([, test]) => test.test(bare)).map(([label]) => label)
    ];
    missing.push(...bracketProblems(code));
    return { ok: missing.length === 0, missing };
  }
  if (rule.exact) return { ok: rule.accept.some(value => value === latin(text.replace(/^"|"$/g, ""))), missing: [], hint: rule.hint };
  if (rule.need) {
    const lower = text.toLowerCase();
    const same = latin(lower);
    const missing = rule.need.filter(([, test]) => !test.test(lower) && !test.test(same)).map(([label]) => label);
    return { ok: missing.length === 0 && !rule.bad?.test(lower), missing };
  }
  const accept = item.accept.map(plain);
  const first = text.toLowerCase();
  if (accept[0] === plain("да")) return { ok: yes.test(first), missing: [] };
  if (accept[0] === plain("нет")) return { ok: no.test(first), missing: [] };
  if (accept.includes(plain(text)) || accept.includes(list(text))) return { ok: true, missing: [] };
  const tail = text.split("=").pop();
  const numbers = tail.match(/-?\d+(?:[.,]\d+)?/g) ?? [];
  const single = numbers.length === 1 && text.length <= 40 && text.split("=").length <= 2 && !/(^|\s)не\s/.test(first) && !/[a-z]/i.test(tail) && accept.includes(numbers[0]);
  return { ok: single, missing: [] };
}
