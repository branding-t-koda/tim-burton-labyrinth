// ===== 入場の時刻（data.js の ENTRY）から「夜の迷路」モードに切り替える =====
// ・30秒前から全画面のカウントダウン → 0で門が開いて「ようこそ」
// ・その後は、上からクモが降りる／コウモリが飛ぶ／ランタンの紳士や黒猫が前を歩く／ゆうれいがのぞく
// ・中身とレイアウトは変えない。演出の層はすべて pointer-events:none（タップのじゃまをしない）
// 確かめ方：URL の末尾に ?preview=countdown（36秒後に入場として再生）／?preview=haunted（いきなり夜のモード）
(() => {
  const {ENTRY} = window.LAB;
  const pv = new URLSearchParams(location.search).get("preview");
  if (pv === "countdown") ENTRY.at = new Date(Date.now() + 36000).toISOString();
  if (pv === "haunted") ENTRY.at = new Date(Date.now() - 1000).toISOString();
  const AT = Date.parse(ENTRY.at);
  const COUNT_FROM = 30;
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
  const make = (cls, html = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; return d; };

  // ---------- キャラクター（オリジナルの絵。SVG） ----------
  const RIM = "#c9b6f2"; // 月明かりのふち
  const SPIDER = `<svg viewBox="-32 -28 64 60" aria-hidden="true">
    <g class="legs" fill="none" stroke="#efe6ff" stroke-width="2" stroke-linecap="round">
      <g class="lg-l"><path d="M-6 -3 Q-16 -17 -27 -9"/><path d="M-7 0 Q-20 -8 -29 2"/><path d="M-7 3 Q-19 5 -27 15"/><path d="M-6 6 Q-14 14 -21 24"/></g>
      <g class="lg-r"><path d="M6 -3 Q16 -17 27 -9"/><path d="M7 0 Q20 -8 29 2"/><path d="M7 3 Q19 5 27 15"/><path d="M6 6 Q14 14 21 24"/></g>
    </g>
    <ellipse cx="0" cy="8" rx="9.5" ry="12" fill="#0b0712" stroke="${RIM}" stroke-width="1"/>
    <path d="M-9 4 H9 M-9.5 9 H9.5 M-8 14 H8" stroke="#fff" stroke-width="2.4"/>
    <circle cx="0" cy="-8" r="7" fill="#0b0712" stroke="${RIM}" stroke-width="1"/>
    <circle cx="-2.8" cy="-9" r="2.5" fill="#fff"/><circle cx="2.8" cy="-9" r="2.5" fill="#fff"/>
    <circle cx="-2.4" cy="-8.4" r="1.1" fill="#e4002b"/><circle cx="3.2" cy="-8.4" r="1.1" fill="#e4002b"/>
  </svg>`;
  const BAT = `<svg viewBox="-33 -16 66 32" aria-hidden="true"><g fill="#0b0712" stroke="${RIM}" stroke-width=".8" stroke-linejoin="round">
    <path class="wing wl" d="M-3 -2 C-10 -13 -22 -13 -31 -4 C-26 -3 -24 1 -23 5 C-20 1 -16 2 -14 5 C-12 1 -8 1 -3 4Z"/>
    <path class="wing wr" d="M3 -2 C10 -13 22 -13 31 -4 C26 -3 24 1 23 5 C20 1 16 2 14 5 C12 1 8 1 3 4Z"/>
    <path d="M-4 -4 L-5 -11 L-1.5 -6.5 L1.5 -6.5 L5 -11 L4 -4 Q5 4 0 7 Q-5 4 -4 -4Z"/></g>
    <circle cx="-1.7" cy="-3" r="1" fill="#ffd34d"/><circle cx="1.7" cy="-3" r="1" fill="#ffd34d"/></svg>`;
  // ランタンを持った背高のっぽの紳士（縞のくつ下）
  const WALKER = `<svg viewBox="0 0 84 156" aria-hidden="true">
    <defs><pattern id="h-sock" width="6" height="8" patternUnits="userSpaceOnUse"><rect width="6" height="8" fill="#0b0712"/><rect width="6" height="4" fill="#f4efff"/></pattern>
      <radialGradient id="h-lamp"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="#ffc861" stop-opacity=".85"/><stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/></radialGradient></defs>
    <g class="leg leg1"><rect x="31" y="100" width="6" height="46" fill="url(#h-sock)" stroke="${RIM}" stroke-width=".6"/><path d="M29 146 h12 q8 0 9 4 h-21z" fill="#0b0712" stroke="${RIM}" stroke-width=".8"/></g>
    <g class="leg leg2"><rect x="41" y="100" width="6" height="46" fill="url(#h-sock)" stroke="${RIM}" stroke-width=".6"/><path d="M39 146 h12 q8 0 9 4 h-21z" fill="#0b0712" stroke="${RIM}" stroke-width=".8"/></g>
    <g class="body">
      <path d="M26 60 Q39 54 52 60 L58 106 Q39 112 20 106Z" fill="#120a1e" stroke="${RIM}" stroke-width="1.2"/>
      <path d="M39 62 V104" stroke="${RIM}" stroke-width=".6" opacity=".6"/>
      <path d="M28 57 Q39 63 50 57 L49 62 Q39 67 29 62Z" fill="#e4002b"/>
      <ellipse cx="39" cy="44" rx="11" ry="13" fill="#f2ecfa"/>
      <ellipse cx="34.5" cy="43" rx="3" ry="4" fill="#0b0712"/><ellipse cx="43.5" cy="43" rx="3" ry="4" fill="#0b0712"/>
      <path d="M33 51 Q39 54 45 51" stroke="#0b0712" stroke-width="1.2" fill="none"/><path d="M35 50.5v2.4M39 51.6v2.4M43 50.5v2.4" stroke="#0b0712" stroke-width=".8"/>
      <rect x="28" y="6" width="22" height="26" rx="2" fill="#0b0712" stroke="${RIM}" stroke-width="1"/><rect x="28" y="24" width="22" height="4" fill="#e4002b"/>
      <rect x="21" y="31" width="36" height="4" rx="2" fill="#0b0712" stroke="${RIM}" stroke-width="1"/>
      <g class="arm"><path d="M51 63 Q62 72 66 84" stroke="#120a1e" stroke-width="5" stroke-linecap="round" fill="none"/>
        <path d="M66 84 V90" stroke="${RIM}" stroke-width="1"/>
        <circle class="lamp-glow" cx="66" cy="98" r="20" fill="url(#h-lamp)"/>
        <path d="M61 90 h10 l-1 16 h-8z" fill="#ffe7a3" stroke="#3a2a12" stroke-width="1.2"/><path d="M60 89 h12 M61 106 h10" stroke="#3a2a12" stroke-width="2"/></g>
    </g></svg>`;
  const CAT = `<svg viewBox="0 0 96 56" aria-hidden="true"><g fill="#0b0712" stroke="${RIM}" stroke-width="1" stroke-linejoin="round">
    <path class="tail" d="M20 26 Q6 22 8 8 Q9 2 13 4 Q11 12 22 21Z"/>
    <g class="cl cl1"><rect x="26" y="32" width="5" height="18" rx="2"/></g><g class="cl cl2"><rect x="34" y="32" width="5" height="18" rx="2"/></g>
    <g class="cl cl2"><rect x="58" y="32" width="5" height="18" rx="2"/></g><g class="cl cl1"><rect x="66" y="32" width="5" height="18" rx="2"/></g>
    <path d="M20 26 Q22 16 44 18 Q62 16 72 22 Q76 34 64 38 Q42 42 26 38 Q18 34 20 26Z"/>
    <path d="M66 22 L68 6 L75 15 Q80 14 85 15 L92 6 L92 23 Q92 34 79 35 Q66 34 66 22Z"/></g>
    <ellipse cx="74" cy="22" rx="3" ry="3.4" fill="#ffd34d"/><ellipse cx="84" cy="22" rx="3" ry="3.4" fill="#ffd34d"/>
    <ellipse cx="74.6" cy="22" rx=".9" ry="2.6" fill="#0b0712"/><ellipse cx="84.6" cy="22" rx=".9" ry="2.6" fill="#0b0712"/></svg>`;
  const GHOST = `<svg viewBox="0 0 90 110" aria-hidden="true">
    <path d="M45 4 C20 4 9 24 9 50 V98 Q16 90 23 98 Q30 106 37 97 Q45 90 53 98 Q60 106 67 97 Q74 90 81 98 V50 C81 24 70 4 45 4Z" fill="#f6f2fd" stroke="${RIM}" stroke-width="1.5"/>
    <ellipse cx="33" cy="44" rx="7" ry="10" fill="#0b0712"/><ellipse cx="57" cy="44" rx="7" ry="10" fill="#0b0712"/>
    <circle cx="35" cy="41" r="2" fill="#fff"/><circle cx="59" cy="41" r="2" fill="#fff"/>
    <ellipse cx="45" cy="68" rx="7" ry="9" fill="#0b0712"/><ellipse cx="45" cy="71" rx="4" ry="4" fill="#e4002b"/>
    <ellipse cx="21" cy="56" rx="5" ry="3" fill="#ff8fa3" opacity=".55"/><ellipse cx="69" cy="56" rx="5" ry="3" fill="#ff8fa3" opacity=".55"/></svg>`;
  const EYES = `<svg viewBox="0 0 40 14" aria-hidden="true"><g fill="#ffd34d"><ellipse cx="8" cy="7" rx="6" ry="5"/><ellipse cx="32" cy="7" rx="6" ry="5"/></g>
    <g fill="#0b0712"><ellipse cx="9" cy="7" rx="1.6" ry="4"/><ellipse cx="33" cy="7" rx="1.6" ry="4"/></g></svg>`;

  // ---------- 背景（コンテンツの後ろ）と前景（演出） ----------
  let bg, fx;
  function buildLayers() {
    const snow = Array.from({length: 22}, () =>
      `<i style="--x:${R(0, 100).toFixed(1)}vw;--d:${R(9, 18).toFixed(1)}s;--dl:-${R(0, 18).toFixed(1)}s;--s:${R(2, 4.5).toFixed(1)}px;--dx:${R(-30, 30).toFixed(0)}px"></i>`).join("");
    const fence = Array.from({length: 26}, (_, i) => {
      const x = i * 24 + 6;
      return `<path d="M${x} 60 V14 l-4 6 4-14 4 14 -4-6"/>${i % 3 === 1 ? `<path d="M${x} 30 q8 -10 0 -16 q-6 4 0 8"/>` : ""}`;
    }).join("");
    bg = make("h-bg", `
      <div class="h-moon"></div>
      <svg class="h-branch" viewBox="0 0 160 140" aria-hidden="true"><path d="M-6 30 Q40 34 70 22 Q96 12 120 18 Q138 22 140 36 Q140 46 130 44 Q124 40 130 34
        M44 30 Q52 52 74 60 Q90 64 92 78 Q90 88 82 84 Q78 78 84 74 M70 22 Q76 6 96 2 M100 15 Q110 -2 128 4 Q136 8 132 14"/></svg>
      <svg class="h-fence" viewBox="0 0 630 60" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 22 H630 M0 50 H630"/>${fence}</svg>
      <div class="h-fog f1"></div><div class="h-fog f2"></div>
      <div class="h-snow">${snow}</div>`);
    fx = make("h-fx");
    document.body.prepend(bg);
    document.body.append(fx);
  }

  const busy = new Set();
  const sheetOpen = () => { const s = document.getElementById("sheet"); return s && !s.hidden; };
  const spawn = (cls, html, ms, vars = {}) => {
    const d = make("h-sp " + cls, html);
    for (const [k, v] of Object.entries(vars)) d.style.setProperty(k, v);
    fx.append(d);
    setTimeout(() => d.remove(), ms);
    return d;
  };
  const once = (key, ms, fn) => { if (busy.has(key)) return false; busy.add(key); setTimeout(() => busy.delete(key), ms); fn(); return true; };

  // コウモリの群れ（左右どちらかから横切る）
  const bats = (n = 3) => once("bats", 6500, () => {
    const ltr = Math.random() < .5, top = R(8, 55);
    for (let i = 0; i < n; i++) {
      spawn("h-bat" + (ltr ? "" : " rtl"), `<div class="bob">${BAT}</div>`, 7000,
        {"--top": `${top + R(-7, 7)}vh`, "--dur": `${R(4.2, 5.6).toFixed(2)}s`, "--dl": `${(i * R(.15, .4)).toFixed(2)}s`, "--sz": `${R(48, 72).toFixed(0)}px`, "--amp": `${R(14, 34).toFixed(0)}px`});
    }
  });
  // 扉を開けたとき：扉からコウモリが飛び出す
  const batsFrom = (x, y, n = 4) => {
    for (let i = 0; i < n; i++) {
      const a = R(-160, -20) * Math.PI / 180, dist = R(160, 320);
      spawn("h-burst", BAT, 1500, {"--x": `${x}px`, "--y": `${y}px`, "--tx": `${(Math.cos(a) * dist).toFixed(0)}px`, "--ty": `${(Math.sin(a) * dist).toFixed(0)}px`,
        "--sz": `${R(34, 52).toFixed(0)}px`, "--dl": `${(i * .06).toFixed(2)}s`});
    }
  };
  // 前を歩くキャラクター（画面の下、タブの上を横切る）
  const walker = () => once("walk", 20000, () => {
    spawn("h-walk" + (Math.random() < .5 ? " rtl" : ""), `<div class="flip"><div class="bob">${WALKER}</div></div>`, 19000, {"--dur": `${R(15, 18).toFixed(1)}s`});
  });
  const cat = () => once("walk", 14000, () => {
    spawn("h-cat" + (Math.random() < .5 ? " rtl" : ""), `<div class="flip"><div class="bob">${CAT}</div></div>`, 13000, {"--dur": `${R(9, 12).toFixed(1)}s`});
  });
  // 暗がりで光る目（まばたきして消える）
  const eyes = () => once("eyes", 3500, () => {
    const n = Math.random() < .4 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      spawn("h-eyes", EYES, 3400, {"--x": `${pick([R(2, 18), R(78, 92)]).toFixed(0)}vw`, "--y": `${R(18, 78).toFixed(0)}vh`, "--sz": `${R(34, 54).toFixed(0)}px`, "--dl": `${(i * .5).toFixed(1)}s`});
    }
  });
  // 画面の端からゆうれいがのぞく
  const peek = () => once("ghost", 6000, () => {
    const right = Math.random() < .6;
    spawn("h-peek" + (right ? "" : " left"), `${GHOST}<span class="bubble">ばあっ！</span>`, 5000, {"--y": `${R(26, 60).toFixed(0)}vh`});
  });
  // 上からクモがスーッと降りてくる
  const spider = (big = false) => once("spider", 7000, () => {
    spawn("h-spider" + (big ? " big" : ""), `<div class="sw">${SPIDER}</div>`, 6400, {"--x": `${R(12, 88).toFixed(0)}vw`, "--drop": big ? "40vh" : `${R(18, 34).toFixed(0)}vh`});
  });
  // 大きいおどかし（扉を抜けた直後にときどき）
  const ghostDrop = () => once("ghost", 4200, () => {
    spawn("h-flash", "", 900);
    spawn("h-drop", `<div class="shake">${GHOST}<span class="bubble">ばあっ！</span></div>`, 3200);
    buzz([30, 40, 90]);
  });
  const bigScare = () => { if (sheetOpen()) return; (Math.random() < .5 ? ghostDrop : () => { spider(true); buzz(40); })(); };

  const AMBIENT = [bats, bats, walker, cat, eyes, eyes, peek, () => spider(false)];
  let ambientTimer = 0;
  const ambient = () => {
    clearTimeout(ambientTimer);
    ambientTimer = setTimeout(() => {
      if (!document.hidden && !sheetOpen()) pick(AMBIENT)();
      ambient();
    }, R(7000, 14000));
  };

  // 確かめる用（ブラウザのコンソールから HAUNT.walker() などで呼べる）
  window.HAUNT = {bats, walker, cat, eyes, peek, spider, ghostDrop};

  // ---------- 夜のモードに切り替える ----------
  let on = false;
  function activate(intro) {
    if (on) return;
    on = true;
    root.classList.add("haunted");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = "#0c0716";
    if (reduce) return; // 動きを減らす設定の端末は、色と飾りだけ
    buildLayers();
    if (intro) { setTimeout(() => bats(6), 200); setTimeout(walker, 2600); }
    else setTimeout(() => pick([bats, peek, eyes])(), 2500);
    ambient();
  }

  // 扉・地図の扉・入口の扉を押したら、コウモリが飛び出す
  document.addEventListener("click", e => {
    if (!on || reduce) return;
    const t = e.target.closest(".door, .m-node, .op-enter");
    if (!t) return;
    const r = t.getBoundingClientRect();
    batsFrom(r.left + r.width / 2, r.top + r.height * .4, t.classList.contains("op-enter") ? 7 : 4);
    buzz(15);
  }, true);
  // 次の部屋へ進んだら、ときどきおどかす（app.js が lab:go を出す）
  let lastBig = 0;
  document.addEventListener("lab:go", e => {
    if (!on || reduce) return;
    if (e.detail === "exit") { setTimeout(() => bats(8), 500); setTimeout(walker, 1800); return; }
    if (Date.now() - lastBig > 15000 && Math.random() < .45) { lastBig = Date.now(); setTimeout(bigScare, 650); }
  });

  // ---------- 30秒前からのカウントダウン ----------
  let cd = null, last = -1;
  const RING = 2 * Math.PI * 54;
  function startCountdown() {
    cd = make("cd", `
      <div class="cd-img"><img src="img/opening.jpg" alt=""></div>
      <div class="cd-shade"></div>
      <div class="cd-body">
        <p class="cd-kicker">まもなく、門が開きます</p>
        <div class="cd-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="cd-track" cx="60" cy="60" r="54"/><circle class="cd-prog" cx="60" cy="60" r="54"/></svg>
          <span class="cd-num" aria-live="off"></span></div>
        <p class="cd-sub"></p>
      </div>
      <div class="cd-welcome"><p class="cd-w1">ようこそ</p><p class="cd-w2">ラビリンスへ</p><p class="cd-tap">タップして進む</p></div>
      <div class="cd-flash"></div>`);
    cd.setAttribute("role", "dialog");
    cd.setAttribute("aria-modal", "true");
    cd.setAttribute("aria-label", "入場までのカウントダウン");
    cd.querySelector(".cd-sub").textContent = ENTRY.label;
    cd.querySelector(".cd-prog").style.strokeDasharray = RING;
    document.body.append(cd);
    requestAnimationFrame(() => cd.classList.add("in"));
  }
  function setNum(s) {
    if (s === last) return;
    last = s;
    const num = cd.querySelector(".cd-num");
    num.textContent = s;
    num.classList.remove("pop"); void num.offsetWidth; num.classList.add("pop");
    cd.querySelector(".cd-prog").style.strokeDashoffset = RING * (1 - s / COUNT_FROM);
    cd.classList.toggle("final", s <= 10);
    cd.classList.toggle("last3", s <= 3);
    if (s <= 10) buzz(s <= 3 ? 70 : 30);
  }
  function reveal() {
    cd.classList.add("reveal");
    buzz([80, 60, 180]);
    setTimeout(() => activate(true), 900);
    const close = () => {
      if (!cd || cd.classList.contains("leaving")) return;
      cd.classList.add("leaving");
      const el = cd; cd = null;
      setTimeout(() => el.remove(), 800);
    };
    setTimeout(() => cd && cd.addEventListener("click", close), 1200);
    setTimeout(close, 6000);
  }

  // ---------- 時刻を見張る ----------
  let state = Date.now() >= AT ? "on" : "wait";
  if (state === "on") activate(false);
  else {
    const watch = setInterval(() => {
      const ms = AT - Date.now();
      if (state === "wait") {
        if (ms <= 0) { state = "on"; activate(true); clearInterval(watch); } // 画面を閉じていた間に過ぎた
        else if (ms <= COUNT_FROM * 1000) { state = "count"; startCountdown(); setNum(Math.ceil(ms / 1000)); }
      } else if (state === "count") {
        if (ms <= 0) { state = "on"; reveal(); clearInterval(watch); }
        else setNum(Math.ceil(ms / 1000));
      }
    }, 200);
  }
})();
