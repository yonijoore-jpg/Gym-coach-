"use strict";
const baseMap = bodyMap;
const methods = [
  "Standaard",
  "Superset",
  "Triset",
  "Giant set",
  "Circuit",
  "Dropset",
  "Myoreps",
  "Partials",
  "Top/backoff",
  "Pyramid",
  "Unilateral",
  "Tempo",
];
const categories = [
  "Machine",
  "Vrije gewichten",
  "Kabel",
  "Lichaamsgewicht",
  "Strongman",
  "Cardio",
];
const initialCategories = [
  0, 1, 2, 2, 1, 2, 1, 0, 0, 0, 1, 4, 5, 1, 0, 1, 4, 4, 4, 5,
];
const catalog = [
  ["Incline Bench Press", 1, [0], [2, 1]],
  ["Pin Press", 1, [0, 1], [2]],
  ["Cross-body Hammer Curl", 1, [3, 11], []],
  ["Preacher Curl", 0, [3], [11]],
  ["Pull-up", 3, [5], [3]],
  ["Push-up", 3, [0], [1, 2]],
  ["Seated Cable Fly", 2, [0], [2]],
  ["Face Pull", 2, [12, 6], [3]],
  ["Reverse Pec Deck", 0, [12], [6]],
  ["Goblet Squat", 1, [7, 9], [4]],
  ["Hip Thrust", 1, [9], [8]],
  ["Split Squat", 1, [7, 9], [8]],
  ["Step-up", 1, [7, 9], [10]],
  ["Chest-supported Row", 0, [5, 6], [3, 12]],
  ["Plank", 3, [4], []],
  ["Cable Crunch", 2, [4], []],
  ["Suitcase Carry", 4, [11, 4], [6]],
  ["Sandbag Carry", 4, [4, 7], [9, 11]],
  ["BikeErg", 5, [7], [10, 9]],
  ["Treadmill Run", 5, [7, 10], [8, 9]],
  ["Assault Bike", 5, [7], [0, 5]],
  ["Sled Pull", 4, [5, 7], [3, 11]],
];
function migrate() {
  if ((db.version || 0) >= 2) return;
  const prior = localStorage.getItem("gymcoach");
  if (prior && !localStorage.getItem("gymcoach-before-v2"))
    localStorage.setItem("gymcoach-before-v2", prior);
  db.ex.forEach((e) => {
    if (/^e\d+$/.test(e.id))
      e.category ??= categories[initialCategories[Number(e.id.slice(1))]];
  });
  catalog.forEach(([name, c, p, s], i) => {
    if (!db.ex.some((e) => e.name === name || e.id === "catalog" + i))
      db.ex.push({ id: "catalog" + i, name, category: categories[c], p, s });
  });
  db.version = 2;
  save();
}
migrate();
function opts(list, value) {
  return list
    .map(
      (x) =>
        "<option " +
        (String(x) === String(value) ? "selected" : "") +
        ">" +
        esc(x) +
        "</option>",
    )
    .join("");
}
function action(label, code, primary = false) {
  return (
    '<button type="button" class="' +
    (primary ? "primary" : "") +
    '" onclick="' +
    esc(code) +
    '">' +
    esc(label) +
    "</button>"
  );
}
function field(label, html) {
  return "<label>" + label + html + "</label>";
}
function num(name, value, min, max, step = 1) {
  return (
    '<input required type="number" name="' +
    name +
    '" value="' +
    esc(value) +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '">'
  );
}
function atlas(e, edit = false) {
  return (
    '<div class="atlas">' +
    baseMap(e, edit).split('<p><span class="pill">')[0] +
    '</div><div class="legend">' +
    [
      ["Primair", "#19752D"],
      ["Secundair", "#91CE8A"],
      ["Overig", "#C4C9C7"],
    ]
      .map(
        ([n, c]) =>
          '<span><i style="background:' + c + '"></i>' + n + "</span>",
      )
      .join("") +
    "</div>"
  );
}
bodyMap = atlas;
function safeVideo(value) {
  try {
    let u = new URL(value);
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}
function exerciseDetail(e) {
  const image = /^data:image\/(jpeg|png|webp);base64,/.test(e.image || "")
    ? '<img class="media" alt="Uitvoering ' +
      esc(e.name) +
      '" src="' +
      esc(e.image) +
      '">'
    : "";
  return (
    '<div class="' +
    (image ? "media-pair" : "") +
    '">' +
    image +
    "<div>" +
    atlas(e) +
    "</div></div><p>Primair · " +
    esc(e.p.map((i) => muscles[i]).join(", ") || "—") +
    "<br>Secundair · " +
    esc(e.s.map((i) => muscles[i]).join(", ") || "—") +
    "</p>" +
    (e.notes ? "<p>" + esc(e.notes) + "</p>" : "") +
    (safeVideo(e.video)
      ? '<a target="_blank" rel="noopener" href="' +
        esc(safeVideo(e.video)) +
        '">Open instructievideo</a>'
      : "")
  );
}
let tiles = localStorage.gcTiles === "true";
library = function () {
  if (draft)
    return (
      '<h1>Eigen oefening</h1><form onsubmit="createExercise(event)">' +
      field("Naam", '<input required maxlength="100" name="name">') +
      field(
        "Categorie",
        '<select name="category">' + opts(categories) + "</select>",
      ) +
      field("Materiaal", '<input name="equipment">') +
      field("Uitvoering", '<textarea name="notes"></textarea>') +
      field(
        "Eigen afbeelding",
        '<input type="file" accept="image/png,image/jpeg,image/webp" name="image">',
      ) +
      field(
        "Videolink",
        '<input type="url" name="video" placeholder="https://">',
      ) +
      '<p>Tik eenmaal voor primair, tweemaal voor secundair en driemaal om te wissen.</p><div id="editmap">' +
      atlas({ p: [], s: [] }, true) +
      "</div><details><summary>Selectie per spiernaam</summary>" +
      muscles
        .map((m, i) =>
          field(
            esc(m),
            '<select name="m' +
              i +
              '" onchange="refreshMuscles()"><option value="">Uit</option><option value="p">Primair</option><option value="s">Secundair</option></select>',
          ),
        )
        .join("") +
      '</details><button class="primary">Opslaan</button></form>'
    );
  return (
    '<h1>Bibliotheek</h1><div class="actions">' +
    action("+ Eigen oefening", "draft={};render()", true) +
    action(
      tiles ? "Lijstweergave" : "Afbeeldingen",
      "tiles=!tiles;localStorage.gcTiles=tiles;render()",
    ) +
    "</div>" +
    field(
      "Zoeken",
      '<input type="search" oninput="filterExercises(this.value)">',
    ) +
    '<div class="' +
    (tiles ? "cards" : "") +
    '">' +
    db.ex
      .map(
        (e) =>
          '<article data-search="' +
          esc(
            [e.name, e.category, e.equipment, ...e.p.map((i) => muscles[i])]
              .join(" ")
              .toLowerCase(),
          ) +
          '"><details ' +
          (tiles ? "open" : "") +
          "><summary>" +
          esc(e.name) +
          "<br><small>" +
          esc([e.category, e.equipment].filter(Boolean).join(" · ")) +
          "</small></summary>" +
          exerciseDetail(e) +
          "</details></article>",
      )
      .join("") +
    "</div>"
  );
};
function filterExercises(q) {
  document
    .querySelectorAll("[data-search]")
    .forEach(
      (n) => (n.hidden = !n.dataset.search.includes(q.trim().toLowerCase())),
    );
}
async function createExercise(event) {
  event.preventDefault();
  const f = new FormData(event.target);
  let image = "";
  const file = f.get("image");
  try {
    if (file.size) {
      const bitmap = await createImageBitmap(file);
      const ratio = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, bitmap.width * ratio);
      canvas.height = Math.max(1, bitmap.height * ratio);
      canvas
        .getContext("2d")
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      image = canvas.toDataURL("image/webp", 0.72);
    }
    const e = { id: uid(), p: [], s: [], image };
    for (const k of ["name", "category", "equipment", "notes", "video"])
      e[k] = String(f.get(k) || "").trim();
    if (!e.name || (e.video && !safeVideo(e.video)))
      return alert("Controleer de naam en de HTTPS-videolink.");
    muscles.forEach((_, i) => {
      const v = f.get("m" + i);
      if (v) e[v].push(i);
    });
    db.ex.push(e);
    try {
      save();
    } catch (err) {
      db.ex.pop();
      throw err;
    }
    draft = null;
    render();
  } catch {
    alert("Opslaan mislukt. Controleer het bestand en de vrije opslagruimte.");
  }
}
function newItem(id) {
  return {
    id,
    sets: 3,
    reps: 8,
    kg: 0,
    rest: 120,
    group: "",
    method: "Standaard",
  };
}
function reorder(i, delta) {
  const j = i + delta;
  if (j < 0 || j >= draft.items.length) return;
  [draft.items[i], draft.items[j]] = [draft.items[j], draft.items[i]];
  render();
}
function inputFor(i, k, label, step = 1) {
  return field(
    label,
    '<input type="number" min="0" step="' +
      step +
      '" value="' +
      esc(draft.items[i][k]) +
      '" onchange="draft.items[' +
      i +
      "]." +
      k +
      '=Number(this.value)">',
  );
}
function planEditor() {
  return (
    "<h1>Schema bewerken</h1>" +
    field(
      "Naam",
      '<input value="' + esc(draft.name) + '" oninput="draft.name=this.value">',
    ) +
    field(
      "Startdatum",
      '<input type="date" value="' +
        esc(draft.start || today()) +
        '" onchange="draft.start=this.value">',
    ) +
    '<div class="row">' +
    ["weeks", "freq"]
      .map((k, i) =>
        field(
          ["Weken", "Sessies per week"][i],
          '<input min="1" type="number" value="' +
            esc(draft[k]) +
            '" onchange="draft.' +
            k +
            '=+this.value">',
        ),
      )
      .join("") +
    "</div>" +
    draft.items
      .map(
        (it, i) =>
          "<article><h2>" +
          esc(ex(it.id).name) +
          '</h2><div class="row">' +
          inputFor(i, "sets", "Sets") +
          inputFor(i, "reps", "Reps") +
          inputFor(i, "kg", "Kg", 0.25) +
          inputFor(i, "rest", "Rust (s)") +
          "</div>" +
          field(
            "Reps per set (optioneel, gescheiden door komma’s)",
            '<input value="' +
              esc(it.targets || "") +
              '" onchange="draft.items[' +
              i +
              '].targets=this.value">',
          ) +
          field(
            "Methode",
            '<select onchange="draft.items[' +
              i +
              '].method=this.value;render()">' +
              opts(methods, it.method) +
              "</select>",
          ) +
          (it.method === "Tempo"
            ? field(
                "Tempo (bijv. 3-1-1-0)",
                '<input value="' +
                  esc(it.tempo || "") +
                  '" onchange="draft.items[' +
                  i +
                  '].tempo=this.value">',
              )
            : "") +
          field(
            "Groep (dezelfde letter koppelt oefeningen)",
            '<input maxlength="12" value="' +
              esc(it.group) +
              '" onchange="draft.items[' +
              i +
              '].group=this.value.trim()">',
          ) +
          '<div class="actions">' +
          action("Omhoog", "reorder(" + i + ",-1)") +
          action("Omlaag", "reorder(" + i + ",1)") +
          action("Verwijder", "draft.items.splice(" + i + ",1);render()") +
          "</div></article>",
      )
      .join("") +
    '<select id="pick">' +
    db.ex
      .map(
        (e) => '<option value="' + esc(e.id) + '">' + esc(e.name) + "</option>",
      )
      .join("") +
    '</select><div class="actions">' +
    action(
      "+ Oefening",
      "draft.items.push(newItem($('pick').value));render()",
    ) +
    action("Schema opslaan", "commitPlan()", true) +
    "</div>"
  );
}
function commitPlan() {
  if (
    !draft.name.trim() ||
    !draft.items.length ||
    ![draft.weeks, draft.freq].every((x) => Number.isInteger(x) && x > 0) ||
    draft.items.some(
      (it) =>
        !Number.isInteger(it.sets) ||
        it.sets < 1 ||
        it.sets > 100 ||
        it.reps < 1 ||
        !Number.isInteger(it.reps) ||
        it.kg < 0 ||
        it.rest < 0 ||
        (it.targets?.trim() &&
          (it.targets.split(",").length !== it.sets ||
            it.targets.split(",").some((x) => !/^\s*[1-9]\d*\s*$/.test(x)))),
    )
  )
    return alert(
      "Controleer de aantallen. Geef bij reps per set één positief geheel getal per set.",
    );
  draft.start ||= today();
  savePlan();
}
function plans() {
  return db.plans
    .map(
      (p, i) =>
        "<article><small>" +
        esc(p.archived ? "Archief" : "Actief") +
        "</small><h2>" +
        esc(p.name) +
        "</h2><p>" +
        esc(p.start || "") +
        " · " +
        esc(p.weeks) +
        " weken · " +
        esc(p.freq) +
        '× per week</p><div class="actions">' +
        (!p.archived ? action("Start", "beginSession(" + i + ")", true) : "") +
        action(
          "Bewerk",
          "draft=structuredClone(db.plans[" + i + "]);render()",
        ) +
        action("Dupliceer", "duplicatePlan(" + i + ")") +
        action(
          p.archived ? "Activeer" : "Archiveer",
          "db.plans[" +
            i +
            "].archived=!db.plans[" +
            i +
            "].archived;save();render()",
        ) +
        action("Verwijder", "removePlan(" + i + ")") +
        "</div></article>",
    )
    .join("");
}
function duplicatePlan(i) {
  draft = structuredClone(db.plans[i]);
  draft.id = uid();
  draft.name += " (kopie)";
  draft.archived = false;
  render();
}
function removePlan(i) {
  if (confirm("Schema verwijderen? De trainingshistorie blijft bewaard.")) {
    db.plans.splice(i, 1);
    save();
    render();
  }
}
training = function () {
  if (db.active) return sessionView();
  if (draft) return planEditor();
  return (
    "<h1>Training</h1>" +
    action(
      "+ Schema maken",
      "draft={id:uid(),name:'',weeks:6,freq:1,start:today(),items:[]};render()",
      true,
    ) +
    plans()
  );
};
function target(it, j) {
  return Number(it.targets?.split(",")[j] || it.reps);
}
function signature(items, i) {
  let it = items[i];
  return JSON.stringify([
    it.id,
    it.method || "Standaard",
    it.tempo || "",
    it.group ? items.filter((x) => x.group === it.group).map((x) => x.id) : [],
    it.group ? items.slice(0, i).filter((x) => x.group === it.group).length : 0,
  ]);
}
function previous(items, i) {
  const key = signature(items, i);
  for (const l of [...db.logs].reverse()) {
    const it = l.items.find(
      (x, k) => signature(l.items, k) === key && x.rows.length,
    );
    if (it) return it;
  }
}
function beginSession(index) {
  let p = db.plans[index];
  let items = p.items.map((it, i) => {
    const last = previous(p.items, i);
    return {
      ...structuredClone(it),
      rows: Array.from({ length: it.sets }, (_, j) => ({
        kg: last?.rows[j]?.kg ?? it.kg,
        reps: target(it, j),
        rpe: "",
      })),
    };
  });
  db.active = {
    id: uid(),
    name: p.name,
    plan: p.id,
    date: today(),
    started: Date.now(),
    items,
  };
  focus = -1;
  save();
  render();
}
function units() {
  const result = [];
  db.active.items.forEach((it, i) => {
    let g =
      it.group && result.find((a) => db.active.items[a[0]].group === it.group);
    if (g) g.push(i);
    else result.push([i]);
  });
  return result;
}
function setLabel(it, j) {
  const n = j + 1;
  switch (it.method) {
    case "Dropset":
      return j ? "Drop " + j : "Startset";
    case "Myoreps":
      return j ? "Miniset " + j : "Activatieset";
    case "Top/backoff":
      return j ? "Back-off " + j : "Topset";
    case "Unilateral":
      return (j % 2 ? "Rechts" : "Links") + " · ronde " + Math.ceil(n / 2);
    case "Partials":
      return "Partials " + n;
    case "Pyramid":
      return "Trede " + n;
    case "Tempo":
      return "Set " + n + " · tempo " + (it.tempo || "vrij");
    default:
      return "Set " + n;
  }
}
function rowView(i, j, r) {
  return (
    '<div class="set"><small>' +
    esc(setLabel(db.active.items[i], j)) +
    ' · kg / reps / RPE</small><div class="setline">' +
    action(
      "−",
      "setValue(" + i + "," + j + ",'kg'," + Math.max(0, r.kg - 2.5) + ")",
    ) +
    '<input aria-label="Gewicht" type="number" min="0" step="any" value="' +
    esc(r.kg) +
    '" onchange="setValue(' +
    i +
    "," +
    j +
    ",'kg',this.value)\">" +
    action(
      "+",
      "setValue(" + i + "," + j + ",'kg'," + (Number(r.kg) + 2.5) + ")",
    ) +
    '<input aria-label="Reps" type="number" min="1" value="' +
    esc(r.reps) +
    '" onchange="setValue(' +
    i +
    "," +
    j +
    ',\'reps\',this.value)"><select aria-label="RPE" onchange="setValue(' +
    i +
    "," +
    j +
    ',\'rpe\',this.value)"><option value="">RPE</option>' +
    opts(
      Array.from({ length: 19 }, (_, k) => 1 + k / 2),
      r.rpe,
    ) +
    "</select></div></div>"
  );
}
function validRow(r) {
  return (
    r.kg !== "" &&
    Number.isFinite(+r.kg) &&
    +r.kg >= 0 &&
    Number.isInteger(+r.reps) &&
    +r.reps > 0 &&
    +r.rpe >= 1 &&
    +r.rpe <= 10
  );
}
function setValue(i, j, k, value) {
  let it = db.active.items[i],
    r = it.rows[j],
    was = validRow(r);
  if (
    value !== "" &&
    (!Number.isFinite(+value) ||
      +value < 0 ||
      (k === "reps" && (!Number.isInteger(+value) || +value < 1)))
  ) {
    render();
    return;
  }
  r[k] = value === "" ? "" : Number(value);
  if (
    k === "rpe" &&
    !was &&
    validRow(r) &&
    (!it.group ||
      db.active.items
        .filter((x) => x.group === it.group && !x.skipped)
        .every((x) => !x.rows[j] || validRow(x.rows[j])))
  ) {
    timer = Date.now() + it.rest * 1000;
    db.active.timer = timer;
  }
  if (!was && validRow(r)) {
    const earlier = db.logs
      .flatMap((l) =>
        l.items
          .filter(
            (x, k2) => signature(l.items, k2) === signature(db.active.items, i),
          )
          .flatMap((x) => x.rows),
      )
      .filter(validRow);
    it.record = records(r, earlier);
  }
  save();
  render();
}
function records(r, earlier) {
  if (!earlier.length) return "";
  const marks = [];
  for (const [label, get] of [
    ["gewicht", (a) => +a.kg],
    ["setvolume", (a) => a.kg * a.reps],
    ["geschatte 1RM", (a) => (a.reps <= 10 ? a.kg * (1 + a.reps / 30) : 0)],
  ])
    if (get(r) > Math.max(...earlier.map(get))) marks.push(label);
  const same = earlier.filter((a) => +a.kg === +r.kg);
  if (same.length && r.reps > Math.max(...same.map((a) => +a.reps)))
    marks.push("reps bij dit gewicht");
  if (same.some((a) => +a.reps === +r.reps && +a.rpe > +r.rpe))
    marks.push("lagere RPE");
  return marks.join(" · ");
}
function recommendation(items, i) {
  const last = previous(items, i);
  if (!last || !last.rows.length) return "";
  if (
    last.rows.length !== items[i].sets ||
    last.rows.some((r, j) => r.reps < target(items[i], j))
  )
    return "Doel gemist. Houd het gewicht gelijk of kies een lagere belasting.";
  if (last.rows.some((r) => +r.rpe >= 9.5))
    return "Zeer zware sets. Behoud of verlaag het gewicht.";
  if (last.rows.some((r) => +r.rpe >= 8.5))
    return "Houd het gewicht gelijk voor deze sessie.";
  const r = db.recovery.find((x) => x.date === today());
  if (
    !r ||
    r.note ||
    r.regions?.length ||
    r.scores[1] <= 2 ||
    r.scores[2] >= 4 ||
    r.scores[3] >= 4
  )
    return "";
  if (
    db.events.some((e) => e.date === today() && e.actualDuration * e.rpe >= 400)
  )
    return "";
  const recent = db.logs
    .flatMap((l) =>
      l.items.filter((it, k) => signature(l.items, k) === signature(items, i)),
    )
    .slice(-2);
  const stable =
    recent.length === 2 &&
    recent.every(
      (it) =>
        it.rows.length === items[i].sets &&
        it.rows.every(
          (r, j) =>
            validRow(r) &&
            +r.rpe <= 8 &&
            r.reps >= target(items[i], j) &&
            +r.kg === +last.rows[j].kg,
        ),
    );
  if (!last.rows.every((row) => validRow(row) && +row.rpe <= 7) && !stable)
    return "Herhaal deze belasting om een stabiele vergelijking op te bouwen.";
  return last.rows.every((row) => +row.kg >= 25)
    ? "Verhoging van 2,5 kg overwegen"
    : "Kies zelf een kleine stap die bij het materiaal past";
}
function acceptIncrease(i) {
  if (
    !confirm("Alleen toepassen als je pijnvrij en met goede techniek trainde?")
  )
    return;
  db.active.items[i].rows.forEach((r) => {
    if (!validRow(r)) r.kg += 2.5;
  });
  db.active.items[i].accepted = true;
  save();
  render();
}
function warm(i, auto) {
  let it = db.active.items[i];
  it.warm ??= [];
  if (auto) {
    it.warm = [0.5, 0.75].map((p, j) => ({
      kg: Math.round(((it.rows[0]?.kg || 0) * p) / 2.5) * 2.5,
      reps: j ? 5 : 8,
    }));
  } else it.warm.push({ kg: 0, reps: 8 });
  save();
  render();
}
function replaceItem(i) {
  const it = db.active.items[i];
  if (it.rows.some(validRow))
    return alert("Vervang een oefening voordat je werksets registreert.");
  const id = $("swap" + i).value;
  Object.assign(it, { id, accepted: false, warm: [], record: "" });
  it.rows.forEach((r) => (r.kg = 0));
  save();
  render();
}
function sessionItem(i, label) {
  const it = db.active.items[i],
    e = ex(it.id),
    advice = recommendation(db.active.items, i);
  return (
    "<section><h3>" +
    esc(label + e.name) +
    "</h3><small>" +
    esc(it.method || "Standaard") +
    " · " +
    esc(it.rest) +
    " sec rust</small><details><summary>Spierkaart en uitvoering</summary>" +
    exerciseDetail(e) +
    "</details>" +
    action(
      it.skipped ? "Terug naar oefening" : "Sla voorlopig over",
      "db.active.items[" +
        i +
        "].skipped=!db.active.items[" +
        i +
        "].skipped;save();render()",
    ) +
    (it.skipped
      ? ""
      : (advice && !it.accepted
          ? "<p>" +
            esc(advice) +
            " " +
            (advice.startsWith("Verhoging")
              ? action("Toepassen", "acceptIncrease(" + i + ")")
              : "") +
            "</p>"
          : "") +
        "<details><summary>Warming-up en vervanging</summary>" +
        action("Automatische warming-up", "warm(" + i + ",true)") +
        action("+ Warming-upset", "warm(" + i + ",false)") +
        (it.warm || [])
          .map(
            (w, j) =>
              '<div class="row">' +
              ["kg", "reps"]
                .map((k) =>
                  field(
                    k,
                    '<input type="number" min="0" value="' +
                      esc(w[k]) +
                      '" onchange="db.active.items[' +
                      i +
                      "].warm[" +
                      j +
                      "]." +
                      k +
                      '=Math.max(0,+this.value);save()">',
                  ),
                )
                .join("") +
              "</div>",
          )
          .join("") +
        '<select id="swap' +
        i +
        '">' +
        db.ex
          .filter((x) => x.id !== it.id)
          .sort(
            (a, b) =>
              Number(b.p.some((v) => e.p.includes(v))) -
              Number(a.p.some((v) => e.p.includes(v))),
          )
          .map(
            (x) =>
              '<option value="' + esc(x.id) + '">' + esc(x.name) + "</option>",
          )
          .join("") +
        "</select>" +
        action("Vervang in deze sessie", "replaceItem(" + i + ")") +
        "</details>" +
        it.rows.map((r, j) => rowView(i, j, r)).join("") +
        (it.record ? "<p>Verbetering · " + esc(it.record) + "</p>" : "")) +
    "</section>"
  );
}
function sessionView() {
  const groups = units();
  return (
    "<h1>" +
    esc(db.active.name) +
    '</h1><div class="actions">' +
    action("Overzicht", "focus=-1;render()") +
    action("Focus", "focus=0;render()") +
    '</div><article>Rusttimer <b id="clock">—</b></article>' +
    groups
      .map((g, n) =>
        focus >= 0 && focus !== n
          ? ""
          : "<article>" +
            (g.length > 1
              ? "<details open><summary>Groep " +
                esc(db.active.items[g[0]].group) +
                "</summary>"
              : "") +
            g
              .map((i, j) =>
                sessionItem(
                  i,
                  g.length > 1
                    ? db.active.items[i].group + (j + 1) + " · "
                    : "",
                ),
              )
              .join("") +
            (g.length > 1 ? "</details>" : "") +
            "</article>",
      )
      .join("") +
    '<div class="actions">' +
    (focus >= 0
      ? action("Vorige", "focus=Math.max(0,focus-1);render()") +
        action("Volgende", "focus=Math.min(units().length-1,focus+1);render()")
      : "") +
    action("Afronden", "endSession()", true) +
    "</div>"
  );
}
function endSession() {
  if (!confirm("Training afronden en geregistreerde werksets bewaren?")) return;
  const a = db.active;
  a.duration = Math.round((Date.now() - a.started) / 60000);
  a.items.forEach((it) => (it.rows = it.rows.filter(validRow)));
  db.logs.push(a);
  db.active = null;
  timer = 0;
  focus = -1;
  save();
  render();
}
timer = db.active?.timer || 0;
let recoveryDay = today(),
  regionDraft = [],
  regionIndex = null;
const dateAt = (d) => d.toLocaleDateString("sv-SE");
function shift(day, n) {
  const d = new Date(day + "T12:00");
  d.setDate(d.getDate() + n);
  return dateAt(d);
}
function monday(day) {
  return shift(day, -((new Date(day + "T12:00").getDay() + 6) % 7));
}
function chooseDay(value) {
  if (value && value !== recoveryDay && value <= today()) {
    if ($("recoveryStatus")?.dataset.state === "pending" && !confirm("Je hebt wijzigingen in je herstelcheck. Zonder opslaan van dag wisselen?")) return;
    recoveryDay = value;
    render();
  }
}
function regionMap() {
  const selection = { p: regionDraft.map((r) => r.region), s: [] };
  if (regionIndex !== null && !selection.p.includes(regionIndex))
    selection.s.push(regionIndex);
  return atlas(selection, true).replaceAll("cycleMuscle(", "chooseRegion(");
}
function chooseRegion(i) {
  recoveryChanged();
  regionIndex = i;
  $("regionMap").innerHTML = regionMap();
  $("regionName").value = i;
}
function addRegion() {
  const region = Number($("regionName").value);
  regionDraft.push({
    region,
    type: $("regionType").value,
    severity: Number($("severity").value),
    note: $("regionNote").value,
  });
  regionIndex = null;
  $("regionNote").value="";
  updateRegions();
}
function updateRegions() {
  recoveryChanged();
  $("regionMap").innerHTML = regionMap();
  $("regions").innerHTML = regionDraft
    .map(
      (r, i) =>
        "<p>" +
        esc(
          muscles[r.region] +
            " · " +
            r.type +
            " · " +
            r.severity +
            "/10 · " +
            r.note,
        ) +
        " " +
        action("Wis", "regionDraft.splice(" + i + ",1);updateRegions()") +
        "</p>",
    )
    .join("");
}
function recoveryPanel() {
  const r = db.recovery.find((x) => x.date === recoveryDay);
  regionDraft = structuredClone(r?.regions || []);
  regionIndex = null;
  return (
    "<article><h2>Herstelcheck</h2>" +
    '<form novalidate onsubmit="saveRecovery(event)" oninput="recoveryChanged()">' +
    '<div id="recoveryStatus" class="save-state" data-state="'+(r?'saved':'empty')+'">'+recoveryStatus(r)+'</div>' +
    field(
      'Slaap · <b id="hours">' + (r?.sleep ?? 8) + " uur</b>",
      '<input name="sleep" type="range" min="0" max="12" step=".5" value="' +
        (r?.sleep ?? 8) +
        '" oninput="hours.textContent=this.value+\' uur\'">',
    ) +
    [
      ["Uitgerust wakker", "Nauwelijks", "Helemaal"],
      ["Energie", "Weinig", "Veel"],
      ["Spierpijn", "Geen", "Veel"],
      ["Stress", "Geen", "Veel"],
    ]
      .map(
        ([n, lo, hi], i) =>
          "<h3>" +
          n +
          '</h3><div class="scores">' +
          [1, 2, 3, 4, 5]
            .map(
              (v) =>
                '<label><input required type="radio" name="s' +
                i +
                '" value="' +
                v +
                '" ' +
                (r?.scores[i] === v ? "checked" : "") +
                "><span>" +
                v +
                "</span></label>",
            )
            .join("") +
          "</div><small>" +
          lo +
          " (1) · " +
          hi +
          " (5)</small>",
      )
      .join("") +
    '<details><summary>Klachten en notities</summary><div id="regionMap">' +
    regionMap() +
    '</div><select id="regionName" onchange="chooseRegion(+this.value)">' +
    muscles
      .map((m, i) => '<option value="' + i + '">' + m + "</option>")
      .join("") +
    '</select><select id="regionType">' +
    opts(["Spierpijn", "Pijn", "Blessure"]) +
    "</select>" +
    field(
      "Ernst 1–10",
      '<input id="severity" type="range" min="1" max="10" value="3" oninput="this.nextElementSibling.value=this.value"><output>3</output>',
    ) +
    field("Notitie per regio", '<input id="regionNote">') +
    action("Regio toevoegen", "addRegion()") +
    '<div id="regions">' +
    regionDraft
      .map(
        (r, i) =>
          "<p>" +
          esc(
            muscles[r.region] +
              " · " +
              r.type +
              " · " +
              r.severity +
              "/10 · " +
              r.note,
          ) +
          action("Wis", "regionDraft.splice(" + i + ",1);updateRegions()") +
          "</p>",
      )
      .join("") +
    "</div>" +
    field(
      "Algemene notitie",
      '<textarea name="note">' + esc(r?.note) + "</textarea>",
    ) +
    '</details><button class="primary">Herstel opslaan</button><div id="recoveryResult" role="status" class="save-state" data-state="'+(r?'saved':'empty')+'">'+recoveryStatus(r)+'</div></form></article>'
  );
}
function recoveryStatus(record) {
  if (!record) return "Nog geen herstelcheck opgeslagen voor deze dag.";
  const time = record.savedAt ? new Date(record.savedAt).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"}) : "";
  const day = new Date(record.date+"T12:00").toLocaleDateString("nl-NL",{day:"numeric",month:"long"});
  return "<strong>✓ Herstel opgeslagen</strong><small>"+esc(day+(time?" om "+time:""))+" · Op dit apparaat</small>";
}
function recoveryMessage(message, state="pending") {
  for (const id of ["recoveryResult","recoveryStatus"]) {
    $(id).dataset.state=state;
    $(id).textContent=message;
  }
}
function recoveryChanged() { if ($("savedToast")) $("savedToast").hidden=true; recoveryMessage("Nog niet opgeslagen · Tik op Herstel opslaan."); }
let savedToastTimer;
function confirmRecoverySave() {
  let toast=$("savedToast");
  if (!toast) {
    toast=document.createElement("div");
    toast.id="savedToast";
    toast.setAttribute("role","status");
    document.body.append(toast);
  }
  toast.textContent="✓ Herstel opgeslagen op dit apparaat";
  toast.hidden=false;
  clearTimeout(savedToastTimer);
  savedToastTimer=setTimeout(()=>toast.hidden=true,4500);
}
function saveRecovery(ev) {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const labels=["Uitgerust wakker","Energie","Spierpijn","Stress"];
  const missing=labels.filter((_,i)=>!f.has("s"+i));
  if (missing.length) {
    recoveryMessage("Kies nog een score voor " + missing.join(", ") + ". Je invoer blijft staan.");
    return;
  }
  if (regionIndex !== null || $("regionNote").value.trim()) addRegion();
  const previous=db.recovery;
  db.recovery = previous.filter((x) => x.date !== recoveryDay);
  db.recovery.push({
    date: recoveryDay,
    savedAt: new Date().toISOString(),
    sleep: +f.get("sleep"),
    scores: [0, 1, 2, 3].map((i) => +f.get("s" + i)),
    regions: regionDraft,
    note: f.get("note"),
  });
  try { save(); } catch {
    db.recovery=previous;
    recoveryMessage("Opslaan op dit apparaat is mislukt. Controleer de vrije browseropslag en probeer opnieuw.");
    return;
  }
  render();
  confirmRecoverySave();
}
home = function () {
  const day = recoveryDay, start = monday(day), now=today();
  const format=(d,options)=>new Date(d+"T12:00").toLocaleDateString("nl-NL",options);
  const title=day===now?"Vandaag":format(day,{weekday:"long"});
  return (
    '<div class="day-heading"><div><h1>'+title+'</h1><small>'+format(day,{day:"numeric",month:"long",year:"numeric"})+'</small></div><div class="week-controls">'+
    '<button aria-label="Vorige week" onclick="chooseDay(shift(recoveryDay,-7))">‹</button>'+
    '<button aria-label="Volgende week" '+(start===monday(now)?'disabled':'')+' onclick="chooseDay(shift(recoveryDay,7)>today()?today():shift(recoveryDay,7))">›</button></div></div>'+
    '<div class="day-strip" role="group" aria-label="Kies een dag">'+
    Array.from({length:7},(_,i)=>{
      const d=shift(start,i), planned=db.events.some(e=>e.date===d&&!e.skipped);
      return '<button aria-label="'+format(d,{weekday:"long",day:"numeric",month:"long"})+(planned?', training gepland':'')+'" aria-pressed="'+(d===day)+'" '+(d===now?'aria-current="date" ':'')+(d>now?'disabled ':'')+'onclick="chooseDay(&quot;'+d+'&quot;)">'+
        ['Ma','Di','Wo','Do','Vr','Za','Zo'][i]+'<strong>'+Number(d.slice(-2))+'</strong><i class="'+(planned?'planned':'')+'"></i></button>';
    }).join("") +
    "</div><article><h2>Jouw training</h2>" +
    db.events
      .filter((e) => e.date === day && !e.skipped)
      .map((e) => "<p>" + esc(e.time + " · " + e.name) + "</p>")
      .join("") +
    action(
      db.active ? "Training hervatten" : "Naar training",
      "go('Training')",
      true,
    ) +
    "<p>Actieve blokken · " +
    esc(
      db.plans
        .filter((p) => !p.archived)
        .map((p) => p.name)
        .join(", ") || "Geen",
    ) +
    "</p></article>" +
    homeCoaching() +
    recoveryPanel() +
    '<article><h2>Opslag en meldingen</h2><div id="cloudPanel">' +
    (typeof accountPanel === "function" ? accountPanel() : "") +
    "</div></article>"
  );
};
function addDates(ev) {
  ev.preventDefault();
  const f = Object.fromEntries(new FormData(ev.target));
  const series = uid();
  for (let i = 0; i < Number(f.weeks); i++)
    db.events.push({
      id: uid(),
      series,
      name: f.name,
      time: f.time,
      date: shift(f.date, i * 7),
      duration: Number(f.duration),
    });
  calendarMonday=monday(f.date);
  save();
  render();
}
function eventCard(e) {
  const i = db.events.indexOf(e);
  const past = new Date(e.date + "T" + e.time).getTime() < Date.now();
  return (
    "<article><h3>" +
    esc(e.name) +
    "</h3><p>" +
    esc(
      e.date +
        " · " +
        e.time +
        " · " +
        e.duration +
        " min" +
        (e.skipped ? " · Overgeslagen" : ""),
    ) +
    "</p>" +
    (!past
      ? '<details><summary>Planning wijzigen</summary><form onsubmit="editEvent(event,' +
        i +
        ')">' +
        field(
          "Datum",
          '<input required type="date" name="date" min="' +
            today() +
            '" value="' +
            esc(e.date) +
            '">',
        ) +
        field(
          "Tijd",
          '<input required type="time" name="time" value="' +
            esc(e.time) +
            '">',
        ) +
        field("Duur", num("duration", e.duration, 1, 1440)) +
        field(
          "Bereik",
          '<select name="scope">' +
            opts(["Deze sessie", "Tijdelijk", "Deze en volgende"]) +
            "</select>",
        ) +
        field("Aantal weken bij tijdelijk", num("weeks", 2, 1, 52)) +
        "<button>Wijzig</button></form>" +
        action(
          e.skipped ? "Herstel sessie" : "Overslaan",
          "db.events[" +
            i +
            "].skipped=!db.events[" +
            i +
            "].skipped;save();render()",
        ) +
        "</details>"
      : "") +
    (!e.skipped && e.name !== "Eigen fitness"
      ? "<details><summary>" +
        (e.actualDuration
          ? "Sportbelasting · " + e.actualDuration * e.rpe
          : "Deelname registreren") +
        '</summary><form onsubmit="logSport(event,' +
        i +
        ')">' +
        field(
          "Werkelijke start",
          '<input required type="datetime-local" name="actualStart" value="' +
            esc(e.actualStart || e.date + "T" + e.time) +
            '">',
        ) +
        field(
          "Werkelijke minuten",
          num("actualDuration", e.actualDuration ?? e.duration, 1, 1440),
        ) +
        field("Sessie-RPE", num("rpe", e.rpe ?? "", 1, 10, 0.5)) +
        (e.name === "Personal training"
          ? field(
              "Spiergroepen",
              '<input name="groups" value="' + esc(e.groups || "") + '">',
            )
          : "") +
        field(
          "Notitie",
          '<textarea name="note">' + esc(e.note || "") + "</textarea>",
        ) +
        "<button>Deelname opslaan</button></form></details>"
      : "") +
    "</article>"
  );
}
function editEvent(ev, i) {
  ev.preventDefault();
  const e = db.events[i],
    f = Object.fromEntries(new FormData(ev.target));
  const from = e.date,
    until = shift(from, 7 * Number(f.weeks));
  const delta = Math.round((Date.parse(f.date) - Date.parse(from)) / 86400000);
  const affected = db.events
    .filter(
      (x) =>
        x === e ||
        (e.series &&
          e.series === x.series &&
          x.date >= from &&
          ((f.scope === "Tijdelijk" && x.date < until) ||
            f.scope === "Deze en volgende")),
    )
    .filter((x) => new Date(x.date + "T" + x.time) >= new Date());
  if (
    affected.some(
      (x) => new Date(shift(x.date, delta) + "T" + f.time) < new Date(),
    )
  )
    return alert("Kies een tijd in de toekomst.");
  affected.forEach((x) =>
    Object.assign(x, {
      date: shift(x.date, delta),
      time: f.time,
      duration: +f.duration,
    }),
  );
  save();
  render();
}
function logSport(ev, i) {
  ev.preventDefault();
  let f = Object.fromEntries(new FormData(ev.target));
  if (new Date(f.actualStart) > new Date())
    return alert("De werkelijke start ligt in de toekomst.");
  Object.assign(db.events[i], f, {
    actualDuration: +f.actualDuration,
    rpe: +f.rpe,
  });
  save();
  render();
}
function suggestSlot(ev) {
  ev.preventDefault();
  const f = Object.fromEntries(new FormData(ev.target));
  const candidates = Array.from({ length: 7 }, (_, i) =>
    shift(today(), i),
  ).filter((d) => f["day" + new Date(d + "T12:00").getDay()]);
  const min = +f.minutes;
  const possible = candidates.filter((d) => {
    const t = +new Date(d + "T" + f.time);
    return (
      t > Date.now() &&
      !db.events.some((e) => {
        const start = +new Date(e.date + "T" + e.time);
        return (
          !e.skipped &&
          t < start + e.duration * 60000 &&
          t + min * 60000 > start
        );
      })
    );
  });
  const score = (d) => {
    const r = db.recovery.find((x) => x.date === d);
    return (
      db.events
        .filter((e) => !e.skipped && [d, shift(d, -1)].includes(e.date))
        .reduce(
          (n, e) => n + (e.actualDuration || e.duration) * (e.rpe || 1),
          0,
        ) + (r ? (5 - r.scores[1] + r.scores[2]) * 30 : 0)
    );
  };
  possible.sort((a, b) => score(a) - score(b));
  if (!possible.length) {
    $("proposal").textContent =
      "Geen vrij moment gevonden. Je kunt deze week overslaan.";
    return;
  }
  const d = possible[0];
  $("proposal").textContent = d + " · " + f.time + " · " + min + " minuten ";
  const b = document.createElement("button");
  b.textContent = "Inplannen";
  b.onclick = () => {
    db.events.push({
      id: uid(),
      date: d,
      time: f.time,
      duration: min,
      name: "Eigen fitness",
    });
    save();
    render();
  };
  $("proposal").append(b);
}
agenda = function () {
  return (
    weekCalendar() + '<dialog id="sessionPlanner"><button class="cal-close" onclick="sessionPlanner.close()" aria-label="Sluiten">×</button><article><details open><summary>Sessie plannen</summary><form onsubmit="addDates(event)">' +
    field(
      "Activiteit",
      '<select name="name">' +
        opts(["Eigen fitness", "Personal training", "Waterpolo", "Wedstrijd"]) +
        "</select>",
    ) +
    field(
      "Startdatum",
      '<input required type="date" name="date" min="' +
        today() +
        '" value="' +
        today() +
        '">',
    ) +
    field("Tijd", '<input required type="time" name="time">') +
    '<div class="row">' +
    field("Minuten", num("duration", 60, 1, 1440)) +
    field("Aantal weken", num("weeks", 1, 1, 52)) +
    '</div><button class="primary">Inplannen</button></form></details></article><article><details><summary>Moment voor eigen fitness vinden</summary><form onsubmit="suggestSlot(event)"><p>Beschikbare dagen deze komende zeven dagen</p>' +
    ["Zo", "Ma", "Di", "Wo", "Do", "Vr", "Za"]
      .map(
        (d, i) =>
          '<label style="display:inline-block"><input type="checkbox" name="day' +
          i +
          '" ' +
          ([0, 1, 6].includes(i) ? "checked" : "") +
          ">" +
          d +
          "</label>",
      )
      .join("") +
    field("Beschikbare starttijd", '<input required type="time" name="time">') +
    field("Minuten", num("minutes", 60, 1, 1440)) +
    '<button>Zoek moment</button></form><p id="proposal"></p></details></article></dialog><details class="allSessions"><summary>Alle sessies</summary>' +
    db.events
      .slice()
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .map(eventCard)
      .join("") + "</details>"
  );
};
let reportPlan = "",
  progressExercise = "",
  sportFilter = "",
  metric = "Gewicht",
  seriesIndex = 0;
const metrics = [
  "Gewicht",
  "Reps",
  "Volume",
  "RPE",
  "Geschatte 1RM",
  "Sportbelasting",
  "Slaap",
  "Energie",
  "Spierpijn",
  "Stress",
  "Lichaamsgewicht",
];
function inBlock() {
  return db.logs.filter((l) => !reportPlan || l.plan === reportPlan);
}
function selectedSeries() {
  const groups = new Map();
  for (const l of inBlock())
    l.items.forEach((it, i) => {
      if (it.id !== progressExercise || !it.rows.length) return;
      const sig = signature(l.items, i);
      if (!groups.has(sig))
        groups.set(sig, {
          label:
            (it.method || "Standaard") +
            (it.group
              ? " · " +
                l.items
                  .filter((x) => x.group === it.group)
                  .map((x) => ex(x.id).name)
                  .join(" → ")
              : ""),
          points: [],
        });
      groups.get(sig).points.push([l.date, it]);
    });
  return [...groups.values()];
}
function chartPoints() {
  const p = db.plans.find((p) => p.id === reportPlan);
  const dates = inBlock()
    .map((l) => l.date)
    .sort();
  const start = p?.start || dates[0],
    end = p?.start ? shift(start, 7 * p.weeks - 1) : dates.at(-1);
  const range = (x) => !reportPlan || (x.date >= start && x.date <= end);
  if (metric === "Lichaamsgewicht")
    return (db.weight || []).filter(range).map((x) => [x.date, x.kg]);
  if (metric === "Sportbelasting")
    return db.events
      .filter(
        (x) =>
          range(x) &&
          !x.skipped &&
          x.actualDuration &&
          (!sportFilter || x.name === sportFilter),
      )
      .map((x) => [x.date, x.actualDuration * x.rpe]);
  if (["Energie", "Spierpijn", "Stress", "Slaap"].includes(metric))
    return db.recovery
      .filter(range)
      .map((x) => [
        x.date,
        metric === "Slaap"
          ? x.sleep
          : x.scores[["", "Energie", "Spierpijn", "Stress"].indexOf(metric)],
      ]);
  return (selectedSeries()[seriesIndex]?.points || []).flatMap(([date, it]) => {
    let rows = it.rows.filter(validRow);
    if (metric === "Geschatte 1RM") rows = rows.filter((r) => r.reps <= 10);
    if (!rows.length) return [];
    const values = rows.map((r) =>
      metric === "Gewicht"
        ? +r.kg
        : metric === "Reps"
          ? +r.reps
          : metric === "RPE"
            ? +r.rpe
            : metric === "Volume"
              ? r.kg * r.reps
              : r.kg * (1 + r.reps / 30),
    );
    return [
      [
        date,
        metric === "Volume"
          ? values.reduce((a, b) => a + b, 0)
          : Math.max(...values),
      ],
    ];
  });
}
function chart(points) {
  points.sort((a, b) => a[0].localeCompare(b[0]));
  if (!points.length) return "<p>Nog geen registraties voor deze selectie.</p>";
  const max = Math.max(1, ...points.map((x) => +x[1]));
  const coords = points.map((x, i) => [
    8 + (i * 304) / Math.max(1, points.length - 1),
    95 - (85 * x[1]) / max,
  ]);
  return (
    '<svg class="chart" viewBox="0 0 320 104" role="img" aria-label="' +
    esc(metric) +
    ' per registratie"><polyline fill="none" stroke="#639632" stroke-width="3" points="' +
    coords.map((x) => x.join(",")).join(" ") +
    '"/>' +
    coords
      .map(
        ([x, y]) =>
          '<circle r="3" fill="#639632" cx="' + x + '" cy="' + y + '"/>',
      )
      .join("") +
    "</svg><details><summary>Waarden · laatste " +
    Number(points.at(-1)[1].toFixed(1)) +
    "</summary>" +
    points
      .map(([d, v]) => "<p>" + esc(d) + " · " + Number(v.toFixed(1)) + "</p>")
      .join("") +
    "</details>"
  );
}
function logHtml(l, editable) {
  return (
    "<article><h2>" +
    esc(l.name) +
    "</h2><p>" +
    esc(l.date) +
    " · " +
    esc(l.duration ?? "—") +
    " minuten</p>" +
    l.items
      .map(
        (it, i) =>
          "<h3>" +
          esc(
            (it.group
              ? it.group +
                (l.items.slice(0, i).filter((x) => x.group === it.group)
                  .length +
                  1) +
                " · "
              : "") + ex(it.id).name,
          ) +
          "</h3><small>" +
          esc(it.method || "Standaard") +
          (it.skipped ? " · overgeslagen" : "") +
          "</small>" +
          (it.warm || [])
            .map(
              (w) =>
                "<p>Warming-up · " +
                esc(w.kg) +
                " kg × " +
                esc(w.reps) +
                "</p>",
            )
            .join("") +
          it.rows
            .map(
              (r, j) =>
                "<p>" +
                esc(setLabel(it, j)) +
                " · " +
                esc(r.kg) +
                " kg × " +
                esc(r.reps) +
                " · RPE " +
                esc(r.rpe) +
                (editable
                  ? " " +
                    action(
                      "Corrigeer",
                      "correctSet(" +
                        db.logs.indexOf(l) +
                        "," +
                        i +
                        "," +
                        j +
                        ")",
                    )
                  : "") +
                "</p>",
            )
            .join(""),
      )
      .join("") +
    "</article>"
  );
}
function correctSet(l, i, j) {
  const row = db.logs[l].items[i].rows[j];
  const v = prompt(
    "Gewicht / reps / RPE",
    row.kg + " / " + row.reps + " / " + row.rpe,
  );
  if (v === null) return;
  const a = v.split("/").map((s) => s.trim().replace(",", "."));
  const r = { kg: +a[0], reps: +a[1], rpe: +a[2] };
  if (a.length !== 3 || a.includes("") || !validRow(r) || (r.rpe * 2) % 1)
    return alert("Controleer de drie waarden.");
  Object.assign(row, r);
  save();
  render();
}
function makeReport() {
  const logs = inBlock();
  const ds = logs.map((l) => l.date).sort(),
    p = db.plans.find((p) => p.id === reportPlan),
    start = p?.start || ds[0],
    end = p?.start ? shift(start, 7 * p.weeks - 1) : ds.at(-1);
  const within = (x) => !reportPlan || (x.date >= start && x.date <= end);
  const sets = logs.flatMap((l) => l.items.flatMap((it) => it.rows));
  const grouped = new Map();
  for (const l of logs)
    l.items.forEach((it, i) => {
      if (!it.rows.length) return;
      const k = signature(l.items, i);
      const g = grouped.get(k) || { it, values: [] };
      g.values.push(Math.max(...it.rows.map((r) => +r.kg)));
      grouped.set(k, g);
    });
  $("report").innerHTML =
    "<h1>Gym Coach · " +
    esc(p?.name || logs[0]?.name || "Trainingsrapport") +
    "</h1><p>" +
    esc(start || "") +
    " – " +
    esc(end || "") +
    "</p><p>" +
    logs.length +
    " trainingen · " +
    sets.length +
    " werksets · " +
    sets.reduce((a, r) => a + r.reps * r.kg, 0) +
    " kg totaalvolume</p><h2>Progressie per oefening</h2>" +
    [...grouped.values()]
      .map(
        ({ it, values }) =>
          "<p>" +
          esc(
            ex(it.id).name +
              " · " +
              (it.method || "Standaard") +
              " · " +
              (it.group || "individueel"),
          ) +
          " · zwaarste set per sessie (kg) " +
          values.join(" → ") +
          "</p>",
      )
      .join("") +
    logs.map((l) => logHtml(l, false)).join("") +
    "<h2>Herstel</h2>" +
    db.recovery
      .filter(within)
      .map(
        (r) =>
          "<p>" +
          esc(r.date) +
          " · slaap " +
          esc(r.sleep) +
          " uur · uitgerust / energie / spierpijn / stress " +
          esc(r.scores.join(" / ")) +
          " · " +
          esc(r.note) +
          " " +
          esc(
            (r.regions || [])
              .map(
                (a) =>
                  muscles[a.region] +
                  " " +
                  a.type +
                  " " +
                  a.severity +
                  "/10 " +
                  a.note,
              )
              .join(", "),
          ) +
          "</p>",
      )
      .join("") +
    "<h2>Sportbelasting</h2>" +
    db.events
      .filter((e) => within(e) && e.actualDuration && !e.skipped)
      .map(
        (e) =>
          "<p>" +
          esc(
            e.date +
              " · " +
              e.name +
              " · " +
              e.actualDuration +
              " min × " +
              e.rpe +
              " = " +
              e.actualDuration * e.rpe +
              " · " +
              (e.note || ""),
          ) +
          "</p>",
      )
      .join("");
  document.body.classList.add("printing");
  print();
}
window.addEventListener("afterprint", () =>
  document.body.classList.remove("printing"),
);
function addWeight(ev) {
  ev.preventDefault();
  const f = Object.fromEntries(new FormData(ev.target));
  db.weight = (db.weight || []).filter((x) => x.date !== f.date);
  db.weight.push({ date: f.date, kg: +f.kg });
  save();
  render();
}
progress = function () {
  progressExercise ||= db.logs.at(-1)?.items[0]?.id || db.ex[0].id;
  const planNames = new Map([
    ...db.logs.map((l) => [l.plan, l.name]),
    ...db.plans.map((p) => [p.id, p.name]),
  ]);
  const week = monday(today()),
    sessions = db.logs.filter((l) => l.date >= week && l.date <= today());
  const sports = db.events.filter(
    (e) =>
      !e.skipped && e.actualDuration && e.date >= week && e.date <= today(),
  );
  return (
    "<h1>Progressie</h1><article><h2>Deze week</h2><p>" +
    sessions.length +
    " fitness · " +
    sports.length +
    " sportsessies · " +
    sports.reduce((n, e) => n + e.actualDuration * e.rpe, 0) +
    " sportbelasting</p></article>" +
    field(
      "Trainingsblok",
      '<select onchange="reportPlan=this.value;seriesIndex=0;render()"><option value="">Alle blokken</option>' +
        [...planNames]
          .map(
            ([id, n]) =>
              '<option value="' +
              esc(id) +
              '" ' +
              (reportPlan === id ? "selected" : "") +
              ">" +
              esc(n) +
              "</option>",
          )
          .join("") +
        "</select>",
    ) +
    action("Blokrapport / PDF", "makeReport()") +
    "<article><h2>Trend</h2>" +
    field(
      "Meting",
      '<select onchange="metric=this.value;render()">' +
        opts(metrics, metric) +
        "</select>",
    ) +
    (metrics.indexOf(metric) < 5
      ? field(
          "Oefening",
          '<select onchange="progressExercise=this.value;seriesIndex=0;render()">' +
            db.ex
              .map(
                (e) =>
                  '<option value="' +
                  esc(e.id) +
                  '" ' +
                  (e.id === progressExercise ? "selected" : "") +
                  ">" +
                  esc(e.name) +
                  "</option>",
              )
              .join("") +
            "</select>",
        ) +
        field(
          "Methode en volgorde",
          '<select onchange="seriesIndex=+this.value;render()">' +
            selectedSeries()
              .map(
                (g, i) =>
                  '<option value="' +
                  i +
                  '" ' +
                  (i === seriesIndex ? "selected" : "") +
                  ">" +
                  esc(g.label) +
                  "</option>",
              )
              .join("") +
            "</select>",
        )
      : "") +
    (metric === "Sportbelasting"
      ? field(
          "Sport",
          '<select onchange="sportFilter=this.value;render()"><option value="">Alle sporten</option>' +
            opts(["Personal training", "Wedstrijd", "Waterpolo"], sportFilter) +
            "</select>",
        )
      : "") +
    chart(chartPoints()) +
    '</article><article><details><summary>Lichaamsgewicht registreren</summary><form onsubmit="addWeight(event)">' +
    field(
      "Datum",
      '<input required type="date" name="date" value="' + today() + '">',
    ) +
    field("Kg", num("kg", "", 1, 500, 0.1)) +
    "<button>Opslaan</button></form></details></article>" +
    inBlock()
      .slice()
      .reverse()
      .map((l) => logHtml(l, true))
      .join("") +
    '<div id="report" class="report" hidden></div>'
  );
};

function homeCoaching() {
  const r = db.recovery.find((x) => x.date === today());
  const high = db.events.some(
    (e) =>
      !e.skipped &&
      [today(), shift(today(), -1)].includes(e.date) &&
      e.actualDuration * e.rpe >= 400,
  );
  const recent = db.events.filter(
    (e) =>
      e.name === "Eigen fitness" &&
      !e.skipped &&
      !e.reviewed &&
      e.date < today() &&
      e.date >= shift(today(), -7) &&
      !db.logs.some((l) => l.date === e.date),
  );
  let message = r?.regions?.some((x) => x.type !== "Spierpijn")
    ? "Je hebt pijn of een blessure genoteerd. Vermijd een belastingverhoging voor de betrokken regio."
    : high
      ? "Je hebt recent een zware sportsessie geregistreerd. Kijk bij je warming-up hoe de belasting voelt."
      : r && (r.scores[1] <= 2 || r.scores[3] >= 4)
        ? "Je energie is laag of je stress is hoog. Houd ruimte om de training lichter te maken."
        : "";
  if (!message && !recent.length) return "";
  return (
    "<article><h2>Coachadvies</h2>" +
    esc(message) +
    recent
      .map(
        (e) =>
          "<p>Voor " +
          esc(e.date) +
          " staat een fitnessmoment zonder log. Wil je een nieuw moment kiezen?</p>" +
          action("Bekijk agenda", "go('Agenda')") +
          action(
            "Laat voorbijgaan",
            "db.events[" +
              db.events.indexOf(e) +
              "].reviewed=true;save();render()",
          ),
      )
      .join("") +
    "</article>"
  );
}
let calendarMonday=monday(today());
const calendarColors={"Eigen fitness":"#c3e87b","Personal training":"#eec278",Waterpolo:"#8dd4e8",Wedstrijd:"#dfade9"};
function moveCalendar(date){calendarMonday=monday(date);render()}
function openPlanner(date,time){
 const dialog=$("sessionPlanner"), form=dialog.querySelector("form");
 form.elements.date.value=date<today()?today():date;
 form.elements.time.value=time||"";
 dialog.showModal();
}
function eventDialog(index){
 const dialog=$("calendarDetail");
 dialog.querySelector(".details-content").innerHTML=eventCard(db.events[index]);
 dialog.showModal();
}
function calendarColumn(date){
 const pieces=[];
 db.events.forEach((e,index)=>{
   if(e.skipped || (e.date!==date && e.date!==shift(date,-1)))return;
   const [h,m]=e.time.split(":").map(Number);
   const from=h*60+m+(e.date===date?0:-1440);
   const start=Math.max(0,from),end=Math.min(1440,from+Number(e.duration));
   if(end>start)pieces.push({start,end,index,e});
 });
 pieces.sort((a,b)=>a.start-b.start||b.end-a.end);
 let cluster=[],lanes=[],end=0;
 function finishCluster(){for(const p of cluster)p.count=lanes.length;cluster=[];lanes=[]}
 for(const p of pieces){
   if(p.start>=end){finishCluster();end=0}
   let lane=lanes.findIndex(t=>t<=p.start);if(lane<0)lane=lanes.length;
   lanes[lane]=p.end;p.lane=lane;cluster.push(p);end=Math.max(end,p.end);
 }
 finishCluster();
 const blocks=pieces.map(p=>{
   const label=p.e.name+" · "+p.e.time+" · "+p.e.duration+" min";
   return '<button class="calendar-event" style="--top:'+p.start/14.4+'%;--height:'+(p.end-p.start)/14.4+'%;--left:'+100*p.lane/p.count+'%;--width:'+100/p.count+'%;--event:'+(calendarColors[p.e.name]||"#bacbe3")+'" onclick="eventDialog('+p.index+')" aria-label="'+esc(label)+'"><b>'+esc(p.e.name)+'</b><small>'+esc(p.e.time)+'</small></button>';
 }).join("");
 const now=new Date();
 const line=date===today()?'<i class="current-hour" style="top:'+(now.getHours()*60+now.getMinutes())/14.4+'%"></i>':'';
 return '<div class="calendar-column'+(date===today()?' today-column':'')+'">'+blocks+line+'</div>';
}
function weekCalendar(){
 const days=Array.from({length:7},(_,i)=>shift(calendarMonday,i));
 const fmt=(day,opts)=>new Date(day+"T12:00").toLocaleDateString("nl-NL",opts);
 const range=fmt(days[0],{day:"numeric",month:"short"})+" – "+fmt(days[6],{day:"numeric",month:"short",year:"numeric"});
 requestAnimationFrame(sizeCalendar);
 return '<h1>Agenda</h1><div class="calendar-bar"><strong>'+range+'</strong><div>'+action("‹","moveCalendar(shift(calendarMonday,-7))")+action("Vandaag","moveCalendar(today())")+action("›","moveCalendar(shift(calendarMonday,7))")+'</div></div><div class="calendar-days"><span></span>'+days.map((d,i)=>'<button onclick="showCalendarDay('+i+')" aria-label="Sessies op '+fmt(d,{weekday:"long",day:"numeric",month:"long"})+'" '+(d===today()?'aria-current="date"':'')+'>'+['ma','di','wo','do','vr','za','zo'][i]+'<strong>'+Number(d.slice(-2))+'</strong></button>').join("")+'</div><div id="weekHours" class="calendar-scroll"><div class="calendar-grid"><div class="hour-axis">'+Array.from({length:8},(_,h)=>'<small>'+String(h*3).padStart(2,'0')+':00</small>').join('')+'</div>'+days.map(calendarColumn).join("")+'</div><small class="calendar-end">24:00</small></div><div class="calendar-add">'+action("+ Sessie","openPlanner(calendarMonday>today()?calendarMonday:today())",true)+'</div><dialog id="calendarDetail"><button class="cal-close" onclick="calendarDetail.close()" aria-label="Sluiten">×</button><div class="details-content"></div></dialog>';
}

function sizeCalendar(){
 const grid=$("weekHours");
 if(!grid)return;
 const available=$("nav").getBoundingClientRect().top-grid.getBoundingClientRect().top-54;
 grid.style.height=Math.max(140,Math.min(820,available))+"px";
}
window.addEventListener("resize",sizeCalendar);
function showCalendarDay(offset){
 const date=shift(calendarMonday,offset);
 const events=db.events.filter(e=>!e.skipped && (e.date===date || (e.date===shift(date,-1) && Number(e.time.slice(0,2))*60+Number(e.time.slice(3))+Number(e.duration)>1440))).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const heading=new Date(date+"T12:00").toLocaleDateString("nl-NL",{weekday:"long",day:"numeric",month:"long"});
 const dialog=$("calendarDetail");
 dialog.querySelector(".details-content").innerHTML="<h2>"+heading+"</h2>"+(events.length?events.map(eventCard).join(""):"<p>Geen sessies gepland.</p>");
 dialog.showModal();
}
