// everything.html: the whole shop on one plain page (PLAN-alex-feedback.md 2.4). Plain DOM, nothing shared with main.js.
// The cards come from content.js; the bio, the receipt's facts and the links are copied out of index.html itself,
// so the two pages can never say different things.
const S = window.SITE;
const $ = (sel, root = document) => root.querySelector(sel);

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}
function pic(src, alt, cls) {
  const i = el("img", cls);
  i.src = src;
  i.alt = alt;
  return i;
}
function link(href, text, cls) {
  const a = el("a", cls, text);
  a.href = href;
  if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; }
  return a;
}
const list = (items, cls) => { const ul = el("ul", cls); ul.append(...items.map((t) => el("li", "", t))); return ul; };
// **words** print bold, like on the tickets
const rich = (tag, text) => { const n = el(tag); n.append(...text.split("**").map((part, k) => (k % 2 ? el("b", "", part) : part))); return n; };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const niceDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };

// ---- My Builds: every bag, then what is roasting now ----
$(".ev-builds").append(...S.specials.map((b) => {
  const a = el("article", "ev-build");
  if (b.photo) a.append(pic(b.photo, `${b.name}, a screenshot`, "ev-shot"));
  a.append(el("p", "ev-tag", b.tag), el("h3", "", b.name), el("p", "", b.line), list(b.notes, "ev-chips"));
  if (b.link) a.append(link(b.link, /-showcase$/.test(b.link) ? `${b.name} showcase ↗` : /github\.com/.test(b.link) ? `${b.name} on GitHub ↗` : `Open ${b.name} ↗`, "ev-link"));
  if (b.caseStudy) a.append(" ", link(b.caseStudy, "Read the case study →", "ev-link"));
  return a;
}));
{
  const r = S.roasting, a = el("article", "ev-build ev-roasting");
  a.append(el("p", "ev-tag", "Now roasting"), el("h3", "", r.title), el("p", "", r.line), list(r.notes, "ev-chips"));
  $(".ev-builds").append(a);
}

// ---- Experience: every ticket, its stub too ----
$(".ev-jobs").append(...S.shifts.map((j) => {
  const li = el("li", "ev-job");
  const head = el("div", "ev-job-head");
  head.append(el("h3", "", j.name), el("p", "ev-role", `${j.role} · ${j.about}`), el("p", "ev-dates", j.dates));
  const items = el("ul", "ev-items");
  items.append(...j.items.map((t) => rich("li", t)));
  li.append(head, items);
  if (j.note?.src) li.append(pic(j.note.src, j.note.says, "ev-hand"));
  if (j.stub?.text) { const p = el("p", "ev-stub"); p.append(el("span", "", "Takeaway"), ` ${j.stub.text}`); li.append(p); }
  return li;
}));

// ---- About me: every card, every photo ----
$(".ev-cards").append(...S.offclock.map((c) => {
  const a = el("article", "ev-card");
  a.append(el("p", "ev-tag", c.tag), el("h3", "", c.name));
  if (c.line) a.append(el("p", "", c.line));
  if (c.watched) a.append(list(c.watched, "ev-chips"));
  if (c.timeline) { // the latte slider, as a dated row: first pour to latest
    const row = el("ol", "ev-lattes");
    row.append(...c.timeline.map((t) => {
      const li = el("li");
      li.append(pic(t.src, `My latte art on ${niceDate(t.date)}`), el("span", "", niceDate(t.date)));
      return li;
    }));
    a.append(row);
  }
  if (c.holo) a.append(pic(c.holo, c.holoLabel, "ev-photo ev-holo"));
  if (c.drawing) { const f = el("figure", "ev-fig"); f.append(pic(c.drawing, c.drawingLabel, "ev-photo"), el("figcaption", "", c.credit)); a.append(f); }
  if (c.photo) a.append(pic(c.photo.replace(/\.mp4$/, ".jpg"), c.photoAlt, "ev-photo")); // nothing moves here: a clip shows its still
  return a;
}));

// ---- books: reading now + picks; his own book follows Experience ----
{
  const shelf = Object.fromEntries(S.shelf.map((b) => [b.title, b]));
  const ul = el("ul", "ev-shelf");
  const book = (b, now) => {
    const li = el("li");
    if (b.cover) li.append(pic(b.cover, `Cover of ${b.title}`, "ev-cover"));
    const words = el("div");
    words.append(el("cite", "", b.title), el("span", "ev-by", b.author));
    if (now) words.append(el("span", "ev-now", "Reading now"));
    if (b.why) words.append(el("p", "", b.why));
    li.append(words);
    return li;
  };
  ul.append(book(S.reading, true), ...S.readingPicks.filter((t) => shelf[t]).map((t) => book(shelf[t])));
  const w = S.wrote, mine = el("article", "ev-wrote");
  const words = el("div");
  words.append(el("p", "ev-tag", w.label), el("h3", "", w.title), el("p", "", w.note), link(w.link, "See it on Amazon ↗", "ev-link"));
  mine.append(pic(w.cover, `Cover of ${w.title} by ${w.author}`, "ev-cover big"), words);
  $(".ev-books").append(ul);
  $("#experience").after(mine);
}

// ---- from index.html: the bio, the receipt's facts, the links + the coffee button ----
fetch("index.html").then((r) => r.text()).then((html) => {
  const home = new DOMParser().parseFromString(html, "text/html");
  const take = (sel) => { const n = $(sel, home); return n ? document.importNode(n, true) : null; };
  const intro = $(".ev-intro");
  const photos = el("div", "ev-photos");
  const photo = take(".bio-photo img");
  if (photo) photos.append(photo);
  if (S.bio?.photo2) photos.append(pic(S.bio.photo2, S.bio.photo2Alt, "two"));
  const bio = el("div", "ev-bio");
  for (const n of $(".bio-card", home)?.querySelectorAll("h2, p") || []) bio.append(document.importNode(n, true));
  const facts = take(".paper-head");
  if (facts) facts.className = "ev-facts";
  const act = el("div", "ev-act");
  const btn = take(".desk .button");
  act.append(...[btn, take(".desk .links")].filter(Boolean));
  if (btn) act.append(el("p", "ev-mail", new URL(btn.href).pathname)); // the address itself, for readers with no mail app
  const words = el("div", "ev-words");
  words.append(bio, act, el("p", "ev-shop-note", "Best on a laptop: walk through my 3D coffee shop."), ...[facts].filter(Boolean)); // the button right under the bio: on a phone it must be on the first screen (EV12)
  // the street's motto, word for word: real phones land on this page
  const street = take("#street .street-words");
  intro.append(...[street].filter(Boolean), photos, words);
  const end = $(".ev-end");
  end.append(act.cloneNode(true), link("index.html", "Walk through the shop", "ev-walk"));
});
