// ethan-site: three jobs (the 3D walk itself is pavilion.js).
//   1. RENDER       build the cards from content.js
//   4. ROOMS        a tab on the counter's board opens its room; the three tabs stay on top of it
//   5. STAGE        one locked screen; each scroll, swipe or key walks one step: street, inside, counter, register
const SITE = window.SITE;
const $ = (selector, root = document) => root.querySelector(selector);
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// ---------- 1. RENDER ----------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const niceDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };

// The latte timeline: one round cup per date, stacked; a native range slider picks which one shows (keys and
// screen readers work for free). The cups cross-fade in CSS.
function timeline(item) {
  const box = el("div", "timeline");
  const cups = el("div", "tl-cups");
  cups.setAttribute("role", "img");
  const imgs = item.timeline.map((shot) => {
    const img = el("img");
    img.loading = "lazy"; // About me's media waits for its room (review 2026-12-03, about.mjs A20)
    img.src = shot.src;
    img.alt = "";
    return img;
  });
  cups.append(...imgs);
  const range = el("input");
  range.type = "range";
  range.min = 0;
  range.max = imgs.length - 1;
  range.value = 0;
  range.setAttribute("aria-label", "Latte art over time");
  const date = el("p", "tl-date");
  const ends = el("p", "tl-ends");
  ends.append(el("span", "", niceDate(item.timeline[0].date).replace(/, \d+$/, "")), el("span", "", niceDate(item.timeline.at(-1).date).replace(/, \d+$/, "")));
  const show = () => {
    const i = +range.value, when = niceDate(item.timeline[i].date);
    imgs.forEach((img, j) => img.classList.toggle("on", j === i));
    date.textContent = when;
    range.setAttribute("aria-valuetext", when);
    cups.setAttribute("aria-label", `My latte art on ${when}`);
  };
  range.addEventListener("input", show);
  show();
  // Plays by itself (pick 20): one date every 0.3 s (as fast as his hand, Ethan 2026-11-28) while its card is in front and its room is open, round and round.
  // data-playing = the first pass is not done yet, so the card stack waits (ring() reads it). A real touch, key or
  // focus on the slider stops it for good: the slider is its own stop control. Reduced motion: manual only.
  if (!reduced) {
    box.dataset.playing = "";
    let stopped = false, steps = 0;
    const stop = (e) => { if (e.isTrusted) { stopped = true; delete box.dataset.playing; } };
    for (const t of ["pointerdown", "keydown", "input", "focus"]) range.addEventListener(t, stop);
    const tick = setInterval(() => {
      if (stopped) return clearInterval(tick);
      if (document.hidden || current !== box.closest(".room") || !box.closest(".card.front")) return;
      range.value = (+range.value + 1) % imgs.length; // setting value fires no input event, so show() by hand
      show();
      if (++steps >= imgs.length) delete box.dataset.playing;
    }, 300);
  }
  box.append(cups, date, range, ends, el("p", "tl-hint", "Slide to see my progress"));
  return box;
}

// A trading card that tilts toward the pointer (no shine: Ethan, 2026-11-20). Still in reduced motion.
function holo(item) {
  const box = el("div", "holo");
  const tilt = el("div", "holo-tilt");
  const img = el("img");
  img.loading = "lazy";
  img.src = item.holo;
  img.alt = item.holoLabel;
  tilt.append(img);
  box.append(tilt);
  if (!reduced) {
    box.addEventListener("pointermove", (e) => {
      const b = box.getBoundingClientRect();
      tilt.style.setProperty("--x", ((e.clientX - b.left) / b.width).toFixed(3));
      tilt.style.setProperty("--y", ((e.clientY - b.top) / b.height).toFixed(3));
      box.classList.add("live");
    });
    box.addEventListener("pointerleave", () => box.classList.remove("live"));
  }
  return box;
}

// His sister's drawing: the plain photo (the King of Spades + sparks drawn on top went 2026-11-21, pick 22).
function duel(item) {
  const box = el("div", "duel");
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", item.drawingLabel);
  const img = el("img");
  img.loading = "lazy";
  img.src = item.drawing;
  img.alt = "";
  box.append(img);
  return box;
}

function media(item) {
  if (item.timeline) return timeline(item);
  if (item.holo) return holo(item);
  if (item.drawing) return duel(item);
  if ("photo" in item) { // a photo slot: nothing until the file is set (never an empty box)
    if (!item.photo) return null;
    if (item.photo.endsWith(".mp4")) { // a silent clip (Sports, 2026-12-02); its still = the same name .jpg, reduced motion waits on it
      const v = el("video", "media");
      v.dataset.src = item.photo; // openRoom sets src + poster: a video in a closed room still downloads (about.mjs A20)
      v.dataset.poster = item.photo.replace(/\.mp4$/, ".jpg");
      v.setAttribute("aria-label", item.photoAlt);
      v.muted = v.loop = v.playsInline = true;
      v.autoplay = !reduced;
      v.controls = reduced;
      return v;
    }
    const img = el("img", "media");
    img.loading = "lazy";
    img.src = item.photo;
    img.alt = item.photoAlt;
    return img;
  }
  if (!item.media) return el("div", "slot", item.need);
  const isVideo = /\.(mp4|webm)$/.test(item.media);
  const node = el(isVideo ? "video" : "img", "media");
  node.src = item.media;
  if (isVideo) {
    node.muted = node.loop = node.playsInline = true;
    node.autoplay = !reduced;
    node.controls = reduced;
  } else {
    node.alt = item.name;
    node.loading = "lazy";
  }
  return node;
}

function card(item) {
  const node = el("article", item.featured ? "card featured" : "card");
  if (item.draft) node.dataset.draft = "";
  node.append(...[media(item)].filter(Boolean), el("p", "tag", item.tag), el("h3", "", item.name));
  if (item.line) node.append(el("p", "line", item.line));
  if (item.watched) {
    const list = el("ul", "watched");
    list.append(...item.watched.map((title) => el("li", "", title)));
    node.append(list);
  }
  if (item.credit) node.append(el("p", "credit", item.credit));
  if (item.link) {
    const a = el("a", "link", "Open");
    a.href = item.link;
    a.setAttribute("aria-label", `Open ${item.name}`);
    node.append(a);
  }
  return node;
}

// Phase 6 slots (PLAN-alex-feedback.md): each one does nothing until content.js has the file.
$(".plain-link").textContent = SITE.plainLinkText;
// His handwriting: the traced pen scan replaces the printed words; the words become its alt (screen readers, no CSS).
function handwrite(node, src) {
  if (!node || !src) return;
  const img = el("img", "hand");
  img.src = src;
  img.alt = node.textContent.trim();
  node.replaceChildren(img);
}
handwrite($("#street .step-cue"), SITE.hand?.cue);
for (const [id, src] of Object.entries(SITE.hand?.tabs || {})) handwrite($(`.stop[data-stop="${id}"] .stop-name`), src);
// a photo of him making coffee, pinned on the cork board beside the Florence one
if (SITE.bio?.photo2) {
  const fig = el("figure", "bio-photo two"), img = el("img");
  img.src = SITE.bio.photo2;
  img.alt = SITE.bio.photo2Alt;
  fig.append(el("span", "tape"), img);
  fig.firstChild.setAttribute("aria-hidden", "true");
  $(".cork .bio-photo").after(fig);
}

// The Experience room (PLAN-experience.md): one order ticket per job, clipped to a steel rail.
// Each ticket has a small ink drawing that plays once when the room opens (CSS, styles.css "tickets"): every
// part's own style IS the finished frame, the animations only run FROM the start, so reduced motion = finished.
// --d = when that part starts, in seconds after its ticket lands.
const HEART = "M0 2.6C-1.6-1.4-6-0.6-6 2.6C-6 5.4-2.6 7.4 0 9.6C2.6 7.4 6 5.4 6 2.6C6-0.6 1.6-1.4 0 2.6Z";
const TICKET_ART = {
  // The Roasters Pack: 1,500+ prospects pour into a filter cone, a few drip into the cup = the sift sheet
  pourover: `
    <text x="34" y="22" text-anchor="middle" class="pop" style="--d:0s">1,500+</text>
    <text x="34" y="31" text-anchor="middle" class="pop soft" style="--d:.1s">prospects</text>
    ${[84, 89, 94, 99, 104, 109, 114, 92, 106, 100].map((x, i) => `<circle class="bean" cx="${x}" cy="${8 + (i % 3) * 2}" r="1.3" style="--d:${(0.3 + i * 0.09).toFixed(2)}s"/>`).join("")}
    <path pathLength="1" d="M72 18H128L110 46H90Z" style="--d:0s"/>
    <path pathLength="1" d="M84 24L95 41M100 24V41M116 24L105 41" class="faint" style="--d:.2s"/>
    ${[0, 1, 2].map((i) => `<circle class="drip" cx="100" cy="51" r="1.5" style="--d:${(1.2 + i * 0.3).toFixed(1)}s"/>`).join("")}
    <path pathLength="1" d="M82 60H118L114 84H86Z" style="--d:.4s"/>
    <path pathLength="1" d="M117 65Q126 65 125 72Q124 78 115 78" style="--d:.6s"/>
    <text x="164" y="72" text-anchor="middle" class="pop" style="--d:2.1s">150+</text>
    <text x="164" y="81" text-anchor="middle" class="pop soft" style="--d:2.2s">sift sheet</text>`,
  // Tatari: a TV (TV and streaming ad analytics) with a chart drawing across it, then who saw it
  tv: `
    <path pathLength="1" d="M88 14L78 3M112 14L122 3" style="--d:.2s"/>
    <rect pathLength="1" x="52" y="14" width="96" height="58" rx="7" style="--d:0s"/>
    <rect pathLength="1" x="60" y="21" width="80" height="44" rx="3" class="faint" style="--d:.3s"/>
    <path pathLength="1" d="M70 72L66 80M130 72L134 80" style="--d:.4s"/>
    <polyline pathLength="1" class="thick" points="66,58 78,50 90,53 102,40 114,44 126,30 134,32" style="--d:.8s"/>
    <circle class="pop dot" cx="134" cy="32" r="2.4" style="--d:1.6s"/>
    <text x="100" y="88" text-anchor="middle" class="pop" style="--d:1.9s">EXEC TEAM</text>`,
  // MLSN MiniDavis: the UC Davis water tower, 5 residents, a search for "timber" finds the memory "gathered two logs"
  town: `
    <path pathLength="1" d="M8 82H192" class="faint" style="--d:0s"/>
    <path pathLength="1" d="M22 82L30 46M50 82L42 46M27 66H45" style="--d:.1s"/>
    <rect pathLength="1" x="24" y="27" width="24" height="19" rx="3" style="--d:.3s"/>
    <path pathLength="1" d="M22 27L36 15L50 27" style="--d:.5s"/>
    ${[64, 76, 88, 100, 112].map((x, i) => `<g class="pop" style="--d:${(0.6 + i * 0.12).toFixed(2)}s"><circle cx="${x}" cy="66" r="3"/><path d="M${x} 69V77M${x - 3} 82L${x} 77L${x + 3} 82M${x - 3} 72H${x + 3}"/></g>`).join("")}
    <rect pathLength="1" x="126" y="10" width="64" height="17" rx="3" style="--d:1.3s"/>
    <text x="158" y="21.5" text-anchor="middle" class="pop" style="--d:1.5s">“timber”</text>
    <path pathLength="1" d="M158 30V42M154 38L158 42L162 38" style="--d:1.8s"/>
    <rect pathLength="1" x="126" y="45" width="64" height="25" rx="3" class="lit" style="--d:2.1s"/>
    <text x="158" y="55.5" text-anchor="middle" class="pop" style="--d:2.2s">gathered</text>
    <text x="158" y="64.5" text-anchor="middle" class="pop" style="--d:2.3s">two logs</text>`,
  // Youphoria: an Instagram grid of 14 posts; 7 hearts come up, 6 of them (85.7%) were the team's own and fade
  phone: `
    <rect pathLength="1" x="78" y="3" width="44" height="84" rx="6" style="--d:0s"/>
    <path pathLength="1" d="M95 8H105" style="--d:.2s"/>
    ${Array.from({ length: 14 }, (_, i) => `<rect class="pop tile" x="${83 + (i % 3) * 12}" y="${13 + Math.floor(i / 3) * 12}" width="10" height="10" rx="1" style="--d:${(0.3 + i * 0.05).toFixed(2)}s"/>`).join("")}
    ${[[140, 66], [150, 50], [162, 70], [172, 46], [184, 62], [158, 28], [178, 18]].map(([x, y], i) =>
      `<g transform="translate(${x} ${y})"><path class="${i === 5 ? "heart real" : "heart fake"}" d="${HEART}" style="--d:${(1.1 + i * 0.12).toFixed(2)}s"/></g>`).join("")}
    <text x="38" y="44" text-anchor="middle" class="pop big" style="--d:2.9s">85.7%</text>
    <text x="38" y="55" text-anchor="middle" class="pop soft" style="--d:3s">our own likes</text>`,
  // Shiro Noir: a matcha bowl and a bamboo whisk, drawn in the same ink as the other tickets
  matcha: `
    <path pathLength="1" d="M62 49C62 39 138 39 138 49C138 59 62 59 62 49Z" style="--d:0s"/>
    <path pathLength="1" d="M62 49Q66 78 88 81H112Q134 78 138 49M88 81V85H112V81" style="--d:.2s"/>
    <path pathLength="1" d="M112 32L125 7Q128 4 131 8L120 35Z" style="--d:.4s"/>
    <path pathLength="1" d="M112 32L120 35M110 36L118 39" class="thick" style="--d:.6s"/>
    <path pathLength="1" d="M112 34Q101 35 95 48M114 35Q106 39 103 51M117 36Q113 43 111 52M120 35Q124 43 119 50" style="--d:.8s"/>
    <path pathLength="1" d="M75 49Q82 46 89 49M126 49H130" class="faint" style="--d:1s"/>`,
};

function ticket(item, i) {
  const li = el("li", "hang");
  li.style.setProperty("--i", i);
  const node = el("article", "ticket");
  if (item.draft) node.dataset.draft = "";
  const top = el("p", "t-top", `No. ${String(i + 1).padStart(2, "0")}`);
  top.append(el("time", "", item.dates));
  const role = el("p", "t-role");
  role.append(el("b", "", item.role), ` · ${item.about}`);
  const items = el("ul", "t-items");
  for (const line of item.items) {
    const row = el("li");
    row.append(...line.split("**").map((part, k) => (k % 2 ? bold(part) : part))); // **words** = bold
    items.append(row);
  }
  node.append(top);
  node.insertAdjacentHTML("beforeend", `<svg class="t-art" viewBox="0 0 200 90" aria-hidden="true">${TICKET_ART[item.draw] || ""}</svg>`);
  node.append(el("h3", "", item.name), role, items);
  if (item.note?.src) { // his handwritten note (Phase 6.2), only once the scan exists
    const note = el("img", "t-hand");
    note.src = item.note.src;
    note.alt = item.note.says;
    node.append(note);
  }
  if (item.stub?.text) {
    const stub = el("button", "stub");
    stub.type = "button";
    stub.setAttribute("aria-label", `Tear off: ${item.stub.text}`);
    stub.append(el("span", "stub-tag", "Takeaway"), el("span", "stub-text", item.stub.text));
    node.append(stub);
  }
  li.append(node);
  return li;
}

// The tear-off stubs (pick 18, mode A "Takeaway"): each ticket ends in a stub under a dotted perforation, readable
// before tearing. A click, Enter / Space (it is a button) or a drag past TEAR_PX tears it: the ticket's paper is cut
// at the perforation (.torn, styles.css) and a copy of the stub (.stub-fly) rips off and flies into the next hole of the
// coffee punch card by the room's title (PLAN-feedback-2026-12-01 D). All holes punched = content.js punch.done + a
// "Let’s get coffee!" link with the register button's own mailto (the email card opens from it, see below). Tearing
// stays optional: every takeaway reads untorn. Reduced motion: punched at once. Reopening the room resets it all.
const TEAR_PX = 40;
function tearable(room) {
  const stubs = [...room.querySelectorAll(".stub")];
  if (!stubs.length) return;
  const card = el("div", "punch"), holes = el("ol", "punch-holes"), news = el("p", "sr-only tear-news");
  const done = el("p", "punch-done", SITE.punch.done), prize = el("a", "button punch-prize", "Let’s get coffee!");
  holes.setAttribute("aria-hidden", "true");
  holes.append(...stubs.map(() => el("li", "hole")));
  prize.href = $("#register .desk .button").getAttribute("href"); // never typed twice
  done.hidden = prize.hidden = true;
  card.append(el("p", "punch-hint", SITE.punch.hint), holes, done, prize);
  news.setAttribute("aria-live", "polite");
  $(".room-head", room).append(card, news);
  const cut = (s, on) => { // hide the stub's strip of paper: the ticket now ends at the perforation
    const t = s.closest(".ticket");
    t.style.setProperty("--cut", `${t.offsetHeight - s.offsetTop}px`);
    t.classList.toggle("tearing", on);
  };
  const lift = (s) => { // a copy of the stub, laid exactly over it, free to move (fixed, outside the ticket's mask)
    const b = s.getBoundingClientRect(), fly = s.cloneNode(true);
    fly.className = "stub stub-fly";
    fly.inert = true;
    fly.setAttribute("aria-hidden", "true");
    Object.assign(fly.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    room.append(fly);
    cut(s, true);
    return fly;
  };
  const tear = (s, fly, byKey) => {
    const t = s.closest(".ticket");
    if (t.classList.contains("torn")) return; // once
    fly ||= lift(s);
    t.classList.add("torn");
    s.disabled = true;
    const hole = holes.querySelector(".hole:not(.punched)"), n = holes.querySelectorAll(".punched").length + 1;
    hole.classList.add("punched");
    const next = stubs.find((k) => !k.disabled), full = !next;
    news.textContent = `Torn: ${$(".stub-text", s).textContent} ${full ? `${SITE.punch.done}!` : `Punched ${n} of ${stubs.length}.`}`;
    const win = () => { // Ethan 2026-12-01: the last hole is stamped first, THEN the sparks and the prize
      done.hidden = prize.hidden = false;
      card.classList.add("full");
      prize.focus({ preventScroll: !byKey });
      sparkle(hole);
    };
    if (next) next.focus({ preventScroll: !byKey });
    if (reduced) { fly.remove(); if (full) win(); return; }
    const a = fly.getBoundingClientRect(), b = hole.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    hole.classList.add("landing"); // punched once the stub gets there
    fly.animate([{ transform: fly.style.transform || "none" }, { transform: "translate(6px, 30px) rotate(-7deg)", offset: 0.3 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${n % 2 ? 8 : -8}deg) scale(${b.width / a.width})`, opacity: 0.4 }],
      { duration: 900, easing: "ease-in-out", fill: "forwards" }).finished.then(() => { fly.remove(); hole.classList.remove("landing"); if (full && hole.classList.contains("punched")) win(); }, () => {}); // win: not if the room was reset mid-flight
  };
  for (const s of stubs) {
    let drag = null, swallow = false;
    s.addEventListener("pointerdown", (e) => {
      swallow = false;
      if (e.isPrimary && e.button === 0 && !s.disabled) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, fly: null, far: false };
    });
    s.addEventListener("pointermove", (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.fly) {
        if (Math.hypot(dx, dy) < 6) return; // a wobbly click is still a click
        s.setPointerCapture(e.pointerId);
        drag.fly = lift(s);
      }
      drag.fly.style.transform = `translate(${dx}px, ${dy}px) rotate(${(dx / 25).toFixed(1)}deg)`; // follows the hand
      drag.far = Math.hypot(dx, dy) >= TEAR_PX;
    });
    const end = (e, cancel) => {
      if (!drag || drag.id !== e.pointerId) return;
      const { fly, far } = drag;
      drag = null;
      if (!fly) return;
      swallow = !cancel; // the click that follows a drag is not a second tear
      if (far && !cancel) return tear(s, fly);
      const back = () => { fly.remove(); cut(s, false); };
      if (reduced) return back();
      fly.animate([{ transform: fly.style.transform }, { transform: "none" }], { duration: 250, easing: EASE_OUT }).finished.then(back, back);
    };
    s.addEventListener("pointerup", (e) => end(e, false));
    s.addEventListener("pointercancel", (e) => end(e, true));
    s.addEventListener("lostpointercapture", (e) => { if (e.target === s) end(e, true); }); // see the setPointerCapture Gotcha
    s.addEventListener("click", (e) => {
      if (swallow && e.detail) { swallow = false; return; }
      tear(s, null, !e.detail); // detail 0 = Enter / Space
    });
  }
  room.untear = () => {
    for (const f of room.querySelectorAll(".stub-fly")) f.remove();
    for (const s of stubs) { s.disabled = false; s.closest(".ticket").classList.remove("torn", "tearing"); }
    for (const h of holes.children) h.classList.remove("punched", "landing");
    done.hidden = prize.hidden = true;
    card.classList.remove("full");
    news.textContent = "";
  };
}

// The punch card's confetti: the old Click Spark (cut 2026-11-21, back 2026-12-01, Ethan) in brass + coffee colours,
// bursting out of the last hole once it is stamped. One 2D canvas, shown only while they fly, never takes a click.
// data-from = where they started (experience.mjs S16). Reduced motion: none.
const SPARK_COLOURS = ["#C9A24A", "#8A5A2B", "#E7C77A", "#3A2E24", "#B07A3A", "#F2E8DA"];
let sparkCanvas = null, sparks = [], sparkRaf = 0;
function sparkle(at) {
  if (reduced) return;
  if (!sparkCanvas) { sparkCanvas = el("canvas", "sparks"); sparkCanvas.setAttribute("aria-hidden", "true"); document.body.append(sparkCanvas); }
  const r = devicePixelRatio || 1, ctx = sparkCanvas.getContext("2d"), box = at.getBoundingClientRect();
  sparkCanvas.width = innerWidth * r; sparkCanvas.height = innerHeight * r;
  ctx.setTransform(r, 0, 0, r, 0, 0);
  const x = box.left + box.width / 2, y = box.top + box.height / 2, t0 = performance.now();
  sparkCanvas.dataset.from = `${Math.round(x)},${Math.round(y)}`;
  sparkCanvas.hidden = false;
  for (let i = 0; i < 14; i++) sparks.push({ x, y, a: (i / 14) * 2 * Math.PI + (Math.random() - 0.5) * 0.4, reach: 0.7 + Math.random() * 0.6, c: SPARK_COLOURS[i % SPARK_COLOURS.length], t0 });
  if (!sparkRaf) sparkRaf = requestAnimationFrame(drawSparks);
}
function drawSparks(now) {
  sparkRaf = 0;
  const ctx = sparkCanvas.getContext("2d");
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.lineWidth = 2.2; ctx.lineCap = "round";
  sparks = sparks.filter((s) => {
    const p = (now - s.t0) / 600;
    if (p >= 1) return false;
    const k = 1 - (1 - p) ** 3, d = 52 * s.reach * k, len = 18 * (1 - k);
    ctx.strokeStyle = s.c;
    ctx.beginPath();
    ctx.moveTo(s.x + Math.cos(s.a) * d, s.y + Math.sin(s.a) * d);
    ctx.lineTo(s.x + Math.cos(s.a) * (d + len), s.y + Math.sin(s.a) * (d + len));
    ctx.stroke();
    return true;
  });
  if (sparks.length) sparkRaf = requestAnimationFrame(drawSparks);
  else sparkCanvas.hidden = true;
}

// My Builds (PLAN-blends.md, PLAN-open-bags.md, REDESIGN Chat 5): one open kraft coffee bag per build on an oak shelf,
// everything printed on it (no click). No drawing on a bag (Ethan 2026-11-26: only the tickets keep their line art;
// the screenshot is the bag's picture).
// an OPEN bag: crimped seal and foil valve on top, the site's screenshot in the bag's clear window, then the paper
// label: a colour band (tag, name) over a paper sheet (the line, the roast notes, the link if any). The kraft is CSS.
const BAG_SHELL = `<span class="bag-seal" aria-hidden="true"></span><span class="bag-valve" aria-hidden="true"></span>`;

const newTab = (href, text = "") => { const a = el("a", "", text); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };

function bag(item, i) {
  const li = el("li", "bag-slot");
  li.style.setProperty("--i", i);
  const node = el("article", "bag");
  node.style.setProperty("--label", item.label);
  if (item.draft) node.dataset.draft = "";
  node.insertAdjacentHTML("afterbegin", BAG_SHELL);
  if (item.photo) {
    const win = el("figure", "bag-window"), img = el("img");
    img.src = item.photo;
    img.alt = `${item.name}, a screenshot`;
    img.loading = "lazy"; // openRoom turns these eager, so the windows are never blank when the bags land
    // PLAN-feedback-2026-12-01 C: the screenshot IS the link (new tab); blends.mjs O4
    if (item.link) { const a = newTab(item.link); a.className = "bag-shot"; a.append(img); win.append(a); } else win.append(img);
    node.append(win);
  }
  const label = el("div", "bag-label"), band = el("div", "bag-band"), sheet = el("div", "bag-sheet");
  const words = el("div", "bag-words");
  words.append(el("p", "bag-tag", item.tag), el("h3", "bag-name", item.name));
  band.append(words);
  const notes = el("ul", "bag-notes");
  notes.setAttribute("aria-label", "Roast notes");
  notes.append(...item.notes.map((n) => el("li", "", n)));
  sheet.append(el("p", "bag-line", item.line), notes);
  if (item.link) {
    const a = newTab(item.link, /-showcase$/.test(item.link) ? "See the showcase ↗" : /github\.com/.test(item.link) ? "See it on GitHub ↗" : `Open ${item.name} ↗`); // a showcase repo has no code (review 2026-12-03)
    a.className = "bag-link";
    sheet.append(a);
  }
  if (item.caseStudy) { // same tab: it is part of this site (blends.mjs O4)
    const a = el("a", "bag-case", "Read the case study →");
    a.href = item.caseStudy;
    sheet.append(a);
  }
  label.append(band, sheet);
  node.append(label);
  li.append(node);
  return li;
}

// the drum roaster: the idea Ethan is working through now, printed whole on its tag (no click)
function roaster(room) {
  const r = SITE.roasting, tag = $(".roast-tag", room), notes = el("ul", "bag-notes");
  $(".roast-what", tag).textContent = r.title;
  notes.setAttribute("aria-label", "Roast notes");
  notes.append(...r.notes.map((n) => el("li", "", n)));
  tag.append(el("span", "roast-line", r.line), notes);
}

for (const id of Object.keys(SITE.rooms)) {
  const r = SITE.rooms[id];
  if (r.tickets) { $(`#${id} .tickets`).append(...SITE[id].map(ticket)); tearable(document.getElementById(id)); }
  else if (r.bags) { $(`#${id} .roaster-slot`).before(...SITE[id].map(bag)); roaster(document.getElementById(id)); }
  else $(`#${id} .cards`).append(...SITE[id].map(card));
}

// The fanned tarot card stack: CSS places every card from ONE number, --turn
// (card i is in front when --turn = i), and glides it over the floor sigil.
// Untouched, it turns one card every TURN_S seconds while its room is open; any click, key or swipe in the room
// stops that for good. Only the front card's insides work; a back card is one big "turn me to the front" target.
const TURN_S = 4;
// The floor sigil, after Ethan's photos (assets/inbox/ref-spell-circle-*.png), drawn here, not traced: rims with two
// bands of rune marks, two squares (an 8-point star), a ring of triangles round an octagon, an inner circle, a square
// and a diamond. The cards stand on the r=83 circle (= --R). Runes come from a seeded random, so every load matches.
const SPELL = (() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const f = (n) => +n.toFixed(1);
  const pt = (r, a) => `${f(r * Math.cos(a))} ${f(r * Math.sin(a))}`;
  const circle = (r) => `M${r} 0A${r} ${r} 0 1 0 ${-r} 0A${r} ${r} 0 1 0 ${r} 0`;
  const poly = (r, k, a0 = 0) => "M" + Array.from({ length: k }, (_, i) => pt(r, a0 + (i / k) * 2 * Math.PI)).join("L") + "Z";
  // one band of runes between radii r0 and r1: glyphs of 2-4 short strokes in a small (u, v) box, now and then "|||"
  const STROKES = [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0, 1, 0], [0, 1, 1, 1], [0, 0, 1, 1], [0, 1, 1, 0], [0.5, 0, 0.5, 1], [0, 0.5, 1, 0.5], [0, 0, 0.5, 0.5], [0.5, 1, 1, 0.5]];
  const band = (r0, r1, w, gap) => {
    const rm = (r0 + r1) / 2, at = (a, u, v) => pt(r0 + v * (r1 - r0), a + (u * w) / rm);
    let d = "";
    for (let a = 0; a < 2 * Math.PI - (w + gap) / rm; a += (w + gap) / rm) {
      if (rnd() < 0.08) { for (const u of [0.15, 0.5, 0.85]) d += `M${at(a, u, 0)}L${at(a, u, 1)}`; continue; }
      for (let s = 0, k = 2 + Math.floor(rnd() * 3); s < k; s++) {
        const [u0, v0, u1, v1] = STROKES[Math.floor(rnd() * STROKES.length)];
        d += `M${at(a, u0, v0)}L${at(a, u1, v1)}`;
      }
    }
    return d;
  };
  const sq = 72 / Math.SQRT2, tri = Array.from({ length: 8 }, (_, i) => { // triangles on the octagon's edges, pointing out
    const a = ((i + 0.5) / 8) * 2 * Math.PI, h = Math.PI / 8;
    return `M${pt(46, a - h)}L${pt(60, a)}L${pt(46, a + h)}`;
  }).join("");
  const geo = [97, 95.5, 87.5, 83, 76.5, 72, 31, 28.5].map(circle).join("") +
    poly(72, 4, Math.PI / 4) + poly(72, 4) + poly(46, 8, Math.PI / 8) + tri + poly(20, 4, Math.PI / 4) + poly(20, 4);
  const runes = band(88.6, 94.4, 3.4, 1.4) + band(77.4, 82, 2.4, 1.1);
  return `<div class="spell" aria-hidden="true"><svg class="spell-turn" viewBox="-100 -100 200 200">
  <path class="spell-glow" d="${geo}"/><path class="spell-lines" d="${geo}"/><path class="spell-lines runes" d="${runes}"/>
  <circle r="98.6" class="spell-sparks"/>
</svg></div>`;
})();
// A sling-ring portal behind the front card, after Ethan's film stills: a thick band of spark streaks, white-gold on
// the inside edge, orange further out, each streak running along the ring and tilting outward (sparks flung off a
// spinning ring). Three layers, each its own svg spun by CSS on the svg box, so the browser turns a finished picture
// instead of repainting hundreds of lines every frame. Seeded, so it is the same on every load.
const PORTAL = (() => {
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const f = (n) => +n.toFixed(1);
  // count streaks between radii r0..r1, each `len` long along the ring, tilting out by `fly` units at its tail
  const streaks = (count, r0, r1, len, fly) => {
    let d = "";
    for (let i = 0; i < count; i++) {
      const a = rnd() * 2 * Math.PI, r = r0 + (r1 - r0) * rnd() ** 1.5, l = len * (0.4 + rnd()), t = l / r;
      const r2 = r + fly * rnd();
      d += `M${f(r * Math.cos(a))} ${f(r * Math.sin(a))}L${f(r2 * Math.cos(a - t))} ${f(r2 * Math.sin(a - t))}`;
    }
    return d;
  };
  const layer = (k, parts) => `<svg class="${k}" viewBox="-100 -100 200 200">${parts.map(([c, d]) => `<path class="${c}" d="${d}"/>`).join("")}</svg>`;
  return `<div class="ring-portal" aria-hidden="true">
    ${layer("p3", [["pfar", streaks(160, 88, 99, 9, 7)], ["pfar dim", streaks(120, 90, 99, 5, 4)]])}
    ${layer("p2", [["pmid", streaks(260, 82, 92, 12, 4)], ["pmid dim", streaks(160, 80, 94, 8, 3)]])}
    ${layer("p1", [["pcore", streaks(240, 79, 84, 14, 1.5)], ["phot", streaks(120, 79.5, 82, 16, 0.6)]])}
  </div>`;
})();
function ring(room) {
  const box = $(".cards", room), cards = [...box.children], n = cards.length;
  if (n < 2) return;
  box.classList.add("ring");
  box.style.setProperty("--n", n);
  // tarot cards (Ethan, 2026-11-19): each card's numeral at its foot, I, II, III...
  const roman = (k) => ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][k] ?? String(k + 1);
  cards.forEach((c, i) => {
    c.style.setProperty("--i", i);
    const num = el("p", "card-num", roman(i));
    num.setAttribute("aria-hidden", "true");
    c.append(num);
  });
  box.insertAdjacentHTML("afterbegin", '<div class="arch" aria-hidden="true"></div>' + SPELL + PORTAL);
  const portal = $(".ring-portal", box);
  // the portal is sized to the front card's height; a ResizeObserver also catches the room opening (0 tall when hidden)
  const fit = () => { const c = cards.find((k) => k.classList.contains("front")); if (c) portal.style.setProperty("--h", `${c.offsetHeight}px`); };
  const ro = new ResizeObserver(fit);
  cards.forEach((c) => ro.observe(c));
  const nav = el("div", "ring-nav"), at = el("p", "ring-at");
  const prev = el("button", "ring-prev", "‹"), next = el("button", "ring-next", "›");
  prev.type = next.type = "button";
  prev.setAttribute("aria-label", "Previous card");
  next.setAttribute("aria-label", "Next card");
  at.setAttribute("aria-live", "polite");
  nav.append(prev, at, next);
  box.after(nav);

  let turn = 0, touched = false, hover = false, held = 0;
  const by = (d) => {
    turn += d;
    const front = ((Math.round(turn) % n) + n) % n;
    box.style.setProperty("--turn", turn);
    cards.forEach((c, i) => { c.classList.toggle("front", i === front); for (const k of c.children) k.inert = i !== front; });
    at.textContent = `${front + 1} / ${n} · ${$("h3", cards[front]).textContent}`;
    fit();
  };
  const to = (i) => { let d = (i - turn) % n; if (d > n / 2) d -= n; if (d < -n / 2) d += n; by(d); }; // the short way round
  const inRing = (t) => box.contains(t) || nav.contains(t);
  by(0);

  room.addEventListener("pointerdown", () => { touched = true; });
  room.addEventListener("keydown", (e) => {
    touched = true;
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || !inRing(e.target) || e.target.closest("input")) return; // the latte slider keeps its arrows
    e.preventDefault();
    by(e.key === "ArrowLeft" ? -1 : 1);
  });
  prev.addEventListener("click", () => by(-1));
  next.addEventListener("click", () => by(1));
  box.addEventListener("click", (e) => { const c = e.target.closest(".card"); if (c && !c.classList.contains("front")) to(cards.indexOf(c)); });
  box.addEventListener("pointerenter", () => { hover = true; });
  box.addEventListener("pointerleave", () => { hover = false; });
  let drag = null, swallow = false;
  box.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    swallow = false;
    if (e.target.closest("input, textarea, select")) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY,
      start: parseFloat(getComputedStyle(box).getPropertyValue("--turn")),
      step: cards[0].offsetWidth * 0.7, active: false };
  });
  box.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) { drag = null; return; } // leave vertical scrolling to the browser
      drag.active = true;
      box.setPointerCapture(e.pointerId); // capture only a drag, so ordinary clicks keep their original target
      box.classList.add("dragging");
    }
    e.preventDefault();
    by(drag.start - dx / drag.step - turn);
  });
  const drop = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const active = drag.active;
    drag = null;
    if (!active) return;
    swallow = true;
    getComputedStyle(box).getPropertyValue("--turn"); // commit the live position before restoring the glide
    box.classList.remove("dragging");
    by(Math.round(turn) - turn);
    if (box.hasPointerCapture(e.pointerId)) box.releasePointerCapture(e.pointerId);
  };
  box.addEventListener("pointerup", drop);
  box.addEventListener("pointercancel", drop);
  // a finger is already captured by the card it touched; taking it over fires that card's lostpointercapture, which
  // bubbles up here. Only the stack's own loss ends the drag.
  box.addEventListener("lostpointercapture", (e) => { if (e.target === box) drop(e); });
  box.addEventListener("dragstart", (e) => { if (drag) e.preventDefault(); });
  box.addEventListener("click", (e) => {
    if (!swallow) return;
    swallow = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  // ponytail: a 1 s tick, so the first turn always comes TURN_S after the room opens, not at a random time
  if (!reduced) setInterval(() => {
    if (current !== room || touched || hover || document.hidden || $(".front [data-playing]", room)) { held = 0; return; }
    if (++held >= TURN_S) { held = 0; by(1); }
  }, 1000);
}
for (const id of Object.keys(SITE.rooms)) if (!SITE.rooms[id].tickets && !SITE.rooms[id].bags) ring(document.getElementById(id));

// ---------- 4. THE COUNTER AND THE ROOMS ----------
// v2 (PLAN-bar-tabs.md): three tabs on the chalk board. A tab opens its room over the counter, and the same three
// tabs sit on top of the room (.room-tabs), so the visitor can switch rooms without going back first.

const STOPS = Object.keys(SITE.rooms);
const roomTabs = $(".room-tabs");
// Everything a room covers. Made inert while a room is open. Never a room or a room's parent,
// or the open room (and its Back button) would be inert too. The tab row is not covered: it sits on the room.
const pageParts = [".stage", ".corner"].map((s) => $(s)); // not .top: "Ethan Yap" works in a room (it leaves it)
const EASE_OUT = "cubic-bezier(.2,.8,.2,1)";
let current = null; // the open room
let focusBack = null; // the tab a closed room handed focus back to (see sync)
// Own keys only: SITE.rooms["constructor"] is truthy (every object inherits it), so "#constructor" must not count as a room.
const isRoom = (id) => Object.hasOwn(SITE.rooms, id);
// the open room's tab in the row on top is marked; none when no room is open
function markTab(id) {
  for (const a of roomTabs.querySelectorAll("a")) {
    if (a.getAttribute("href") === `#${id}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  placeMark();
}
// the open tab's dark pill is ONE piece (.room-tabs::before) that slides to the tab you pick
function placeMark() {
  const a = $("[aria-current]", roomTabs);
  if (!a) return roomTabs.classList.remove("placed"); // the next room opened from the bar shows it in place, no slide
  if (!a.offsetWidth) return;
  roomTabs.style.setProperty("--x", `${a.offsetLeft}px`);
  roomTabs.style.setProperty("--w", `${a.offsetWidth}px`);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (current) roomTabs.classList.add("placed"); }));
}
new ResizeObserver(placeMark).observe(roomTabs); // the font arriving, bigger text

// ---- the rooms ----

// Count Up (ReactBits CountUp; Ethan 2026-11-20: "just increases the numbers", the odometer looked glitchy): a bold
// NUMBER is plain text that counts up. An invisible copy of the final words holds the width (styles.css .count), so
// nothing shifts. reveal() counts when a tab click opens the room; a deep link and reduced motion just show it.
// Screen readers get the real words (.sr-only); the counting copy is aria-hidden.
function bold(text) {
  if (!/\d/.test(text)) return el("b", "", text);
  const b = el("b"), count = el("span", "count"), fin = el("span", "", text), live = el("span", "", text);
  count.setAttribute("aria-hidden", "true");
  fin.dataset.final = "";
  live.dataset.live = "";
  count.append(fin, live);
  b.append(el("span", "sr-only", text), count);
  return b;
}

// The FIRST number in the words counts from 0, keeping its commas and decimals; the rest stay ("10/10" → "3/10").
// live.run = which count is current, so a newer open stops an older one.
function countUp(live, delay, ms = 1400) {
  const final = live.previousElementSibling.textContent, m = final.match(/\d[\d,]*(\.\d+)?/);
  const to = parseFloat(m[0].replaceAll(",", "")), dp = m[1] ? m[1].length - 1 : 0;
  const fmt = { minimumFractionDigits: dp, maximumFractionDigits: dp, useGrouping: m[0].includes(",") };
  const show = (k) => { live.textContent = final.slice(0, m.index) + (to * k).toLocaleString("en-US", fmt) + final.slice(m.index + m[0].length); };
  const run = live.run = (live.run || 0) + 1, t0 = performance.now() + delay;
  show(0);
  const tick = (now) => {
    if (live.run !== run) return;
    const k = Math.min(1, Math.max(0, (now - t0) / ms));
    show(1 - (1 - k) ** 3); // ease out: fast at first, settling on the number
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// The words and cards come in, one after another.
function reveal(room) {
  [...room.querySelectorAll(".back, .room-head > div, .card")].forEach((node, i) => {
    node.animate(
      [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], // translate, not transform: the ring owns each card's transform
      { duration: 420, delay: 100 + 45 * i, easing: EASE_OUT, fill: "backwards" },
    );
  });
  // order tickets drop into their clips on the rail, one after another, and swing to a stop (the clips stay put)
  [...room.querySelectorAll(".ticket")].forEach((t, i) => t.animate(
    [{ opacity: 0, translate: "0 -56px", rotate: "0deg" }, { opacity: 1, translate: "0 0", rotate: "4deg", offset: 0.4 },
      { rotate: "-2.5deg", offset: 0.62 }, { rotate: "1deg", offset: 0.82 }, { opacity: 1, translate: "0 0", rotate: "0deg" }],
    { duration: 900, delay: 250 + 120 * i, easing: "ease-out", fill: "backwards" },
  ));
  // Count Up: each number shows 0 at once and counts up once its ticket has landed
  [...room.querySelectorAll(".ticket")].forEach((t, i) => t.querySelectorAll(".count > [data-live]").forEach((n) => countUp(n, 750 + 120 * i)));
  // coffee bags are set down on the shelf one after another: down, a small settle, still
  [...room.querySelectorAll(".bag")].forEach((b, i) => b.animate(
    [{ opacity: 0, translate: "0 -40px" }, { opacity: 1, translate: "0 0", offset: 0.55 }, { translate: "0 -4px", offset: 0.75 }, { opacity: 1, translate: "0 0" }],
    { duration: 750, delay: 250 + 110 * i, easing: "ease-out", fill: "backwards" },
  ));
}

// focus goes to Back, except on a switch from the tab row (focus stays on the tab that was clicked)
function settle(room, focus = true) {
  if (focus) $(".back", room).focus({ preventScroll: true });
}

// recipe: Ethan's espresso recipe chalked on the board under the tabs, only once all three numbers are in
{
  const r = SITE.recipe || {};
  if ([r.dose, r.yield, r.seconds].every((v) => v != null && v !== ""))
    $("#bar .stops").after(el("p", "recipe", `${r.dose} g in · ${r.yield} g out · ${r.seconds} s`));
}


async function openRoom(id, fromBar = false) {
  const room = document.getElementById(id);
  if (!isRoom(id) || current === room) return;
  const switching = !!current; // room to room, from the tab row
  if (current) closeRoom(false, false);
  current = room;
  root.classList.add("in-room");
  for (const part of pageParts) part.inert = true;
  markTab(id);
  for (const a of room.getAnimations()) a.cancel();
  for (const n of room.querySelectorAll("[data-live]")) { n.run = (n.run || 0) + 1; n.textContent = n.previousElementSibling.textContent; } // stop an old count
  room.untear?.(); // every tear-off stub back on its ticket
  room.classList.add("open");
  room.scrollTop = 0;
  for (const img of room.querySelectorAll(".bag-window img")) img.loading = "eager"; // My Builds' windows load now
  for (const img of room.querySelectorAll("img[loading=lazy]")) img.loading = "eager"; // About me's photos load now, side cards too (about.mjs A5, A20)
  for (const v of room.querySelectorAll("video[data-src]")) { v.poster = v.dataset.poster; v.src = v.dataset.src; delete v.dataset.src; } // and its clip
  if (!fromBar || reduced) return settle(room, !switching); // a deep link: there at once
  room.animate({ opacity: [0, 1] }, { duration: 300, easing: "ease-out" });
  reveal(room);
  settle(room, !switching);
}

function closeRoom(returnFocus = true, animate = !reduced) {
  if (!current) return;
  const room = current;
  current = null;
  root.classList.remove("in-room");
  for (const part of pageParts) part.inert = false;
  markTab(null);
  if (returnFocus) {
    const tab = $(`.stop[data-stop="${room.id}"]`);
    tab.focus({ preventScroll: true });
    focusBack = tab; // sync puts focus back here if the browser's Back step drops it (see sync)
  }
  const done = () => { if (current !== room) room.classList.remove("open"); };
  if (!animate) return done();
  const fade = room.animate({ opacity: [1, 0] }, { duration: 200, easing: "ease-out", fill: "forwards" });
  fade.finished.then(() => { done(); fade.cancel(); }, () => {});
}

// ---------- 5. THE STAGE ----------
// One locked screen. The four scenes sit on top of each other; data-at says where each one is
// (past / here / next) and CSS moves the camera between them. Only "here" can be reached by focus
// or a screen reader (the others are inert). Each scene is its own scroll box, for text that does
// not fit (big text, short windows): its own scroll always wins before a step.

const stage = $(".stage");
const SCENES = [...stage.querySelectorAll(":scope > [data-scene]")];
const HASHES = SCENES.map((s) => s.id); // street, inside, bar, register
const COUNTER = HASHES.indexOf("bar");
const INSIDE = HASHES.indexOf("inside");

// ---- the book card: Life Stories (the 3D book on its stand), Empire of AI (the 3D book by the cup), the list's titles ----
const shelfCard = $(".shelf-card");
let picked = null; // the book now open, if any
// The card is fixed to the window. Put it beside the book (right, else left), level with it; with no room either side
// (a phone), under or over it. Never over the book; a list title counts as the whole list, so the next title stays clickable.
function placeCard(book) {
  const list = book.closest(".shelf-list");
  let b = (list ? book.closest("li") : book).getBoundingClientRect(); // the whole line: title + author
  if (list) { const l = list.getBoundingClientRect(); b = { left: l.left, right: l.right, top: phone.matches ? l.top : b.top, bottom: phone.matches ? l.bottom : b.bottom }; }
  else if (book.dataset.anchor) { // a 3D book on the table: clear of BOTH books, so the other one stays clickable
    const r = [...document.querySelectorAll("#inside [data-anchor]")].map((e) => e.getBoundingClientRect());
    b = { left: Math.min(...r.map((x) => x.left)), right: Math.max(...r.map((x) => x.right)), top: b.top, bottom: b.bottom };
  }
  const cw = shelfCard.offsetWidth, ch = shelfCard.offsetHeight, m = 12, top = 64; // top: clear of the name and "See everything"
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let x, y = clamp((b.top + b.bottom) / 2 - ch / 2, top, innerHeight - m - ch);
  if (innerWidth - b.right >= cw + 2 * m) x = b.right + m;
  else if (b.left >= cw + 2 * m) x = b.left - m - cw;
  else {
    x = clamp((b.left + b.right) / 2 - cw / 2, m, innerWidth - m - cw);
    y = [b.bottom + m, b.top - m - ch].find((v) => v >= top && v + ch <= innerHeight - m) ?? innerHeight - m - ch;
  }
  shelfCard.style.left = `${x}px`;
  shelfCard.style.top = `${y}px`;
}
function openBook(book) {
  if (picked === book) return closeBook();
  closeBook();
  picked = book;
  const b = book.book;
  book.setAttribute("aria-expanded", "true");
  $(".shelf-card-label").textContent = b.label || "Finished";
  $(".shelf-card-title").textContent = b.title;
  $(".shelf-card-author").textContent = b.author;
  const note = $(".shelf-card-note"), link = $(".shelf-card-link");
  note.textContent = b.note || "";
  note.hidden = !b.note;
  link.hidden = !b.link;
  if (b.link) link.href = b.link;
  const img = $(".shelf-card-cover");
  img.hidden = !b.cover;
  if (b.cover) img.src = b.cover;
  const take = $(".shelf-card-take");
  take.hidden = !b.fromList;
  take.querySelector("p").textContent = b.takeaway || "Coming soon."; // content.js: takeaway on reading / shelf books
  shelfCard.hidden = false;
  placeCard(book);
}
function closeBook() {
  if (!picked) return;
  picked.setAttribute("aria-expanded", "false");
  picked = null;
  shelfCard.hidden = true;
}
// Ethan's own book, standing on the table: the same card, with his line and the Amazon link
const bookStand = $("#inside .book-stand");
bookStand.book = SITE.wrote;
bookStand.addEventListener("click", () => openBook(bookStand));
// what he is reading now, closed on the table: the same card as its title in the list (cover + main takeaway)
const readingNow = $("#inside .reading-now");
readingNow.book = { ...SITE.reading, label: "Reading now", note: null, link: null, fromList: true };
readingNow.setAttribute("aria-label", `${SITE.reading.title} by ${SITE.reading.author}, reading now`);
readingNow.addEventListener("click", () => openBook(readingNow));
// the Reading list: each title becomes a button that opens the same card (cover + "Main takeaway").
// JS adds the buttons, so with JS off the list stays plain words (nothing to click that does nothing).
const listBooks = new Map([SITE.reading, ...SITE.shelf].map((b) => [b.title, b]));
for (const cite of document.querySelectorAll("#inside .shelf-list cite")) {
  const b = listBooks.get(cite.textContent.trim());
  if (!b) continue;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "list-book";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "shelf-card");
  btn.book = { ...b, label: b === SITE.reading ? "Reading now" : "Finished", note: null, link: null, fromList: true };
  cite.replaceWith(btn);
  btn.append(cite);
  btn.addEventListener("click", () => openBook(btn));
}
// a click anywhere that is not a book or the card puts the book back
addEventListener("pointerdown", (event) => { if (picked && !event.target.closest?.(".book-stand, .reading-now, .list-book, .shelf-card")) closeBook(); });
addEventListener("keydown", (event) => { if (event.key === "Escape" && picked) { const book = picked; closeBook(); book.focus({ preventScroll: true }); } });
addEventListener("resize", () => { if (picked) placeCard(picked); });

// ---- the email card: "Let’s get coffee!" opens it, because a bare mailto does nothing for most visitors ----
// A native popover: Escape, a click away and the top layer come free. No popover support = the plain mailto, as with no JS.
const emailCard = $(".email-card"), coffee = $("#register .desk .button"), prize = $(".punch-prize"), topCoffee = $(".top-coffee");
topCoffee.href = coffee.getAttribute("href"); // never typed twice
new ResizeObserver(() => topCoffee.style.setProperty("--qv", `${$(".plain-link").offsetWidth}px`)).observe($(".plain-link"));
if (emailCard.showPopover) {
  document.body.append(emailCard); // out of the stage: an open room makes the stage inert, and a hidden scene hides its popover
  let opener = coffee; // who gets focus back: the register button or the punch card's (PLAN-feedback-2026-12-01 D)
  const mail = new URL(coffee.href), address = mail.pathname;
  const copy = $(".email-copy"), says = $(".email-card [role=status]"), isOpen = () => emailCard.matches(":popover-open");
  const [name, host] = address.split("@");
  $(".email-address").append(name, el("wbr"), `@${host}`); // big text breaks it before the @
  $(".email-gmail").href = `https://mail.google.com/mail/?view=cm&fs=1&to=${address}&su=${encodeURIComponent(mail.searchParams.get("subject"))}`;
  $(".email-app").href = coffee.getAttribute("href");
  coffee.setAttribute("aria-haspopup", "dialog");
  // under the plaque (else over it, else at the bottom), never over the bio; the plain column keeps it in the middle (CSS)
  const place = () => {
    const d = $("#register .desk").getBoundingClientRect(), bio = $(".bio-card").getBoundingClientRect(), m = 12, top = 64;
    const s = emailCard.style, room = innerWidth - bio.right - 2 * m;
    s.cssText = "";
    if (!stage.classList.contains("anchored") || room < 240) return;
    s.maxWidth = `${room}px`;
    const w = emailCard.offsetWidth, h = emailCard.offsetHeight, low = innerHeight - m - h;
    s.margin = 0;
    s.left = `${Math.max(bio.right + m, Math.min((d.left + d.right) / 2 - w / 2, innerWidth - m - w))}px`;
    s.top = `${Math.max(top, d.bottom + m <= low ? d.bottom + m : d.top - m - h >= top ? d.top - m - h : low)}px`;
  };
  let wasOpen = false; // a press on the button closes the open card by itself (a click away); its click must not open it again
  $("#register .desk").addEventListener("pointerdown", () => { wasOpen = isOpen(); });
  for (const b of [prize, topCoffee]) { // the punch card's and the top bar's buttons: the same card, in the middle of the screen (CSS)
    b?.addEventListener("pointerdown", () => { wasOpen = isOpen(); });
    b?.setAttribute("aria-haspopup", "dialog");
    b?.addEventListener("click", (event) => {
      event.preventDefault();
      if (!wasOpen && !isOpen()) { opener = b; emailCard.style.cssText = ""; emailCard.showPopover(); }
      wasOpen = false;
    });
  }
  coffee.addEventListener("click", (event) => {
    event.preventDefault();
    opener = coffee;
    coffee.parentElement.classList.add("clicked"); // the cue has done its job
    if (wasOpen || isOpen()) emailCard.hidePopover();
    else {
      coffee.focus({ preventScroll: true }); // Safari does not focus a clicked link; the popover gives focus back to this
      emailCard.showPopover();
      place();
    }
    wasOpen = false;
  });
  $(".click-cue").addEventListener("click", () => coffee.click());
  $(".email-close").addEventListener("click", () => emailCard.hidePopover());
  emailCard.addEventListener("toggle", (event) => { if (event.newState === "closed" && document.activeElement === document.body) opener.focus({ preventScroll: true }); });
  let back;
  copy.addEventListener("click", async () => {
    let said = "Copied!";
    try { await navigator.clipboard.writeText(address); }
    catch { said = "Selected"; getSelection().selectAllChildren($(".email-address")); }
    copy.textContent = says.textContent = said;
    clearTimeout(back);
    back = setTimeout(() => { copy.textContent = "Copy email"; says.textContent = ""; }, 2000);
  });
  // its own keys, and its own scroll when big text makes it scroll, never walk the shop
  emailCard.addEventListener("keydown", (event) => event.stopPropagation());
  for (const type of ["wheel", "touchstart"]) emailCard.addEventListener(type, (event) => { if (emailCard.scrollHeight > emailCard.clientHeight + 1) event.stopPropagation(); }, { passive: true });
  addEventListener("resize", () => { if (isOpen() && opener === coffee) place(); });
}
const LAST = SCENES.length - 1;
const MOVE_MS = reduced ? 0 : 900; // a room's fade out; the same flick never walks on as well
// One walk between two neighbouring stops in the 3D pavilion (pavilion.js goStop), in ms. Animator's call: the walk
// up the path and through the door is the long one; the rest are a few steps. A jump (Home / End) adds them up.
const WALK_MS = [1900, 1400, 1100]; // street→inside, inside→counter, counter→register
const walkMs = (a, b) => reduced || a < 0 ? 0 : Math.min(2600, WALK_MS.slice(Math.min(a, b), Math.max(a, b)).reduce((t, x) => t + x, 0));
let moveMs = MOVE_MS; // how long the move now under way takes
const STEP_DELTA = 50; // how much wheel counts as one step
const QUIET_MS = 200; // a trackpad keeps firing wheel events after a flick; a NEW gesture needs this much quiet first
let here = -1;
let lockUntil = 0; // no new step before this time: the camera is still moving
const arrived = new Set(); // scenes whose one-time arrival effect already ran

// The one function that moves the camera. `effects`: run the scene's arrival (draw, print).
// `writeUrl`: put the scene in the address bar (replaceState: scenes never pile up in Back history,
// and replaceState fires neither popstate nor hashchange, so it never re-enters sync).
function go(index, { instant = false, effects = true, writeUrl = true } = {}) {
  index = Math.max(0, Math.min(LAST, index));
  const from = here;
  if (index !== here) {
    here = index;
    // the 3D camera walks there (pavilion.js loads after this file: it reads data-scene itself when it starts)
    moveMs = instant ? 0 : walkMs(from, index);
    window.pavilion?.goStop(index, moveMs);
    // the scene's words and buttons fade in as the camera lands (styles.css [data-at="here"])
    stage.style.setProperty("--arrive", `${Math.max(150, moveMs - 350)}ms`);
    if (instant) stage.classList.add("instant");
    SCENES.forEach((scene, i) => {
      scene.dataset.at = i < index ? "past" : i > index ? "next" : "here";
      scene.inert = i !== index;
    });
    SCENES[index].scrollTop = 0;
    if (index !== INSIDE) closeBook();
    emailCard.hidePopover?.();
    stage.classList.add("ready");
    root.dataset.scene = HASHES[index];
    if (instant) { void stage.offsetWidth; stage.classList.remove("instant"); }
    lockUntil = performance.now() + (instant ? 0 : moveMs);
  }
  if (writeUrl) history.replaceState(null, "", index === 0 ? location.pathname + location.search : `#${HASHES[index]}`);
  if (effects) onArrive(index, instant, from);
}


function onArrive(index, instant, from) {
  const id = HASHES[index];
  const first = !arrived.has(id);
  arrived.add(id);
  // The register rings up once (pavilion.js ring: crank, drawer, flags, as the camera lands), then the receipt feeds out
  // of the printer (pavilion.js REG.feed). A deep link rings too: pavilion.js finds .print when it loads.
  if (id === "register" && first && !reduced) {
    $(".paper").classList.add("print");
    window.pavilion?.register.ring();
  }
}

const phone = matchMedia("(max-width: 600px)");

// Can the scene's own text still scroll this way? Then that scroll wins and no step happens.
const atEdge = (scene, dir) => (dir > 0 ? scene.scrollTop + scene.clientHeight >= scene.scrollHeight - 2 : scene.scrollTop <= 1);

function step(dir) {
  if (performance.now() < lockUntil) return;
  const to = here + dir;
  if (to < 0 || to > LAST) return bump(dir);
  go(to);
}

// At the first or last scene: a small nudge that says "nothing further this way".
function bump(dir) {
  if (reduced) return;
  SCENES[here].animate([{ translate: "0 0" }, { translate: `0 ${-dir * 12}px` }, { translate: "0 0" }], { duration: 380, easing: "ease-out" });
}

// In a room only one gesture counts: up (or a swipe down) at its very top, which goes back to the counter. A bag card
// open over the room keeps the gesture for itself.
const roomExit = (dir) => dir < 0 && atEdge(current, -1);

// Chrome applies a wheel tick's scroll BEFORE this code sees the tick, so text shorter than one tick reached its edge on
// the very tick that should only scroll it, and stepped too. `rested` = where each box stood at its last scroll event;
// a box that has moved since was scrolled by this tick, so the gesture is spent.
const rested = new WeakMap();
addEventListener("scroll", (e) => { if (e.target instanceof Element) rested.set(e.target, e.target.scrollTop); }, true);
const justScrolled = (box) => box.scrollTop !== (rested.get(box) ?? 0); // a box that never scrolled is at its top
const noStep = (dir) => { const box = current || SCENES[here]; return justScrolled(box) || (current ? !roomExit(dir) : !atEdge(box, dir)); };

// Wheel and trackpad: one gesture = one step, never two. A gesture ends after QUIET_MS without wheel events.
let gesture = null;
let lastWheel = 0;
addEventListener("wheel", (event) => {
  if (event.ctrlKey) return; // ctrl + wheel is pinch zoom
  const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
  const dir = Math.sign(dy);
  if (!dir) return;
  const now = performance.now();
  if (!gesture || now - lastWheel > QUIET_MS) {
    // a new gesture. It is spent before it starts if the camera is moving or the text can still scroll this way.
    gesture = { dir, sum: 0, spent: now < lockUntil || noStep(dir) };
  } else if (!gesture.spent && dir !== gesture.dir) {
    // turned around mid-gesture before anything happened: count afresh the new way. A SPENT gesture never
    // turns back into a step, whatever its direction, until the wheel has been quiet (inertia often wobbles).
    gesture = { dir, sum: 0, spent: noStep(dir) };
  }
  lastWheel = now;
  if (gesture.spent) return;
  gesture.sum += dy;
  if (Math.abs(gesture.sum) >= STEP_DELTA) {
    gesture.spent = true;
    if (!current) return step(dir);
    lockUntil = performance.now() + MOVE_MS / 2; // the room fades out; the same flick never walks on as well
    leave();
  }
}, { passive: true });

// Touch: a mostly-vertical swipe of 50px or more. Finger up = walk forward. Sideways swipes are left alone.
let touch = null;
addEventListener("touchstart", (event) => {
  const t = event.touches[0];
  touch = event.touches.length > 1 || event.target.closest?.(".stub") ? null // a finger tearing a stub is not a swipe out
    : current ? { x: t.clientX, y: t.clientY, room: true, up: roomExit(-1) }
    : { x: t.clientX, y: t.clientY, down: atEdge(SCENES[here], 1), up: atEdge(SCENES[here], -1) };
}, { passive: true });
addEventListener("touchend", (event) => {
  if (!touch) return;
  const start = touch;
  touch = null;
  const t = event.changedTouches[0];
  const dx = t.clientX - start.x;
  const dy = t.clientY - start.y;
  if (start.room) { if (start.up && current && dy >= 50 && dy > Math.abs(dx)) leave(); return; } // finger down at the top = out
  if (Math.abs(dy) < 50 || Math.abs(dy) <= Math.abs(dx)) return;
  const dir = dy < 0 ? 1 : -1;
  if (dir > 0 ? start.down : start.up) step(dir);
}, { passive: true });

// Keys. Never when a control has focus: Space on a button presses the button, nothing else.
const CONTROLS = "a, button, input, select, textarea, summary, [contenteditable]";
addEventListener("keydown", (event) => {
  if (current || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target instanceof Element && event.target.closest(CONTROLS)) return;
  const k = event.key;
  let to;
  if (event.shiftKey) { if (k !== " ") return; to = here - 1; }
  else if (k === "ArrowDown" || k === "PageDown" || k === " ") to = here + 1;
  else if (k === "ArrowUp" || k === "PageUp") to = here - 1;
  else if (k === "Home") to = 0;
  else if (k === "End") to = LAST;
  else return;
  event.preventDefault();
  const dir = Math.sign(to - here);
  const scene = SCENES[here];
  if (k !== "Home" && k !== "End" && dir && !atEdge(scene, dir)) {
    scene.scrollBy({ top: dir * scene.clientHeight * 0.8, behavior: reduced ? "auto" : "smooth" });
    return;
  }
  if (to === here || performance.now() < lockUntil) return;
  if (to < 0 || to > LAST) return bump(dir);
  go(to);
});

// ---------- the address bar ----------
// The address bar is the truth: "#specials" means that room is open, "#inside" that scene.
// sync runs on load (no event), on popstate and on hashchange. Running it twice changes nothing the second time.

function sync(event) {
  const id = location.hash.slice(1);
  if (isRoom(id)) {
    if (current?.id === id) return;
    // A room always sits on its own history entry with the counter right under it, so browser Back
    // lands on the counter, never off the site. (A reload never gets here: it lands on the street, see the end of this file.)
    if (history.state?.room !== id) {
      history.replaceState(null, "", "#bar");
      history.pushState({ room: id }, "", `#${id}`);
    }
    go(COUNTER, { instant: true, effects: false, writeUrl: false });
    return openRoom(id);
  }
  // Closing a room ALWAYS lands on the counter, whatever the entry under it now says: the visitor may have gone
  // Back, walked to another scene (which rewrote that entry), then Forward into the room again.
  const closing = !!current;
  if (closing) closeRoom();
  const i = closing ? COUNTER : Math.max(0, HASHES.indexOf(id));
  go(i, { instant: !event || reduced || closing, writeUrl: closing && id !== HASHES[COUNTER] });
  // Chrome drops focus to <body> during the browser's own Back step, just AFTER popstate has put it on
  // the tab (measured; the cause is inside the browser). The hashchange that ends the step lands here
  // too, so put focus back on the tab once, if nothing else took it.
  if (focusBack && event?.type === "hashchange") {
    if (document.activeElement === document.body && !focusBack.closest("[inert]")) focusBack.focus({ preventScroll: true });
    focusBack = null;
  }
}

function leave() {
  if (history.state?.room) return history.back(); // fires popstate, which closes the room
  history.replaceState(null, "", "#bar"); // safety net: a room with no entry of its own
  closeRoom();
}

// A tab on the board, or in the row on top of a room, steps into that room. From the counter the room gets its own
// history entry (Back = the counter); room to room replaces it, so Back still lands on the counter.
const stepIn = (id) => (event) => {
  event.preventDefault();
  if (current?.id === id) return;
  if (current) history.replaceState({ room: id }, "", `#${id}`);
  else history.pushState({ room: id }, "", `#${id}`);
  openRoom(id, true);
};
for (const id of STOPS) $(`.stop[data-stop="${id}"]`).addEventListener("click", stepIn(id));
for (const a of roomTabs.querySelectorAll("a")) a.addEventListener("click", stepIn(a.getAttribute("href").slice(1)));
for (const back of document.querySelectorAll(".room .back")) back.addEventListener("click", leave);
// the register's own Back (top bar): walk to the counter; the register goes inert, so put focus on the first tab
$(".top-back").addEventListener("click", () => {
  go(COUNTER);
  $('.stop[data-stop="specials"]').focus({ preventScroll: true });
});
// "Ethan Yap" (Ethan 2026-11-20): in a room = Back to the bar; on the street = nothing; anywhere else = its href, the street
$(".top-name").addEventListener("click", (e) => {
  if (current) { e.preventDefault(); leave(); }
  else if (here === 0) e.preventDefault();
});
addEventListener("keydown", (event) => { if (event.key === "Escape" && current) leave(); });
addEventListener("popstate", sync);
addEventListener("hashchange", sync);

// A RELOAD always lands on the street (Ethan 2026-11-21); a fresh visit from a shared link (#shifts, #bar) still
// opens it. The navigation type stays "reload" for the whole document, so this runs once here, never inside sync().
// The entry is rewritten, not added: Back = the #bar entry under a room, Forward = this street, never the room again.
if (performance.getEntriesByType("navigation")[0]?.type === "reload" && location.hash) history.replaceState(null, "", location.pathname + location.search);
// Last: put the stage (and any room) where the address bar says.
sync();
