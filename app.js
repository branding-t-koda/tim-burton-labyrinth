(() => {
  const {PEOPLE, ROOMS, STAGES, OPEN_QUESTIONS, EXTRA_SOURCES, UPDATED} = window.LAB;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));

  // ---- データから導く ----
  const STAGE_OF = {};
  STAGES.forEach((st, i) => st.rooms.forEach(id => { STAGE_OF[id] = i; }));
  const EXITS = {};
  const DOOR_ORDER = "①②③④";
  const doorKey = d => d === "番号なし" ? -1 : DOOR_ORDER.indexOf(d[0]);
  for (const [id, r] of Object.entries(ROOMS)) {
    (r.in || []).forEach(([from, door]) => { (EXITS[from] = EXITS[from] || []).push({door, to: id}); });
  }
  Object.values(EXITS).forEach(a => a.sort((x, y) => doorKey(x.door) - doorKey(y.door)));

  const short = id => ROOMS[id].short || ROOMS[id].name;
  const count = r => Object.keys(r.who || {}).length + (r.extra || []).length;
  const tier = n => n >= 3 ? "many" : n === 2 ? "two" : n === 1 ? "one" : "none";
  const badge = r => {
    const n = count(r);
    return `<span class="badge b-${tier(n)}">${n ? n + "人が通った" : "記録なし"}</span>` +
      (r.guess ? '<span class="badge b-guess">推定</span>' : "");
  };
  const whoLine = r => {
    const names = [...Object.keys(r.who || {}).map(k => PEOPLE[k].label), ...(r.extra || []).map(e => "@" + e)];
    return names.length ? `<p class="who">通った人：${esc(names.join("、"))}</p>` : "";
  };
  const doorLabel = d => d === "番号なし" ? "扉（1枚）" : "扉 " + d;

  // ---- 現在地（ブラウザに保存。消えても困らない） ----
  const KEY = "lab-path-v1";
  const load = () => {
    try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) && v.every(id => ROOMS[id]) ? v : []; }
    catch { return []; }
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(path)); } catch {} };
  let path = load();

  // ---- ナビ ----
  const doorButtons = from => (EXITS[from] || []).map(({door, to}) => {
    const r = ROOMS[to];
    const sub = r.virtual ? "" : badge(r) + (count(r) === 0 ? '<span class="small">まだ誰も記録していない部屋</span>' : "");
    return `<button type="button" class="door-btn${r.virtual ? " is-exit" : ""}" data-go="${to}">
      <span class="door-no">${esc(doorLabel(door))}</span>
      <span class="door-to">${esc(r.name)}</span>
      <span class="door-sub">${sub}</span>
    </button>`;
  }).join("");

  const trail = () => path.length ? `<div class="trail"><p class="trail-h">通った部屋</p><ol>${
    path.filter(id => !ROOMS[id].virtual).map(id => `<li>${esc(short(id))}</li>`).join("")}</ol></div>` : "";

  const jumpList = () => STAGES.map((st, i) => `<div class="jump-stage"><p>${i + 1}部屋目${st.label && st.rooms.length > 1 ? "（どれか1つ）" : ""}</p>${
    st.rooms.map(id => `<button type="button" class="chip" data-jump="${id}">${esc(short(id))}</button>`).join("")}</div>`).join("");

  const controls = `<div class="ctrl">
    <button type="button" data-act="back">ひとつ戻る</button>
    <button type="button" data-act="reset">最初から</button></div>`;

  function startView() {
    return `<section class="hero">
        <p class="progress">入口</p>
        <h2>光った扉の番号は？</h2>
        <p>入口のボタンを押すと、4枚の扉がルーレットで光ります。光った扉を選んでください。</p>
      </section>
      <div class="doors">${doorButtons("roulette")}</div>
      <details class="jump"><summary>途中から使う（今いる部屋を選ぶ）</summary>${jumpList()}</details>`;
  }

  function roomView(id) {
    const r = ROOMS[id], ex = EXITS[id] || [];
    const dests = [...new Set(ex.map(e => e.to))];
    const hint = dests.length === 1 && ex.length > 1
      ? `<p class="hint">どの扉を開けても「${esc(short(dests[0]))}」へ（画像の記載）</p>` : "";
    return `<p class="progress">${STAGES.length}部屋中 ${STAGE_OF[id] + 1}部屋目</p>
      <article class="now">
        <p class="now-h">いまいる部屋</p>
        <h2>${esc(r.name)}</h2>${badge(r)}${whoLine(r)}
        ${r.note ? `<p class="note">${esc(r.note)}</p>` : ""}
      </article>
      <h3 class="q">どの扉を開けますか？</h3>
      ${hint}
      <div class="doors">${doorButtons(id)}</div>
      <p class="caution">扉の番号は分岐マップ画像の記載です。ここにない番号の扉は、行き先が分かっていません。</p>
      ${controls}${trail()}`;
  }

  function exitView() {
    const n = path.filter(id => !ROOMS[id].virtual).length;
    return `<section class="hero"><p class="progress">出口</p><h2>おつかれさまでした</h2>
      <p>通った部屋：${n}部屋</p></section>${trail()}${controls}`;
  }

  function renderNav() {
    const cur = path[path.length - 1];
    $("#v-nav").innerHTML = !cur ? startView() : cur === "exit" ? exitView() : roomView(cur);
  }

  $("#v-nav").addEventListener("click", e => {
    const go = e.target.closest("[data-go]"), jump = e.target.closest("[data-jump]"), act = e.target.closest("[data-act]");
    if (go) path.push(go.dataset.go);
    else if (jump) path = [jump.dataset.jump];
    else if (act && act.dataset.act === "back") path.pop();
    else if (act && act.dataset.act === "reset") { if (!confirm("最初からやり直しますか？")) return; path = []; }
    else return;
    save(); renderNav(); window.scrollTo(0, 0);
  });

  // ---- マップ ----
  function renderMap() {
    const cards = st => st.rooms.map(id => {
      const r = ROOMS[id];
      return `<div class="card c-${tier(count(r))}" data-id="${id}">
        <span class="step"></span>
        <p class="name">${esc(r.name)}</p>${badge(r)}
        <p class="door">入る扉：${r.in.map(([f, d]) => `${esc(short(f))}${ROOMS[f].virtual ? "" : "の部屋"} <b>${esc(d)}</b>`).join("／")}</p>
        ${whoLine(r)}${r.note ? `<p class="note">${esc(r.note)}</p>` : ""}
        <button type="button" class="link" data-jump="${id}">ここから案内</button>
      </div>`;
    }).join("");
    $("#map-body").innerHTML = STAGES.map((st, i) => `
      <div class="arrow"><span></span></div>
      <section>
        <p class="stage-label">${i + 1}部屋目${st.rooms.length > 1 ? `　${esc(st.label || "分岐")}：どれか1つ` : ""}</p>
        <div class="row${st.rooms.length === 1 ? " single" : ""}">${cards(st)}</div>
        ${st.warn ? `<p class="warn">${esc(st.warn)}</p>` : ""}
      </section>`).join("");

    $("#toolbar").innerHTML = `<button type="button" data-mode="all" aria-pressed="true">全体</button>` +
      Object.entries(PEOPLE).map(([k, p]) =>
        `<button type="button" data-mode="${k}" aria-pressed="false"><i class="dot r${k}"></i>${esc(p.label)}</button>`).join("");
  }

  $("#toolbar").addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    const mode = btn.dataset.mode;
    $("#toolbar").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
    $("#v-map").classList.toggle("routing", mode !== "all");
    $("#v-map").dataset.mode = mode;
    const p = PEOPLE[mode];
    $("#routenote").textContent = p ? `${p.label}（${p.date}・${p.kind}）：${p.note}` : "";
    document.querySelectorAll("#map-body .card").forEach(c => {
      const step = (ROOMS[c.dataset.id].who || {})[mode];
      c.classList.toggle("on", step !== undefined);
      c.querySelector(".step").textContent = step ?? "";
    });
  });

  $("#map-body").addEventListener("click", e => {
    const jump = e.target.closest("[data-jump]"); if (!jump) return;
    path = [jump.dataset.jump]; save(); location.hash = "#nav";
  });

  // ---- 情報 ----
  function renderInfo() {
    $("#open-q").innerHTML = OPEN_QUESTIONS.map(([h, t]) => `<li><b>${esc(h)}：</b>${esc(t)}</li>`).join("");
    $("#src-people").innerHTML = Object.values(PEOPLE).map(p =>
      `<li><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.label)}</a>（${esc(p.date)}・${esc(p.kind)}）</li>`).join("");
    $("#src-extra").textContent = EXTRA_SOURCES.map(s => "@" + s).join("・");
    $("#updated").textContent = UPDATED;
  }

  // ---- タブ ----
  function route() {
    const tab = ["nav", "map", "info"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "nav";
    ["nav", "map", "info"].forEach(t => {
      $("#v-" + t).hidden = t !== tab;
      $(`[data-tab="${t}"]`).setAttribute("aria-current", t === tab ? "page" : "false");
    });
    if (tab === "nav") renderNav();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  renderMap(); renderInfo(); route();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
