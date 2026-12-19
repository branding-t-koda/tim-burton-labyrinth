(() => {
  const {PEOPLE, ROOMS, STAGES, OPEN_QUESTIONS, EXTRA_SOURCES, UPDATED, ENTRY} = window.LAB;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = (s, k = 0) => { const x = Math.sin(hash(s) * 0.001 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const foot = '<svg aria-hidden="true"><use href="#foot"/></svg>';
  const feet = r => {
    const n = count(r);
    return n ? `<span class="feet">${foot}${n}人が通った</span>` : '<span class="unknown">まだ誰も記録していない部屋</span>';
  };
  const guessTag = r => r.guess ? '<span class="guess">推定</span>' : "";
  const whoLine = r => {
    const names = [...Object.keys(r.who || {}).map(k => PEOPLE[k].label), ...(r.extra || []).map(e => "@" + e)];
    return names.length ? `<p class="who">通った人：${esc(names.join("、"))}</p>` : "";
  };

  // ---- 現在地（ブラウザに保存。消えても困らない） ----
  const KEY = "lab-path-v1";
  const load = () => {
    try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) && v.every(id => ROOMS[id]) ? v : []; }
    catch { return []; }
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(path)); } catch {} };
  let path = load();

  // ---- 扉（ナビ） ----
  const doorBtn = (label, to, i) => {
    const r = ROOMS[to];
    const tilt = ((rnd(to, i) * 6) - 3).toFixed(1);
    const meta = r.virtual ? "" : count(r) ? `${foot}${count(r)}人` : "記録なし";
    return `<button type="button" class="door t-${r.virtual ? "many" : tier(count(r))}${r.virtual ? " is-exit" : ""}" data-go="${to}" style="--tilt:${tilt}deg"
        aria-label="${esc((label ? "扉" + label : "扉") + "を開けて" + r.name + "へ")}">
      <span class="door-frame"><span class="door-leaf"><span class="door-no${(label || "").length > 1 ? " wide" : ""}">${esc(label || (r.virtual ? "出口" : "扉"))}</span></span></span>
      <span class="door-name">${esc(r.virtual ? "出口へ" : short(to))}</span>
      ${meta ? `<span class="door-meta">${meta}${r.guess ? "・推定" : ""}</span>` : ""}
    </button>`;
  };

  const progress = cur => {
    const n = STAGES.length, si = STAGE_OF[cur] ?? -1, W = 300;
    const visited = new Set(path.map(id => STAGE_OF[id]));
    const pts = Array.from({length: n}, (_, i) => ({x: 8 + i * (W - 16) / (n - 1), y: 17 + Math.sin(i * 1.1) * 8}));
    const line = pts.map((p, i) => (i ? "L" : "M") + p.x.toFixed(1) + "," + p.y.toFixed(1)).join("");
    const dots = pts.map((p, i) => `<circle class="p-dot${i === si ? " now" : visited.has(i) ? " done" : ""}" cx="${p.x}" cy="${p.y}" r="${i === si ? 5.5 : 3.6}"/>`).join("");
    return `<div class="progress"><svg viewBox="0 0 ${W} 34" aria-hidden="true"><path class="p-line" d="${line}"/>${dots}</svg>
      <span class="progress-txt">${si >= 0 ? `${si + 1} / ${n}` : `0 / ${n}`}</span></div>`;
  };

  const archSVG = cls => `<svg class="${cls}" viewBox="0 0 86 118" aria-hidden="true">
      <circle cx="43" cy="70" r="58" fill="url(#redglow)"/>
      <path d="M6 116 V44 Q6 6 43 5 Q80 6 80 44 V116 Z" fill="url(#stripes)" stroke="#fff" stroke-width="2.2"/>
      <circle cx="66" cy="74" r="4" fill="#e4002b" stroke="#fff" stroke-width="1.5"/></svg>`;

  // 部屋の写真（kodaさんが撮ったもの。data.js の photo）
  // photo は1枚なら文字列、複数なら配列。複数は横にスワイプしてめくる
  const photosOf = r => [].concat(r.photo || []);
  const photoImg = (r, cls) => {
    const ps = photosOf(r);
    const img = (src, i) => `<img class="${cls}" src="${esc(src)}" alt="${esc(r.name)}の部屋の写真${ps.length > 1 ? `（${i + 1}枚目）` : ""}" loading="lazy" decoding="async">`;
    if (ps.length === 1) return img(ps[0], 0);
    return `<div class="photo-strip ${cls}-strip"><div class="ps-track">${ps.map(img).join("")}</div>
      <span class="ps-count" aria-hidden="true">1 / ${ps.length}　スワイプ ›</span></div>`;
  };
  // めくったら「2 / 2」に（scroll は伝わらないので capture で拾う）
  document.addEventListener("scroll", e => {
    const t = e.target;
    if (!t.classList || !t.classList.contains("ps-track")) return;
    const i = Math.round(t.scrollLeft / t.clientWidth), n = t.children.length;
    t.parentElement.querySelector(".ps-count").textContent = `${i + 1} / ${n}${i + 1 < n ? "　スワイプ ›" : ""}`;
  }, true);

  const trail = () => {
    const rooms = path.filter(id => !ROOMS[id].virtual);
    return rooms.length ? `<details class="trail"><summary>通ってきた部屋（${rooms.length}）</summary><ol>${
      rooms.map(id => `<li>${esc(short(id))}</li>`).join("")}</ol></details>` : "";
  };

  const jumpList = () => `<details class="jump"><summary>途中から使う（いまいる部屋を選ぶ）</summary>${
    STAGES.map((st, i) => `<div class="jump-stage"><p>${i + 1}部屋目${st.rooms.length > 1 ? "（どれか1つ）" : ""}</p>${
      st.rooms.map(id => `<button type="button" class="chip" data-jump="${id}">${esc(short(id))}</button>`).join("")}</div>`).join("")}</details>`;

  const controls = `<div class="ctrl"><button type="button" data-act="back">ひとつ戻る</button><button type="button" data-act="reset">最初から</button></div>`;

  let rouletteShown = false;
  function startView() {
    // ルーレットは扉ごとに分けて4枚並べる（②と③は同じ部屋へ）
    const doors = [];
    (EXITS.roulette || []).forEach(({door, to}) => [...door].forEach(d => doors.push([d, to])));
    return `${progress(null)}
      <h1 class="h-display">どの扉が光った？</h1>
      <p class="start-lead">入口でボタンを押すと、4枚の扉がルーレットで光ります。光った扉を開けてください。</p>
      <div class="doors" id="roulette">${doors.map(([d, to], i) => doorBtn(d, to, i)).join("")}</div>
      ${jumpList()}`;
  }

  function roomView(id) {
    const r = ROOMS[id], ex = EXITS[id] || [];
    let hint = "";
    if (ex.length === 1 && ex[0].door === "番号なし") hint = "扉は1枚です";
    else if (ex.length === 1) hint = `${ex[0].door}のどれを開けても同じ部屋へ`;
    return `${progress(id)}
      <section class="here${r.photo ? " has-photo" : ""}">
        ${r.photo ? photoImg(r, "here-photo") : archSVG("here-door")}
        <div><p class="here-kicker">いまいる部屋</p><h1>${esc(r.name)}</h1>${feet(r)}${guessTag(r)}</div>
      </section>
      ${whoLine(r)}${r.note ? `<p class="note">${esc(r.note)}</p>` : ""}
      <h2 class="ask">どの扉を開ける？</h2>
      ${hint ? `<p class="hint">${esc(hint)}</p>` : ""}
      <div class="doors${ex.length === 1 ? " one" : ""}">${ex.map(({door, to}, i) => doorBtn(door === "番号なし" ? "" : door, to, i)).join("")}</div>
      <p class="caution">扉の番号は分岐マップ画像によるものです。ここにない番号の扉は、行き先が分かっていません。</p>
      ${controls}${trail()}`;
  }

  function exitView() {
    const n = path.filter(id => !ROOMS[id].virtual).length;
    return `<section class="finale">${archSVG("here-door")}
      <h1 class="h-display">迷路を抜けました</h1>
      <p>通った部屋は${n}部屋。別の扉の先は、次の回で。</p>
      <div class="ctrl" style="justify-content:center"><button type="button" data-act="mymap">地図で自分の道を見る</button><button type="button" data-act="reset">最初から</button></div>
      </section>${trail()}`;
  }

  function renderNav() {
    const cur = path[path.length - 1];
    $("#v-nav").innerHTML = !cur ? startView() : cur === "exit" ? exitView() : roomView(cur);
    if (!cur && !rouletteShown && !reduceMotion && !document.documentElement.classList.contains("op-open")) playRoulette();
  }

  function playRoulette() {
    rouletteShown = true;
    const doors = [...document.querySelectorAll("#roulette .door")];
    let i = 0;
    const steps = doors.length * 2 + 1;
    const timer = setInterval(() => {
      doors.forEach(d => d.classList.remove("lit"));
      if (i >= steps) { clearInterval(timer); return; }
      doors[i % doors.length].classList.add("lit");
      i++;
    }, 220);
  }

  function go(next) {
    path.push(next); save(); renderNav(); window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent("lab:go", {detail: next})); // 夜のモードの演出（haunt.js）
  }

  $("#v-nav").addEventListener("click", e => {
    const door = e.target.closest("[data-go]"), jump = e.target.closest("[data-jump]"), act = e.target.closest("[data-act]");
    if (door) {
      if (door.classList.contains("opening")) return;
      door.classList.add("opening");
      setTimeout(() => go(door.dataset.go), reduceMotion ? 0 : 430);
      return;
    }
    if (jump) path = [jump.dataset.jump];
    else if (act?.dataset.act === "back") path.pop();
    else if (act?.dataset.act === "reset") { if (!confirm("最初からやり直しますか？")) return; path = []; }
    else if (act?.dataset.act === "mymap") { location.hash = "#map"; return; }
    else return;
    save(); renderNav(); window.scrollTo(0, 0);
  });

  // ---- 地図 ----
  const W = 360, TOP = 142, GAP = 170;
  const POS = {};
  let single = 0;
  STAGES.forEach((st, i) => {
    const y = TOP + i * GAP;
    if (st.rooms.length === 1) {
      const id = st.rooms[0];
      POS[id] = {x: (single++ % 2 ? 0.66 : 0.34) * W + (rnd(id) - 0.5) * 16, y};
    } else {
      st.rooms.forEach((id, k) => { POS[id] = {x: W * (k + 1) / (st.rooms.length + 1) + (rnd(id) - 0.5) * 12, y: y + (rnd(id, 2) - 0.5) * 10}; });
    }
  });
  POS.roulette = {x: W / 2, y: 22};
  POS.exit = {x: W / 2, y: TOP + STAGES.length * GAP - 6};
  const H = POS.exit.y + 46;
  const NH = 42, HW = 29; // 扉の高さ・幅の半分（扉は幅58×高さ84）
  const ARCH = `M-${HW},${NH} V-${NH - HW - 1} Q-${HW},-${NH} 0,-${NH} Q${HW},-${NH} ${HW},-${NH - HW - 1} V${NH} Z`;

  const spiral = (cx, cy, turns, R) => {
    let d = "";
    const steps = turns * 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, a = t * turns * 2 * Math.PI, r = t * R;
      d += (i ? "L" : "M") + (cx + r * Math.cos(a)).toFixed(1) + "," + (cy + r * Math.sin(a)).toFixed(1);
    }
    return d;
  };
  const smooth = pts => {
    if (pts.length < 2) return "";
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${(p1.x + (p2.x - p0.x) / 6).toFixed(1)},${(p1.y + (p2.y - p0.y) / 6).toFixed(1)} ${(p2.x - (p3.x - p1.x) / 6).toFixed(1)},${(p2.y - (p3.y - p1.y) / 6).toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
    }
    return d;
  };

  function edgeSVG(from, to, door) {
    const a = POS[from], b = POS[to];
    const y1 = a.y + (from === "roulette" ? 16 : NH + 22), y2 = b.y - (to === "exit" ? 18 : NH + 2);
    const bend = (rnd(from + to) - 0.5) * 30;
    const c1 = {x: a.x + bend, y: y1 + (y2 - y1) * 0.45}, c2 = {x: b.x - bend, y: y2 - (y2 - y1) * 0.45};
    const d = `M${a.x.toFixed(1)},${y1.toFixed(1)} C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${b.x.toFixed(1)},${y2.toFixed(1)}`;
    const r = ROOMS[to], unrec = !r.virtual && count(r) === 0;
    let label = "";
    if (door && door !== "番号なし") {
      const t = 0.42, mt = 1 - t;
      const lx = mt ** 3 * a.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t ** 3 * b.x;
      const ly = mt ** 3 * y1 + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t ** 3 * y2;
      label = `<text class="m-doorno" x="${(lx + 9).toFixed(1)}" y="${(ly + 4).toFixed(1)}">${esc(door)}</text>`;
    }
    return `<path class="m-edge${unrec ? " unrec" : ""}" d="${d}"/>${label}`;
  }

  function nodeSVG(id) {
    const r = ROOMS[id], p = POS[id], n = count(r), t = tier(n);
    const rot = ((rnd(id, 3) - 0.5) * 8).toFixed(1);
    const ph = photosOf(r)[0];
    // 写真のある部屋だけ、ときどき戸板が開いて写真がのぞく。開く間隔とタイミングは部屋ごとにずらす
    const dur = (5 + rnd(id, 5) * 4).toFixed(2), dl = (0.6 + rnd(id, 6) * 4).toFixed(2);
    // 奥の暗い地 → 写真（扉の形で切り抜き）→ 縞の戸板（ドアノブ付き）→ 扉の枠
    return `<g class="m-node t-${t}${ph ? " has-photo" : ""}" data-id="${id}" tabindex="0" role="button" aria-label="${esc(r.name)}">
      <rect x="${p.x - HW - 16}" y="${p.y - NH - 8}" width="${HW * 2 + 32}" height="${NH * 2 + 32}" fill="transparent"/>
      <g transform="translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${rot})">
        <clipPath id="cp-${id}"><path d="${ARCH}"/></clipPath>
        <path class="back" d="${ARCH}"/>
        ${ph ? `<image href="${esc(ph)}" x="-${HW}" y="-${NH}" width="${HW * 2}" height="${NH * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp-${id})"/>` : ""}
        <g class="leaf${ph ? " peek" : ""}" style="--dur:${dur}s;--dl:${dl}s">
          <path class="arch" d="${ARCH}" fill="url(#stripes)"/>
          <circle class="knob" cx="${HW - 8}" cy="8" r="3.5"/>
        </g>
        <path class="frame" d="${ARCH}"/>
        <circle class="cnt-c" cx="${HW}" cy="-${NH - 4}" r="10"/><text class="cnt" x="${HW}" y="-${NH - 4}">${n || "?"}</text>
      </g>
      <text class="lbl" x="${p.x.toFixed(1)}" y="${(p.y + NH + 16).toFixed(1)}">${esc(short(id))}</text>
    </g>`;
  }

  function renderMap() {
    const edges = [], nodes = [];
    for (const [id, r] of Object.entries(ROOMS)) {
      (r.in || []).forEach(([from, door]) => edges.push(edgeSVG(from, id, door)));
      if (!r.virtual) nodes.push(nodeSVG(id));
    }
    const stars = Array.from({length: 34}, (_, i) => {
      const x = rnd("s" + i) * W, y = rnd("s" + i, 1) * H;
      return `<circle class="m-star" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(rnd("s" + i, 2) * 1.1 + 0.3).toFixed(2)}"/>`;
    }).join("");
    const deco = [spiral(18, H * 0.17, 4, 26), spiral(W - 14, H * 0.44, 3.5, 22), spiral(16, H * 0.7, 4, 24), spiral(W - 18, H * 0.89, 3, 18)]
      .map(d => `<path class="m-deco" d="${d}"/>`).join("");
    const gate = (p, label, w) => `<path class="m-gate" d="M${p.x - w},${p.y + 16} V${p.y - 2} Q${p.x - w},${p.y - 18} ${p.x},${p.y - 18} Q${p.x + w},${p.y - 18} ${p.x + w},${p.y - 2} V${p.y + 16} Z"/>
      <text class="m-gate-t" x="${p.x}" y="${p.y + 9}">${label}</text>`;
    $("#map-canvas").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="迷路の地図。24部屋の分岐">
      ${stars}${deco}
      <g>${edges.join("")}</g>
      <g id="route-layer"></g>
      ${gate(POS.roulette, "入口", 46)}${gate(POS.exit, "出口", 40)}
      <g id="node-layer">${nodes.join("")}</g>
      <g id="step-layer"></g>
    </svg>`;
    renderChips();
  }

  const MINE = "me";
  function routeOf(mode) {
    if (mode === MINE) {
      const ids = path.filter(id => !ROOMS[id].virtual);
      return {ids, steps: Object.fromEntries(ids.map((id, i) => [id, i + 1])), ends: path.includes("exit")};
    }
    const who = Object.entries(ROOMS).filter(([, r]) => r.who && r.who[mode] !== undefined).sort((a, b) => a[1].who[mode] - b[1].who[mode]);
    return {ids: who.map(([id]) => id), steps: Object.fromEntries(who.map(([id, r]) => [id, r.who[mode]])), ends: who.some(([id]) => id === "monument")};
  }

  function renderChips() {
    const mine = path.some(id => !ROOMS[id].virtual);
    $("#chips").innerHTML = `<button type="button" data-mode="all" aria-pressed="true">すべての道</button>` +
      (mine ? `<button type="button" data-mode="${MINE}" aria-pressed="false">あなたの道</button>` : "") +
      Object.entries(PEOPLE).map(([k, p]) => `<button type="button" data-mode="${k}" aria-pressed="false">${esc(p.label)}の道</button>`).join("");
  }

  function setRoute(mode) {
    $("#chips").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    const layer = $("#route-layer"), steps = $("#step-layer");
    layer.innerHTML = ""; steps.innerHTML = "";
    document.querySelectorAll(".m-node").forEach(n => n.classList.remove("on", "dim"));
    const p = PEOPLE[mode];
    $("#route-note").textContent = mode === MINE ? "扉の画面で通ってきた道です" : p ? `${p.label}（${p.date}・${p.kind}）　${p.note}` : "";
    if (mode === "all") return;
    const {ids, steps: st, ends} = routeOf(mode);
    const pts = [POS.roulette, ...ids.map(id => POS[id]), ...(ends ? [POS.exit] : [])];
    layer.innerHTML = `<path class="m-route" d="${smooth(pts)}"/>`;
    const route = layer.firstChild;
    if (!reduceMotion) {
      const len = route.getTotalLength();
      route.style.strokeDasharray = len; route.style.strokeDashoffset = len;
      route.getBoundingClientRect();
      route.style.transition = "stroke-dashoffset 1.8s cubic-bezier(.4,0,.2,1)";
      route.style.strokeDashoffset = 0;
    }
    document.querySelectorAll(".m-node").forEach(n => n.classList.add(st[n.dataset.id] !== undefined ? "on" : "dim"));
    steps.innerHTML = ids.map(id => `<circle class="m-step-c" cx="${POS[id].x - HW - 11}" cy="${POS[id].y - NH + 8}" r="9"/>
      <text class="m-step" x="${POS[id].x - HW - 11}" y="${POS[id].y - NH + 8}">${st[id]}</text>`).join("");
  }

  $("#chips").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setRoute(b.dataset.mode); });

  // ---- 詳細シート ----
  function openSheet(id) {
    const r = ROOMS[id], ex = EXITS[id] || [];
    const inList = r.in.map(([f, d]) => `<li>${esc(short(f))}${ROOMS[f].virtual ? "" : "の部屋"}の${d === "番号なし" ? "扉（1枚）" : "扉" + esc(d)}</li>`).join("");
    const outList = ex.map(({door, to}) => `<li>${door === "番号なし" ? "扉（1枚）" : "扉" + esc(door)}　${esc(ROOMS[to].virtual ? "出口" : short(to))}</li>`).join("");
    $("#sheet").innerHTML = `${r.photo ? photoImg(r, "sheet-photo") : ""}<h2 id="sheet-title">${esc(r.name)}</h2>${feet(r)}${guessTag(r)}${whoLine(r)}
      ${r.note ? `<p class="note">${esc(r.note)}</p>` : ""}
      <h3>この部屋に来る扉</h3><ul>${inList}</ul>
      <h3>この部屋の扉の先</h3><ul>${outList}</ul>
      <div class="row"><button type="button" class="btn" data-close>閉じる</button><button type="button" class="btn primary" data-start="${id}">ここから案内</button></div>`;
    $("#sheet").hidden = false; $("#sheet-backdrop").hidden = false;
    $("#sheet").scrollTop = 0;
    $("#sheet [data-start]").focus({preventScroll: true}); // 写真の上が隠れないよう、スクロールさせない
  }
  const closeSheet = () => {
    $("#sheet").hidden = true; $("#sheet-backdrop").hidden = true;
    document.querySelectorAll(".m-node.opening").forEach(n => n.classList.remove("opening")); // 扉を閉める
  };
  // 地図の扉をタップ → 扉が大きく開いてから詳細シート
  const openDoor = n => {
    if (reduceMotion) return openSheet(n.dataset.id);
    if (n.classList.contains("opening")) return;
    n.classList.add("opening");
    setTimeout(() => openSheet(n.dataset.id), 420);
  };
  $("#map-canvas").addEventListener("click", e => { const n = e.target.closest(".m-node"); if (n) openDoor(n); });
  $("#map-canvas").addEventListener("keydown", e => {
    const n = e.target.closest(".m-node"); if (n && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openDoor(n); }
  });
  $("#sheet-backdrop").addEventListener("click", closeSheet);
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
  $("#sheet").addEventListener("click", e => {
    if (e.target.closest("[data-close]")) closeSheet();
    const s = e.target.closest("[data-start]");
    if (s) { path = [s.dataset.start]; save(); closeSheet(); location.hash = "#nav"; }
  });

  // ---- このガイド ----
  function renderInfo() {
    $("#open-q").innerHTML = OPEN_QUESTIONS.map(([h, t]) => `<li><b>${esc(h)}</b>　${esc(t)}</li>`).join("");
    $("#src-people").innerHTML = Object.values(PEOPLE).map(p =>
      `<li><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.label)}</a>（${esc(p.date)}・${esc(p.kind)}）</li>`).join("");
    $("#src-extra").textContent = EXTRA_SOURCES.map(s => "@" + s).join("、");
    $("#updated").textContent = UPDATED;
  }

  // ---- タブ ----
  function route() {
    const want = location.hash.slice(1);
    const tab = ["nav", "map", "info"].includes(want) ? want : "nav";
    ["nav", "map", "info"].forEach(t => {
      $("#v-" + t).hidden = t !== tab;
      $(`[data-tab="${t}"]`).setAttribute("aria-current", t === tab ? "page" : "false");
    });
    closeSheet();
    if (tab === "nav") renderNav();
    if (tab === "map") { renderChips(); setRoute(path.some(id => !ROOMS[id].virtual) ? MINE : "all"); }
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  // ---- オープニング（読み込むたびに出す。タブの切り替えでは出さない） ----
  function opening() {
    const el = $("#opening");
    const at = Date.parse(ENTRY.at); // +09:00 付きなので、端末のタイムゾーンに関係なく日本時間の19:30
    const count = $("#op-count"), kicker = $("#op-kicker");
    const pad = n => String(n).padStart(2, "0");
    $("#op-date").textContent = ENTRY.label;
    const tick = () => {
      const s = Math.floor((at - Date.now()) / 1000);
      if (s <= 0) {
        kicker.hidden = true; count.classList.add("done"); count.textContent = "入場の時間です";
        return false;
      }
      const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
      count.innerHTML = `${d ? `${d}<small>日</small> ` : ""}${pad(h)}:${pad(m)}:${pad(s % 60)}`;
      return true;
    };
    const timer = tick() ? setInterval(() => { if (!tick()) clearInterval(timer); }, 1000) : null;
    document.documentElement.classList.add("op-open");
    const btn = $("#op-enter");
    btn.addEventListener("click", () => {
      if (btn.classList.contains("open")) return;
      btn.classList.add("open"); // 扉が大きく開いてから、画面が消える
      clearInterval(timer);
      setTimeout(() => {
        document.documentElement.classList.remove("op-open");
        el.classList.add("leaving");
        setTimeout(() => {
          el.hidden = true;
          if (!$("#v-nav").hidden && !path.length && !rouletteShown && !reduceMotion) playRoulette();
        }, reduceMotion ? 0 : 500);
      }, reduceMotion ? 0 : 450);
    });
  }

  opening(); renderMap(); renderInfo(); route();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
