const $ = (id) => document.getElementById(id);
let db = JSON.parse(localStorage.getItem("gymcoach") || "null") || {
  ex: [],
  plans: [],
  logs: [],
  events: [],
  recovery: [],
  active: null,
};
const save = () => {
    localStorage.setItem("gymcoach", JSON.stringify(db));
    window.dispatchEvent(new Event("coachsave"));
  },
  today = () => new Date().toLocaleDateString("sv-SE"),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  uid = () => crypto.randomUUID();
const muscles = [
  "Borst",
  "Triceps",
  "Voorste schouders",
  "Biceps",
  "Buik",
  "Brede rug",
  "Trapezius",
  "Quadriceps",
  "Hamstrings",
  "Billen",
  "Kuiten",
  "Onderarmen",
  "Achterste schouders",
  "Onderrug",
  "Middelste schouders",
];
if (!db.ex.length) {
  db.ex = [
    ["Chest Press", [0], [1, 2]],
    ["Bench Press", [0], [1, 2]],
    ["Lat Pulldown", [5], [3]],
    ["Cable Row", [5, 6], [3]],
    ["Biceps Curl", [3], [11]],
    ["Triceps Extension", [1], []],
    ["Lateral Raise", [14], [6]],
    ["Leg Press", [7, 9], [8]],
    ["Leg Curl", [8], []],
    ["Leg Extension", [7], []],
    ["Hex Bar Deadlift", [7, 9], [8, 13]],
    ["Farmer’s Walk", [11, 6], [4]],
    ["SkiErg", [5, 1], [4]],
    ["Shoulder Press", [2, 14], [1]],
    ["Calf Raise", [10], []],
    ["Romanian Deadlift", [8, 9], [13]],
    ["Sled Push", [7, 9], [10]],
    ["Atlas Stone", [7, 9], [5]],
    ["Yoke Walk", [7, 9], [4]],
    ["Rowing", [5, 7], [3]],
  ].map((x, i) => ({ id: "e" + i, name: x[0], p: x[1], s: x[2] }));
  save();
}
let page = "Home",
  draft = null;
const ex = (id) =>
  db.ex.find((x) => x.id === id) || { name: "Onbekend", p: [], s: [] };
function go(p) {
  page = p;
  draft = null;
  render();
}
function render() {
  $("nav").innerHTML = [
    "Home",
    "Training",
    "Agenda",
    "Progressie",
    "Bibliotheek",
  ]
    .map(
      (p) =>
        '<button class="' +
        (p === page ? "active" : "") +
        '" onclick="go(\'' +
        p +
        "')\">" +
        p +
        "</button>",
    )
    .join("");
  $("app").innerHTML = {
    Home: home,
    Training: training,
    Agenda: agenda,
    Progressie: progress,
    Bibliotheek: library,
  }[page]();
}
const muscleShapes = [
  [
    [0, "M48 49 Q36 45 28 51 Q24 55 23 62 L29 72 Q39 78 48 68Z"],
    [2, "M22 48 Q9 48 10 66 L22 72 28 54Z"],
    [3, "M15 72 Q24 72 22 81 Q21 96 13 103 Q8 101 10 92Z"],
    [11, "M8 106 L18 109 11 141 3 139Z"],
    [4, "M39 79 Q43 76 49 77 L49 89 39 90Z"],
    [4, "M39 92 L49 91 49 101 38 102Z"],
    [4, "M38 104 L49 103 49 119 Q42 120 37 114Z"],
    [4, "M29 78 L36 82 35 96 32 111 Q29 103 29 95Z"],
    [
      7,
      "M29 134 Q33 131 39 140 Q42 152 39 169 Q38 182 34 188 Q28 181 27 168 Q23 150 29 134Z",
    ],
    [
      7,
      "M41 140 Q47 142 48 148 L46 181 Q45 192 40 193 Q36 192 37 186 Q43 165 41 140Z",
    ],
    [10, "M30 198 L45 198 42 236 30 239Z"],
    [14, "M10 58 L7 73 13 77 19 67Z"],
  ],
  [
    [6, "M49 40 L26 48 34 70 49 86Z"],
    [5, "M24 64 L34 72 49 90 49 115 30 100Z"],
    [12, "M22 48 Q9 48 10 66 L22 72 28 54Z"],
    [1, "M15 72 Q24 72 22 81 Q21 96 13 103 Q8 101 10 92Z"],
    [11, "M8 106 L18 109 11 141 3 139Z"],
    [13, "M36 105 L49 119 49 134 34 127Z"],
    [9, "M27 130 Q38 124 49 137 L47 155 Q33 162 25 147Z"],
    [8, "M27 155 Q34 160 37 159 L35 177 31 189 Q27 183 27 174Z"],
    [8, "M39 160 L47 156 Q47 175 43 190 L37 193 Q34 182 39 160Z"],
    [10, "M32 197 Q37 195 37 207 L35 226 32 235 Q29 218 30 207Z"],
    [10, "M39 197 Q44 192 45 201 Q45 216 39 227 L37 235 Q36 215 39 197Z"],
    [14, "M10 58 L7 73 13 77 19 67Z"],
  ],
];
function bodyMap(e, edit = false) {
  return (
    '<div style="display:flex;gap:12px;justify-content:center">' +
    muscleShapes
      .map(
        (side, b) =>
          '<div style="width:46%;max-width:180px;text-align:center"><svg width="100" height="254" viewBox="0 0 100 254" role="' +
          (edit ? "group" : "img") +
          '" aria-label="' +
          (b ? "Achterkant" : "Voorkant") +
          '"><g fill="#c4c9c7"><ellipse cx="50" cy="20" rx="13" ry="17"/><path d="M43 35 L57 35 61 43 78 47 89 65 93 105 99 141 89 149 79 110 75 82 73 113 77 145 70 193 70 237 76 249 57 249 50 193 43 249 24 249 30 237 30 193 23 145 27 113 25 82 21 110 11 149 1 141 7 105 11 65 22 47 39 43Z"/></g>' +
          [false, true]
            .map(
              (mirror) =>
                "<g " +
                (mirror ? 'transform="translate(100 0) scale(-1 1)"' : "") +
                ">" +
                side
                  .map(
                    ([i, d]) =>
                      '<path class="muscle" data-muscle="' +
                      i +
                      '" d="' +
                      d +
                      '" fill="' +
                      (e.p.includes(i)
                        ? "#19752d"
                        : e.s.includes(i)
                          ? "#91ce8a"
                          : "#c4c9c7") +
                      '" ' +
                      (edit
                        ? 'onclick="cycleMuscle(' +
                          i +
                          ')" tabindex="0" role="button" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();cycleMuscle(' +
                          i +
                          ')}"'
                        : "") +
                      "><title>" +
                      muscles[i] +
                      "</title></path>",
                  )
                  .join("") +
                "</g>",
            )
            .join("") +
          "</svg><small>" +
          (b ? "Achterkant" : "Voorkant") +
          "</small></div>",
      )
      .join("") +
    '</div><p><span class="pill">Primair</span><span class="pill secondary">Secundair</span></p>'
  );
}
function cycleMuscle(i) {
  let s = document.querySelector("[name=m" + i + "]");
  if (!s) return;
  s.value = s.value === "" ? "p" : s.value === "p" ? "s" : "";
  refreshMuscles();
}
function refreshMuscles() {
  let e = { p: [], s: [] };
  muscles.forEach((_, i) => {
    let v = document.querySelector("[name=m" + i + "]")?.value;
    if (v) e[v].push(i);
  });
  $("editmap").innerHTML = bodyMap(e, true);
}

let home, training, library, agenda, progress;
let timer = 0,
  focus = -1;
function savePlan() {
  const index = db.plans.findIndex((p) => p.id === draft.id);
  if (index < 0) db.plans.push(draft);
  else db.plans[index] = draft;
  save();
  draft = null;
  render();
}
setInterval(() => {
  const seconds = Math.max(0, Math.ceil((timer - Date.now()) / 1000));
  if ($("clock"))
    $("clock").textContent =
      Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  if (timer && seconds === 0) {
    timer = 0;
    if (db.active) delete db.active.timer;
    navigator.vibrate?.(300);
  }
}, 500);
