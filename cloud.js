"use strict";
const backend = "https://klkpqalficxxdosttgzr.supabase.co";
const publicKey = "sb_publishable_NlrZOFlvY8dh2e4BHytTZA_uCH5M7hD";
const appUrl = new URL("./", location.href).href;
let session = JSON.parse(localStorage.getItem("coach-account") || "null");
let cloudMessage = "",
  conflict = null,
  syncTimer = 0,
  applying = false;
let preferences = JSON.parse(
  localStorage.getItem("coach-preferences") || "null",
) || {
  fitness: true,
  lead: 30,
  recovery: true,
  time: "08:00",
  sport: true,
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
};
function statusMessage(msg) {
  cloudMessage = msg;
  const n = $("cloudStatus");
  if (n) n.textContent = msg;
}
async function request(path, options = {}) {
  const res = await fetch(backend + path, {
    ...options,
    headers: {
      apikey: publicKey,
      "Content-Type": "application/json",
      ...(session?.access_token
        ? { Authorization: "Bearer " + session.access_token }
        : {}),
      ...options.headers,
    },
  });
  const body = await res.text();
  let result;
  try {
    result = body ? JSON.parse(body) : null;
  } catch {
    result = null;
  }
  if (!res.ok)
    throw Object.assign(
      new Error(
        result?.msg ||
          result?.message ||
          result?.error_description ||
          "Verbinding mislukt (" + res.status + ")",
      ),
      { status: res.status },
    );
  return result;
}
function remember(s) {
  session = s;
  if (s) {
    s.expires_at ||= Math.floor(Date.now() / 1000) + (s.expires_in || 3600);
    localStorage.setItem("coach-account", JSON.stringify(s));
  } else localStorage.removeItem("coach-account");
}
async function validSession() {
  session = JSON.parse(localStorage.getItem("coach-account") || "null");
  if (!session) throw Error("Log eerst in.");
  if (session.expires_at < Date.now() / 1000 + 60)
    remember(
      await request("/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      }),
    );
}
const bytes64 = (a) =>
  btoa(String.fromCharCode(...new Uint8Array(a)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
async function googleLogin() {
  try {
    const settings = await request("/auth/v1/settings");
    if (!settings.external?.google) {
      statusMessage(
        "Google-login wacht op de Google-koppeling. Je kunt hieronder met e-mail inloggen.",
      );
      return;
    }
  } catch (e) {
    statusMessage(e.message);
    return;
  }
  const verifier = bytes64(crypto.getRandomValues(new Uint8Array(48)));
  sessionStorage.setItem("gcVerifier", verifier);
  let url = new URL(backend + "/auth/v1/authorize");
  url.search = new URLSearchParams({
    provider: "google",
    redirect_to: appUrl,
    code_challenge: bytes64(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
    ),
    code_challenge_method: "s256",
  });
  location.assign(url);
}
async function emailLogin(ev) {
  ev.preventDefault();
  const f = Object.fromEntries(new FormData(ev.target));
  try {
    const signup = ev.submitter.value === "signup";
    const s = await request(
      signup
        ? "/auth/v1/signup?redirect_to=" + encodeURIComponent(appUrl)
        : "/auth/v1/token?grant_type=password",
      { method: "POST", body: JSON.stringify(f) },
    );
    if (s?.access_token) {
      remember(s);
      render();
      await sync();
    } else statusMessage("Bevestig je e-mailadres en log daarna hier in.");
  } catch (e) {
    statusMessage(e.message);
  }
}
function backup() {
  const a = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }),
  );
  a.href = url;
  a.download = "Gym-Coach-" + today() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function verifyData(data) {
  if (
    !data ||
    typeof data !== "object" ||
    !["ex", "plans", "logs", "events", "recovery"].every((k) =>
      Array.isArray(data[k]),
    ) ||
    !data.ex.length
  )
    throw Error("Ongeldig back-upbestand.");
  const id = (x) => typeof x === "string" && /^[\w-]{1,120}$/.test(x);
  const numeric = (x) => x !== null && x !== "" && Number.isFinite(Number(x));
  const muscleList = (v) =>
    Array.isArray(v) &&
    v.every((i) => Number.isInteger(i) && i >= 0 && i < muscles.length);
  if (
    !data.ex.every(
      (e) =>
        id(e.id) &&
        typeof e.name === "string" &&
        muscleList(e.p) &&
        muscleList(e.s),
    )
  )
    throw Error("Ongeldige oefeningen.");
  for (const p of [
    ...data.plans,
    ...data.logs,
    ...(data.active ? [data.active] : []),
  ]) {
    if (
      !id(p.id) ||
      !Array.isArray(p.items) ||
      !p.items.every(
        (it) =>
          id(it.id) &&
          ["kg", "sets", "reps", "rest"].every((k) => numeric(it[k])) &&
          (!it.rows ||
            it.rows.every((r) =>
              ["kg", "reps", "rpe"].every((k) => numeric(r[k]) || r[k] === ""),
            )),
      )
    )
      throw Error("Ongeldige trainingsgegevens.");
  }
  for (const r of data.recovery)
    if (
      !numeric(r.sleep) ||
      !Array.isArray(r.scores) ||
      !r.scores.every((n) => Number.isInteger(n) && n >= 1 && n <= 5)
    )
      throw Error("Ongeldige herstelcheck.");
  if (
    !data.events.every(
      (e) =>
        id(e.id) &&
        typeof e.date === "string" &&
        typeof e.time === "string" &&
        numeric(e.duration),
    )
  )
    throw Error("Ongeldige agenda.");
  if (data.version > 2)
    throw Error("Deze gegevens horen bij een nieuwere appversie.");
  return data;
}
function replaceData(value) {
  verifyData(value);
  localStorage.setItem("gymcoach-before-restore", JSON.stringify(db));
  localStorage.setItem("gymcoach", JSON.stringify(value));
  db = value;
  migrate();
  focus = -1;
  timer = db.active?.timer || 0;
  draft = null;
  render();
}
async function restore(file) {
  if (!file) return;
  try {
    const value = verifyData(JSON.parse(await file.text()));
    if (
      confirm(
        "Deze back-up terugzetten? De vorige versie blijft op dit apparaat bewaard.",
      )
    ) {
      replaceData(value);
      save();
    }
  } catch (e) {
    statusMessage(e.message);
  }
}
function restorePrior() {
  try {
    const value = JSON.parse(
      localStorage.getItem("gymcoach-before-restore") ||
        localStorage.getItem("gymcoach-before-v2"),
    );
    if (confirm("Vorige lokale gegevens terugzetten?")) {
      replaceData(value);
      save();
    }
  } catch (e) {
    statusMessage(e.message);
  }
}
function checkpoint() {
  return JSON.parse(
    localStorage.getItem("gc-base-" + session.user.id) || "null",
  );
}
function checkpointWrite(revision, payload) {
  localStorage.setItem(
    "gc-base-" + session.user.id,
    JSON.stringify({ revision, payload }),
  );
}
function hasUserData(value) {
  return (
    value.active ||
    ["plans", "logs", "events", "recovery", "weight"].some(
      (k) => value[k]?.length,
    ) ||
    value.ex.some((e) => !/^e\d+$|^catalog\d+$/.test(e.id))
  );
}
function matches(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
function queueSync() {
  if (applying || !session) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, 900);
}
async function sync() {
  if (!session) return;
  try {
    await navigator.locks.request("gym-coach-cloud", async () => {
      await validSession();
      const local = JSON.parse(localStorage.getItem("gymcoach"));
      const base = checkpoint();
      const remote = (
        await request(
          "/rest/v1/coach_state?select=revision,payload&owner=eq." +
            encodeURIComponent(session.user.id),
        )
      )[0];
      if (remote && matches(remote.payload, local)) {
        checkpointWrite(remote.revision, local);
        conflict = null;
        statusMessage("Gesynchroniseerd");
        return;
      }
      if (remote && remote.revision !== base?.revision) {
        if (
          (base && matches(base.payload, local)) ||
          (!base && !hasUserData(local))
        ) {
          if (!matches(local, JSON.parse(localStorage.getItem("gymcoach")))) {
            queueSync();
            return;
          }
          applying = true;
          try {
            replaceData(remote.payload);
            checkpointWrite(remote.revision, remote.payload);
          } finally {
            applying = false;
          }
          conflict = null;
          statusMessage("Cloudgegevens hersteld");
          return;
        }
        conflict = remote;
        if (page === "Home") render();
        statusMessage(
          "Twee versies gevonden. Kies welke versie je wilt bewaren.",
        );
        return;
      }
      const body = {
        owner: session.user.id,
        revision: (remote?.revision || 0) + 1,
        payload: local,
      };
      const result = await request(
        "/rest/v1/coach_state" +
          (remote
            ? "?owner=eq." +
              encodeURIComponent(session.user.id) +
              "&revision=eq." +
              remote.revision
            : ""),
        {
          method: remote ? "PATCH" : "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(body),
        },
      );
      if (!result?.length) {
        queueSync();
        return;
      }
      checkpointWrite(body.revision, local);
      conflict = null;
      statusMessage("Gesynchroniseerd");
      if (!matches(local, JSON.parse(localStorage.getItem("gymcoach"))))
        queueSync();
    });
  } catch (e) {
    statusMessage(
      navigator.onLine
        ? "Cloud · " + e.message
        : "Offline · wijzigingen staan op dit apparaat",
    );
  }
}
function resolveCloud(useRemote) {
  if (
    !conflict ||
    !confirm(
      "Deze versie gebruiken op je apparaten? De andere versie wordt lokaal als back-up bewaard.",
    )
  )
    return;
  const remote = conflict;
  if (useRemote) replaceData(remote.payload);
  else
    localStorage.setItem(
      "gymcoach-before-restore",
      JSON.stringify(remote.payload),
    );
  checkpointWrite(remote.revision, remote.payload);
  conflict = null;
  render();
  sync();
}
async function pushRegistration() {
  if (!(
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  ))
    throw Error("Deze browser ondersteunt geen Web Push.");
  return navigator.serviceWorker.ready;
}
function readPrefs() {
  return {
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    fitness: $("pushFitness").checked,
    recovery: $("pushRecovery").checked,
    sport: $("pushSport").checked,
    time: $("pushTime").value || "08:00",
    lead: Math.min(1440, Math.max(0, +$("pushLead").value)),
  };
}
async function setupPush(test = false) {
  try {
    const prefs = readPrefs();
    if (!session) throw Error("Log eerst in om dit apparaat te koppelen.");
    if (!("Notification" in window))
      throw Error("Meldingen worden niet ondersteund.");
    if (
      Notification.permission !== "granted" &&
      (await Notification.requestPermission()) !== "granted"
    )
      throw Error("Geef Gym Coach toestemming voor meldingen op dit apparaat.");
    await validSession();
    const reg = await pushRegistration();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      let { publicKey: key } = await request("/functions/v1/reminders");
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(
          atob(key.replaceAll("-", "+").replaceAll("_", "/")),
          (c) => c.charCodeAt(0),
        ),
      });
    }
    await request("/rest/v1/coach_devices?on_conflict=endpoint", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        owner: session.user.id,
        endpoint: sub.endpoint,
        subscription: sub.toJSON(),
        reminders: prefs,
      }),
    });
    preferences = prefs;
    localStorage.setItem("coach-preferences", JSON.stringify(prefs));
    await sync();
    if (test) {
      let res = await request("/functions/v1/reminders", {
        method: "POST",
        body: "{}",
      });
      statusMessage(
        res.sent
          ? "Testmelding verzonden. Controleer je meldingen."
          : "Geen apparaat bereikt.",
      );
    } else statusMessage("Meldingsvoorkeuren opgeslagen.");
  } catch (e) {
    statusMessage(e.message);
  }
}
async function disablePush() {
  try {
    const reg = await pushRegistration();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await validSession();
      await request(
        "/rest/v1/coach_devices?endpoint=eq." +
          encodeURIComponent(sub.endpoint),
        { method: "DELETE" },
      );
      await sub.unsubscribe();
    }
    statusMessage("Meldingen uit op dit apparaat.");
    return true;
  } catch (e) {
    statusMessage(e.message);
    return false;
  }
}
async function logout() {
  try {
    const sub =
      "serviceWorker" in navigator
        ? await (
            await navigator.serviceWorker.getRegistration()
          )?.pushManager?.getSubscription()
        : null;
    if (sub && !(await disablePush())) return;
    await request("/auth/v1/logout", { method: "POST" });
    remember(null);
    conflict = null;
    statusMessage("Uitgelogd");
    render();
  } catch (e) {
    statusMessage(e.message);
  }
}
function accountPanel() {
  return (
    '<p id="cloudStatus" role="status">' +
    esc(
      cloudMessage || (session ? "Aangemeld" : "Lokale opslag op dit apparaat"),
    ) +
    "</p>" +
    (session
      ? "<p>" +
        esc(session.user?.email || "") +
        "</p>" +
        action("Synchroniseer", "sync()") +
        action("Uitloggen", "logout()")
      : "Je kunt op dit apparaat zonder account trainen en je herstel bijhouden. Voor cloudopslag en meldingen gebruik je je persoonlijke e-mailadres." +
        '<details><summary>Inloggen met e-mailadres</summary><form onsubmit="emailLogin(event)">' +
        field(
          "E-mail",
          '<input required type="email" name="email" autocomplete="email">',
        ) +
        field(
          "Wachtwoord",
          '<input required type="password" minlength="8" name="password" autocomplete="current-password">',
        ) +
        '<button value="login">Inloggen</button> <button value="signup">Account aanmaken</button></form></details>') +
    (conflict
      ? action("Cloudversie gebruiken", "resolveCloud(true)") +
        action("Lokale versie gebruiken", "resolveCloud(false)")
      : "") +
    "<details><summary>Pushmeldingen</summary>" +
    [
      ["pushFitness", "Eigen fitness", preferences.fitness],
      ["pushRecovery", "Dagelijkse herstelcheck", preferences.recovery],
      ["pushSport", "Na PT, waterpolo en wedstrijd", preferences.sport],
    ]
      .map(([id, n, on]) =>
        field(
          n,
          '<input type="checkbox" id="' +
            id +
            '" ' +
            (on ? "checked" : "") +
            ">",
        ),
      )
      .join("") +
    field(
      "Minuten vóór fitness",
      '<input id="pushLead" type="number" min="0" max="1440" value="' +
        esc(preferences.lead) +
        '">',
    ) +
    field(
      "Tijd herstelcheck",
      '<input id="pushTime" type="time" value="' + esc(preferences.time) + '">',
    ) +
    '<div class="actions">' +
    action("Meldingen instellen", "setupPush()") +
    action("Stuur testmelding", "setupPush(true)") +
    action("Apparaat uitschakelen", "disablePush()") +
    "</div></details><details><summary>Back-up en herstel</summary>" +
    action("Download back-up", "backup()") +
    field(
      "Back-up terugzetten",
      '<input type="file" accept=".json,application/json" onchange="restore(this.files[0])">',
    ) +
    (localStorage.getItem("gymcoach-before-restore") ||
    localStorage.getItem("gymcoach-before-v2")
      ? action("Vorige lokale versie herstellen", "restorePrior()")
      : "") +
    "</details>"
  );
}
window.addEventListener("coachsave", queueSync);
window.addEventListener("online", sync);
window.addEventListener("storage", (e) => {
  if (e.key === "gymcoach" && e.newValue) {
    db = JSON.parse(e.newValue);
    if (!draft) render();
  }
});
async function boot() {
  if ("serviceWorker" in navigator) {
    try {
      await navigator.serviceWorker.register("./sw.js");
      navigator.serviceWorker.addEventListener("message", (e) => {
        if (["Home", "Agenda"].includes(e.data?.page)) go(e.data.page);
      });
    } catch {
      statusMessage(
        "Offline-installatie mislukt. Vernieuw zodra je verbinding hebt.",
      );
    }
  }
  const u = new URL(location.href);
  if (u.searchParams.has("code") && sessionStorage.gcVerifier) {
    try {
      remember(
        await request("/auth/v1/token?grant_type=pkce", {
          method: "POST",
          body: JSON.stringify({
            auth_code: u.searchParams.get("code"),
            code_verifier: sessionStorage.gcVerifier,
          }),
        }),
      );
      sessionStorage.removeItem("gcVerifier");
      history.replaceState(null, "", appUrl);
    } catch (e) {
      statusMessage(e.message);
    }
  }
  if (location.hash === "#Agenda") { page = "Agenda"; render(); }
  else if (session && $("cloudPanel")) $("cloudPanel").innerHTML=accountPanel();
  if (session) sync();
}
render();
boot();
