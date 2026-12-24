// Данные предметов лежат в data/*.js и загружаются при открытии предмета. Всё работает без интернета.
const exams = [
  ["oaip", "ОАиП", "Основы алгоритмизации и программирования", "6 января", "16:00–22:00", "207а-5 к.", "5 января, 15:00–16:00, 224-5 к."],
  ["vg", "ВГ", "Веб-графика", "11 января", "16:00–22:00", "216а-5 к.", "9 января, 14:00–15:00, 322б-5 к."],
  ["laiag", "ЛАиАГ", "Линейная алгебра и аналитическая геометрия", "15 января", "08:30–14:00", "316-4 к.", "14 января, 14:00–15:00, 316-4 к."],
  ["economics", "ЭкТ", "Экономическая теория", "19 января", "08:30–14:00", "310-4 к.", "18 января, 14:00–15:00, 218-4 к."],
  ["eio", "ЭИО", "Экономика информационного общества", "23 января", "08:30–14:00", "216а-5 к.", "22 января, 14:00–15:00, 222-5 к."]
];
const cards = [["matan", "Матан", "Математический анализ", "зачёт"], ...exams];
const tabs = { theory: "Конспект", questions: "Билеты", train: "Тренировка" };

// Разделы тренировки повторяют форму экзамена по каждому предмету.
const training = {
  oaip: { ticket: "Пробный билет", tasks: "Задачи и блок-схемы", test: "Быстрый тест" },
  vg: { ticket: "Пробный билет" },
  laiag: { ticket: "Пробный билет", tasks: "Задачи", test: "Быстрый тест" },
  economics: { ticket: "Пробный билет", tasks: "Графические задания", calc: "Расчётные задачи", test: "Быстрый тест" },
  eio: { ticket: "Пробный билет" },
  matan: { variant: "Пробный зачёт", tasks: "Задачи", test: "Быстрый тест" }
};
const ticketNotes = {
  oaip: "Как на экзамене: билет из двух вопросов и задачи с блок-схемой, затем бланк теста на 15 вопросов. На всё около 35 минут.",
  vg: "Два вопроса из списка к экзамену. Ответьте вслух, затем сверьтесь с кратким или развёрнутым ответом.",
  laiag: "Два вопроса теории и три задачи: матрицы и системы, векторы, геометрия. Официального образца билета нет, настоящий может отличаться.",
  economics: "10 тестовых вопросов и 2 графических задания с теорией. Графики рисуйте на бумаге, затем сверяйте с образцом.",
  eio: "Два вопроса из списка к экзамену. Ответьте вслух, затем сверьтесь с кратким или развёрнутым ответом."
};
const questionNotes = {
  oaip: "Все вопросы из списка к экзамену.",
  vg: "Все вопросы из списка к экзамену.",
  eio: "Все вопросы из списка к экзамену.",
  economics: "Формулировки взяты из планов лекций. Где плана не было, вопрос составлен по теме и помечен.",
  laiag: "Официального списка нет: вопросы составлены по лекциям и коллоквиуму.",
  matan: "Официального списка нет: вопросы составлены по лекциям и коллоквиуму."
};
const groupNames = { matr: "Матрицы и системы", vect: "Векторы", geom: "Геометрия", g1: "Спрос и предложение", g2: "Равновесие, регулирование, эластичность, КПВ",
  lim: "Пределы, непрерывность, комплексные числа", der: "Производная и исследование", other: "Разные задачи", oaip: "Задачи билета" };

const page = document.querySelector("#page");
const subjects = {};
const storageKey = "bsuir-session-6-v1";
let saved = {};
let writeFailed = false;
try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { saved = {}; }
const live = {};   // текущие билеты и тесты, до закрытия страницы
const bags = {};   // чтобы вопросы не повторялись, пока не пройдены все
let timer = null;

function escape(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

let mathOn = false;
function rich(value) {
  if (!mathOn) return escape(value);
  return String(value).split("$").map((part, index) => {
    if (index % 2 === 0) return escape(part);
    try { return mathToHtml(part); } catch { return "<code>" + escape(part) + "</code>"; }
  }).join("");
}

function table(rows) {
  const cells = (row, tag) => row.map(value => "<" + tag + ">" + rich(value) + "</" + tag + ">").join("");
  return '<div class="scroll"><table><thead><tr>' + cells(rows[0], "th") + "</tr></thead><tbody>"
    + rows.slice(1).map(row => "<tr>" + cells(row, "td") + "</tr>").join("") + "</tbody></table></div>";
}

function blocks(list) {
  if (typeof list === "string") return '<p>' + rich(list) + "</p>";
  return list.map(([type, value]) => {
    if (type === "h") return "<h3>" + rich(value) + "</h3>";
    if (type === "table") return table(value);
    if (type === "code") return "<pre><code>" + escape(value) + "</code></pre>";
    if (type === "img") {
      const src = "img/" + escape(value[0]);
      return '<figure><a href="' + src + '" target="_blank" title="Открыть крупнее"><img src="' + src + '" alt="' + rich(value[1]).replace(/<[^>]+>/g, "") + '" loading="lazy"></a><figcaption>' + rich(value[1]) + "</figcaption></figure>";
    }
    return "<p>" + rich(value) + "</p>";
  }).join("");
}

function progress(id) {
  const value = saved[id] ??= {};
  value.topics ??= {}; value.questions ??= {}; value.best ??= 0; value.tests ??= 0;
  return value;
}

function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(saved)); writeFailed = false; } catch { writeFailed = true; }
}

function shuffled(items) {
  const values = [...items];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

function draw(key, items, count = 1, fits = () => true) {
  const result = [];
  for (let turn = 0; turn < 2 && result.length < count; turn++) {
    if (!bags[key]?.length || turn) bags[key] = shuffled(items.filter(item => !result.includes(item)));
    for (let i = 0; i < bags[key].length && result.length < count;) {
      if (fits(bags[key][i], result)) result.push(...bags[key].splice(i, 1));
      else i++;
    }
  }
  return result;
}

function load(id) {
  if (subjects[id]) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "data/" + id + ".js";
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}

/* Главная и расписание */

function home() {
  page.innerHTML = '<div class="hero"><p class="eyebrow">Электронная экономика · 1 курс</p>'
    + "<h1>Подготовка к сессии</h1><p>Экзамены с 6 по 23 января 2027 года</p>"
    + '<div class="buttons"><a class="button secondary" href="#schedule">Смотреть расписание</a></div></div>'
    + '<h2>Предметы</h2><div class="grid">' + cards.map(([id, name, fullName, date]) => {
      const total = meta[id].questions;
      const done = Math.min(total, Object.keys(progress(id).questions).filter(key => meta[id].ids.includes(key)).length);
      return '<article class="card course"><p class="eyebrow muted">' + name + " · " + date + "</p><h3>" + fullName + "</h3>"
        + '<p class="muted">Выучено вопросов: ' + done + " из " + total + "</p>"
        + '<progress aria-label="Выучено вопросов" max="' + total + '" value="' + done + '"></progress>'
        + '<div class="buttons">' + Object.entries(tabs).map(([key, label], index) =>
          '<a class="button' + (index ? " secondary" : "") + '" href="#' + id + "/" + key + '">' + label + "</a>").join("") + "</div></article>";
    }).join("") + "</div>";
}

function schedule() {
  page.innerHTML = '<h1>Расписание сессии</h1><p class="muted">29 декабря 2026 – 25 января 2027. Время указано по Минску.</p>'
    + "<h2>Экзамены и консультации</h2>" + table([["Предмет", "Дата", "Время", "Аудитория", "Консультация"],
      ...exams.map(([, short, , date, time, room, consultation]) => [short, date, time, room, consultation])])
    + "<h2>Зачёты</h2>" + table([["Предмет", "Форма контроля"], ["Математический анализ", "Зачёт"]])
    + '<p class="muted">Дата зачёта в расписании сессии не указана.</p>'
    + '<a href="https://iis.bsuir.by/schedule" target="_blank" rel="noopener">Расписание в ИИС БГУИР</a>';
}

/* Конспект */

function markButton(kind, id, label, active) {
  return '<button class="button secondary" data-kind="' + kind + '" data-id="' + id + '" data-label="' + label
    + '" aria-pressed="' + active + '">' + (active ? "Отмечено ✓" : label) + "</button>";
}

function theory(id, subject, topicId) {
  const index = Math.max(0, subject.topics.findIndex(item => item.id === topicId));
  const topic = subject.topics[index];
  const done = progress(id).topics;
  const groups = [];
  for (const item of subject.topics) {
    if (groups.at(-1)?.name !== (item.category ?? "")) groups.push({ name: item.category ?? "", items: [] });
    groups.at(-1).items.push(item);
  }
  const link = item => '<a href="#' + id + "/theory/" + item.id + '"' + (item === topic ? ' aria-current="page"' : "") + ">"
    + escape(item.title) + ' <span data-check="' + item.id + '">' + (done[item.id] ? "✓" : "") + "</span></a>";
  const option = item => '<option value="' + item.id + '"' + (item === topic ? " selected" : "") + ">" + escape(item.title) + (done[item.id] ? " ✓" : "") + "</option>";
  const step = (item, label) => item ? '<a class="button secondary" href="#' + id + "/theory/" + item.id + '">' + label + "</a>" : "";
  const related = subject.questions.filter(q => q.topic === topic.id);
  return '<select id="topic-select" class="topic-select" aria-label="Тема конспекта">' + groups.map(group =>
      group.name ? '<optgroup label="' + escape(group.name) + '">' + group.items.map(option).join("") + "</optgroup>" : group.items.map(option).join("")).join("") + "</select>"
    + '<div class="reader-layout"><nav class="card topics" aria-label="Темы">' + groups.map(group =>
      (group.name ? '<p class="group">' + escape(group.name) + "</p>" : "") + group.items.map(link).join("")).join("")
    + '</nav><article class="card reader"><h2>' + escape(topic.title) + "</h2>" + blocks(topic.blocks)
    + '<div class="buttons">' + markButton("topics", topic.id, "Отметить тему как пройденную", Boolean(done[topic.id])) + "</div>"
    + (related.length ? "<h3>Вопросы билетов по теме</h3>" + related.map(q => question(q, id)).join("") : "")
    + '<div class="buttons steps">' + step(subject.topics[index - 1], "← Предыдущая") + step(subject.topics[index + 1], "Следующая →") + "</div></article></div>";
}

/* Билеты: краткий и развёрнутый ответ */

const format = () => saved.format === "long" ? "long" : "short";

function formatSwitch(current, action) {
  return '<div class="switch" role="group" aria-label="Формат ответа">' + [["short", "Кратко"], ["long", "Развёрнуто"]].map(([key, label]) =>
    '<button data-action="' + action + '" data-format="' + key + '" aria-pressed="' + (key === current) + '">' + label + "</button>").join("") + "</div>";
}

function answerBody(item, id, kind) {
  return formatSwitch(kind, "format-one")
    + '<div class="answer">' + (kind === "long" ? blocks(item.long) : blocks(item.answer)) + "</div>"
    + '<div class="buttons">' + markButton("questions", item.id, "Отметить как выученный", Boolean(progress(id).questions[item.id])) + "</div>";
}

// Ответ строится при первом открытии: длинные списки открываются быстро.
function question(item, id, label = item.number + ". ") {
  return '<details class="question" data-question="' + item.id + '"><summary>' + escape(label) + rich(item.prompt)
    + (item.origin === "Составлен по теме" ? '<span class="origin">Составлен по теме</span>' : "")
    + ' <span data-check="' + item.id + '">' + (progress(id).questions[item.id] ? "✓" : "") + '</span></summary><div class="body"></div></details>';
}

function questions(id, subject) {
  return '<div class="narrow"><p class="muted">' + questionNotes[id] + "</p>"
    + '<div class="filters"><span>Формат ответов:</span>' + formatSwitch(format(), "format-all") + "</div>"
    + '<div class="filters"><input type="search" id="search" aria-label="Поиск по вопросам" placeholder="Поиск по вопросам">'
    + '<select id="topic-filter" aria-label="Фильтр по теме"><option value="">Все темы</option>'
    + subject.topics.filter(topic => subject.questions.some(q => q.topic === topic.id)).map(topic =>
      '<option value="' + topic.id + '">' + escape(topic.title) + "</option>").join("")
    + '</select><label class="check"><input type="checkbox" id="only-new"> Только невыученные</label></div><div class="questions" id="question-list"></div></div>';
}

function filterQuestions(id, subject) {
  const clean = text => text.toLowerCase().replaceAll("ё", "е");
  const search = clean(page.querySelector("#search").value.trim());
  const topic = page.querySelector("#topic-filter").value;
  const onlyNew = page.querySelector("#only-new").checked;
  const results = subject.questions.filter(q => (!topic || topic === q.topic) && (!onlyNew || !progress(id).questions[q.id])
    && (!search || clean(q.number + ". " + q.prompt + " " + q.answer).includes(search)));
  page.querySelector("#question-list").innerHTML = results.length ? results.map(q => question(q, id)).join("") : "<p>Ничего не найдено.</p>";
}

/* Тренировка */

function train(id, subject, section, extra) {
  const parts = training[id];
  const current = parts[section] ? section : Object.keys(parts)[0];
  const nav = Object.keys(parts).length > 1 ? '<nav class="chips" aria-label="Вид тренировки">' + Object.entries(parts).map(([key, label]) =>
    '<a href="#' + id + "/train/" + key + '"' + (key === current ? ' aria-current="page"' : "") + ">" + label + "</a>").join("") + "</nav>" : "";
  const views = { ticket, variant, test: quickTest, tasks: taskList, calc: taskList };
  return nav + views[current](id, subject, current === "calc" ? "calc" : extra, extra);
}

function task(item, id, title) {
  return '<article class="card task"><h3>' + rich(title) + "</h3>" + blocks(item.prompt)
    + '<details class="solution" data-solution="' + item.id + '"><summary>Показать решение</summary><div class="body"></div></details></article>';
}

function findTask(subject, key) {
  if (key.startsWith("v")) {
    const [number, n] = key.slice(1).split(":");
    return subject.variants.find(v => String(v.number) === number).items.find(item => item.n === n);
  }
  return subject.tasks.find(item => item.id === key);
}

function taskList(id, subject, kind, extra) {
  const pool = subject.tasks.filter(item => id !== "economics" || (item.group === "calc") === (kind === "calc"));
  const groups = [...new Set(pool.map(item => item.group))];
  const chosen = groups.includes(extra) ? extra : groups[0];
  const chips = groups.length > 1 ? '<nav class="chips small" aria-label="Раздел задач">' + groups.map(group =>
    '<a href="#' + id + "/train/tasks/" + group + '"' + (group === chosen ? ' aria-current="page"' : "") + ">" + groupNames[group] + "</a>").join("") + "</nav>" : "";
  return '<div class="narrow">' + chips + '<p class="muted">Сначала решите на бумаге, потом откройте решение.</p>'
    + pool.filter(item => item.group === chosen).map((item, index) => task(item, id, index + 1 + ". " + item.origin)).join("") + "</div>";
}

function makeTicket(id, subject) {
  const theoryItems = count => draw(id + "-q", subject.questions, count, (item, taken) => !taken.some(other => other.topic === item.topic));
  const group = name => draw(id + "-" + name, subject.tasks.filter(item => item.group === name));
  const value = { number: Math.floor(Math.random() * 30) + 1, answers: {}, marks: {}, results: {}, checked: false };
  if (id === "oaip") {
    value.questions = theoryItems(2);
    value.tasks = group("oaip");
    const pick = (kind, count) => draw("blank-" + kind, subject.blank.filter(item => item.kind === kind), count);
    value.blank = [...pick("struct", 1), ...shuffled([...pick("short", 13), ...pick("program", 1)])];
  } else if (id === "economics") {
    value.test = draw("economics-test", subject.test, 10).map(item => ({ ...item, order: shuffled([0, 1, 2, 3]) }));
    value.tasks = [...group("g1"), ...group("g2")];
  } else {
    value.questions = theoryItems(2);
    value.tasks = id === "laiag" ? [...group("matr"), ...group("vect"), ...group("geom")] : [];
  }
  return value;
}

function ticket(id, subject) {
  const now = live[id + "-ticket"];
  const top = '<p class="muted">' + ticketNotes[id] + '</p><div class="buttons"><button class="button" data-action="ticket">' + (now ? "Новый билет" : "Вытянуть билет") + "</button>"
    + (id === "oaip" && now ? '<button class="button secondary" data-action="timer">' + (now.end ? "Остановить таймер" : "Таймер на 35 минут") + '</button><span id="clock" class="clock" role="timer"></span>' : "") + "</div>";
  if (!now) return '<div class="narrow">' + top + "</div>";
  const name = cards.find(card => card[0] === id)[2];
  let number = 0;
  const theoryPart = (now.questions ?? []).map(item => question(item, id, ++number + ". ")).join("");
  const taskPart = now.tasks.map(item => task(item, id, ++number + ". " + item.origin)).join("");
  return '<div class="narrow">' + top + '<section class="ticket"><header><p>Пробный билет № ' + now.number + "</p><h2>" + escape(name) + "</h2></header>"
    + (now.test ? "<h3>Часть 1. Тест</h3>" + testSheet(now) + "<h3>Часть 2. Графические задания</h3>" : "")
    + theoryPart + taskPart + "</section>"
    + (now.blank ? '<section class="ticket"><header><p>Пробный бланк</p><h2>Тест, 15 вопросов</h2></header>' + blankSheet(now) + "</section>" : "") + "</div>";
}

function testSheet(now) {
  const score = now.test.filter(item => now.answers[item.id] === 0).length;
  return now.test.map((item, index) => '<fieldset class="mcq"><legend>' + (index + 1) + ". " + rich(item.prompt) + "</legend>" + item.order.map(option => {
    const chosen = now.answers[item.id] === option;
    const status = !now.checked ? "" : option === 0 ? " good" : chosen ? " bad" : "";
    return '<label class="option' + status + '"><input type="radio" name="' + item.id + '" value="' + option + '"' + (chosen ? " checked" : "") + (now.checked ? " disabled" : "") + "> " + rich(item.options[option]) + "</label>";
  }).join("") + (now.checked ? '<p class="verdict ' + (now.answers[item.id] === 0 ? 'good"><strong>✓ Верно.' : 'bad"><strong>✗ ' + (item.id in now.answers ? "Неверно." : "Нет ответа.")) + "</strong> " + rich(item.explanation) + "</p>" : "") + "</fieldset>").join("")
    + (now.checked ? '<p class="score" role="status">Тест: ' + score + " из " + now.test.length + "</p>"
      : '<button class="button" data-action="check">Проверить тест</button>');
}

function verdict(item, now) {
  const result = now.results[item.id];
  const mark = now.marks[item.id];
  const changed = mark !== result.ok;
  const why = changed ? "Оценка изменена вами."
    : result.empty ? "Ответа нет."
    : result.missing.length ? "Не хватает: " + result.missing.join("; ") + "."
    : !result.ok ? result.hint ?? "Ответ не совпал с верным."
    : item.kind === "short" ? "" : "Ключевые элементы есть, но программа здесь не запускается – сравните с образцом.";
  return '<p class="verdict ' + (mark ? "good" : "bad") + '"><strong>' + (mark ? "✓ Верно." : "✗ Неверно.") + "</strong> " + escape(why) + "</p>";
}

const blankScore = now => "Верно: " + Object.values(now.marks).filter(Boolean).length + " из " + now.blank.length;

function blankSheet(now) {
  return '<table class="blank"><thead><tr><th>№</th><th>Вопрос</th><th>Ответ</th></tr></thead><tbody>' + now.blank.map((item, index) => {
    const mark = now.marks[item.id];
    return '<tr><td>' + (index + 1) + "</td><td>" + blocks(item.prompt) + '</td><td><textarea data-blank="' + item.id + '" rows="' + (item.kind === "short" ? 2 : 7)
      + '" aria-label="Ответ на вопрос ' + (index + 1) + '" spellcheck="false" autocapitalize="off" autocomplete="off"' + (now.checked ? " readonly" : "") + ">" + escape(now.answers[item.id] ?? "") + "</textarea>"
      + (now.checked ? '<div data-verdict="' + item.id + '" role="status">' + verdict(item, now) + '</div><div class="key"><strong>Правильный ответ</strong>' + blocks(item.answer)
        + '<p class="muted">Не согласны с проверкой? Исправьте оценку:</p><div class="switch" role="group" aria-label="Оценка ответа">'
        + [[true, "Верно"], [false, "Неверно"]].map(([value, label]) => '<button data-action="mark" data-item="' + item.id + '" data-value="' + value + '" aria-pressed="' + (mark === value) + '">' + label + "</button>").join("") + "</div></div>" : "") + "</td></tr>";
  }).join("") + "</tbody></table>" + (now.checked
    ? '<p class="score" role="status">' + blankScore(now) + '</p><p class="muted">Ответы проверяются автоматически: короткие – по значению, определения и программы – по обязательным элементам.</p>'
    : '<button class="button" data-action="check">Проверить бланк</button>');
}

function variant(id, subject, chosen) {
  const now = subject.variants.find(item => String(item.number) === chosen) ?? subject.variants[0];
  const label = item => item.number === 0 ? "Образец" : "Вариант " + item.number;
  return '<div class="narrow"><p class="muted">Те же 17 заданий, что в листе кафедры «Базовые примеры к зачёту», но с другими числами. «Образец» – сам лист с решениями.</p>'
    + '<nav class="chips small" aria-label="Вариант">' + subject.variants.map(item =>
      '<a href="#' + id + "/train/variant/" + item.number + '"' + (item === now ? ' aria-current="page"' : "") + ">" + label(item) + "</a>").join("")
    + '</nav><section class="ticket"><header><p>Пробный зачёт</p><h2>' + label(now) + "</h2></header>" + now.items.map(item =>
      task({ ...item, id: "v" + now.number + ":" + item.n }, id, item.n.replace(/[a-z]$/, "") + ". " + item.title)).join("") + "</section></div>";
}

function quickTest(id, subject) {
  const current = live[id + "-test"];
  const stats = progress(id);
  const best = stats.tests ? '<p class="muted">Лучший результат: ' + stats.best + " из 10</p>" : "";
  if (!current) return '<div class="card narrow"><h2>10 вопросов с вариантами</h2>' + best
    + '<p>После каждого ответа – объяснение. Вопросы каждый раз новые.</p><button class="button" data-action="start">Начать тест</button></div>';
  if (current.index >= current.items.length) return '<div class="card narrow"><h2>Результат: ' + current.score + " из "
    + current.items.length + "</h2>" + best + '<button class="button" data-action="start">Пройти ещё раз</button></div>';
  const item = current.items[current.index];
  const selected = current.selected;
  return '<div class="card narrow"><p class="muted">Вопрос ' + (current.index + 1) + " из " + current.items.length + "</p><h2>"
    + rich(item.prompt) + '</h2><div class="options">' + item.order.map(index => {
      const status = selected === null ? "" : index === 0 ? " good" : index === selected ? " bad" : "";
      return '<button class="option' + status + '" data-action="answer" data-option="' + index + '"' + (selected === null ? "" : " disabled") + ">" + rich(item.options[index]) + "</button>";
    }).join("") + "</div>" + (selected === null ? "" : '<p role="status"><strong>' + (selected === 0 ? "Верно." : "Неверно.") + "</strong> " + rich(item.explanation) + "</p>"
      + '<button class="button" data-action="next">' + (current.index + 1 === current.items.length ? "Показать результат" : "Следующий вопрос") + "</button>") + "</div>";
}

/* Страница */

async function render(focus = false) {
  const [id, mode, section, extra] = location.hash.slice(1).split("/");
  if (id === "schedule") { mathOn = false; schedule(); }
  else if (!Object.hasOwn(meta, id)) { mathOn = false; home(); }
  else {
    if (!subjects[id]) {
      page.innerHTML = "<p>Загружаю предмет…</p>";
      try { await load(id); } catch {
        page.innerHTML = '<h1>Предмет не загрузился</h1><p>Не найден файл data/' + escape(id) + ".js. Распакуйте архив целиком и откройте index.html из распакованной папки.</p>";
        return;
      }
      if (location.hash.slice(1).split("/")[0] !== id) return;
    }
    const subject = subjects[id];
    mathOn = Boolean(subject.math);
    page.classList.toggle("formulas", mathOn);
    const tab = tabs[mode] ? mode : "theory";
    const views = { theory, questions, train };
    page.innerHTML = '<p class="eyebrow muted">' + escape(subject.exam) + "</p><h1>" + escape(subject.fullName) + "</h1>"
      + '<nav class="modes" aria-label="Режим подготовки">' + Object.keys(tabs).map(key =>
        '<a href="#' + id + "/" + key + '"' + (tab === key ? ' aria-current="page"' : "") + ">" + tabs[key] + "</a>").join("") + "</nav>"
      + views[tab](id, subject, section, extra)
      + '<details class="sources"><summary>Источники</summary><ul>' + subject.sources.map(label => "<li>" + escape(label) + "</li>").join("") + "</ul></details>";
    if (tab === "questions") filterQuestions(id, subject);
    clock();
  }
  if (writeFailed) warn();
  if (focus) { page.focus({ preventScroll: true }); scrollTo(0, section && mode !== "questions" ? Math.max(0, page.querySelector(".modes").offsetTop - 8) : 0); }
}

function warn() {
  if (!page.querySelector("#storage-warning")) page.insertAdjacentHTML("beforeend", '<p id="storage-warning" role="status">Браузер заблокировал сохранение прогресса. Отметки останутся до закрытия страницы.</p>');
}

function clock() {
  clearInterval(timer);
  const tick = () => {
    const place = page.querySelector("#clock");
    const end = live["oaip-ticket"]?.end;
    if (!place || !end) return clearInterval(timer);
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    place.textContent = left ? Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") : "Время вышло";
  };
  tick();
  timer = setInterval(tick, 1000);
}

const currentSubject = () => { const id = location.hash.slice(1).split("/")[0]; return [id, subjects[id]]; };

page.addEventListener("toggle", event => {
  const details = event.target;
  if (!details.open) return;
  const body = details.querySelector(":scope > .body");
  if (!body || body.childElementCount) return;
  const [id, subject] = currentSubject();
  if (details.dataset.question) body.innerHTML = answerBody(subject.questions.find(item => item.id === details.dataset.question), id, format());
  if (details.dataset.solution) body.innerHTML = '<div class="answer">' + blocks(findTask(subject, details.dataset.solution).solution) + "</div>";
}, true);

page.addEventListener("input", event => {
  const [id, subject] = currentSubject();
  const target = event.target;
  if (["search", "topic-filter", "only-new"].includes(target.id)) filterQuestions(id, subject);
  if (target.id === "topic-select") location.hash = id + "/theory/" + target.value;
  const now = live[id + "-ticket"];
  if (target.dataset.blank) now.answers[target.dataset.blank] = target.value;
  if (target.type === "radio") now.answers[target.name] = Number(target.value);
});

page.addEventListener("click", event => {
  const button = event.target.closest("button");
  const [id, subject] = currentSubject();
  if (!button || !subject) return;
  const { kind, id: itemId, label, action, option } = button.dataset;
  if (kind) {
    const marks = progress(id)[kind];
    if (marks[itemId]) delete marks[itemId]; else marks[itemId] = true;
    persist();
    button.setAttribute("aria-pressed", String(Boolean(marks[itemId])));
    button.textContent = marks[itemId] ? "Отмечено ✓" : label;
    for (const check of page.querySelectorAll('[data-check="' + itemId + '"]')) check.textContent = marks[itemId] ? "✓" : "";
    if (writeFailed) warn();
    return;
  }
  if (action === "format-one") {
    const details = button.closest("details");
    details.querySelector(".body").innerHTML = answerBody(subject.questions.find(item => item.id === details.dataset.question), id, button.dataset.format);
    details.querySelector('[data-format="' + button.dataset.format + '"]').focus();
    return;
  }
  if (action === "format-all") {
    saved.format = button.dataset.format;
    persist();
    for (const other of button.parentElement.children) other.setAttribute("aria-pressed", String(other === button));
    for (const details of page.querySelectorAll("details[data-question]")) {
      const body = details.querySelector(".body");
      body.innerHTML = details.open ? answerBody(subject.questions.find(item => item.id === details.dataset.question), id, format()) : "";
    }
    return;
  }
  const now = live[id + "-ticket"];
  if (action === "ticket") live[id + "-ticket"] = makeTicket(id, subject);
  if (action === "timer") now.end = now.end ? null : Date.now() + 35 * 60000;
  if (action === "mark") {
    now.marks[button.dataset.item] = button.dataset.value === "true";
    for (const other of button.parentElement.children) other.setAttribute("aria-pressed", String(other === button));
    const item = now.blank.find(other => other.id === button.dataset.item);
    page.querySelector('[data-verdict="' + item.id + '"]').innerHTML = verdict(item, now);
    page.querySelector(".score").textContent = blankScore(now);
    return;
  }
  if (action === "check") {
    now.checked = true;
    for (const item of now.blank ?? []) {
      now.results[item.id] = grade(item, now.answers[item.id] ?? "");
      now.marks[item.id] = now.results[item.id].ok;
    }
  }
  if (action === "start") live[id + "-test"] = {
    items: draw(id + "-test", subject.test, 10).map(item => ({ ...item, order: shuffled([0, 1, 2, 3]) })), index: 0, score: 0, selected: null
  };
  const test = live[id + "-test"];
  if (action === "answer" && test.selected === null) {
    test.selected = Number(option);
    if (test.selected === 0) test.score++;
  }
  if (action === "next") {
    test.index++;
    test.selected = null;
    if (test.index === test.items.length) {
      const stats = progress(id);
      stats.tests++;
      stats.best = Math.max(stats.best, test.score);
      persist();
    }
  }
  const scroll = scrollY;
  render().then(() => {
    scrollTo(0, scroll);
    if (action === "check") page.querySelector(".score")?.scrollIntoView({ block: "center" });
    else page.querySelector(action === "answer" ? '[data-action="next"]' : '[data-action="' + action + '"], .option')?.focus({ preventScroll: true });
  });
});

window.addEventListener("hashchange", () => render(true));
window.addEventListener("DOMContentLoaded", () => render());
