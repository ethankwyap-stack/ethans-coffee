// Every word on the cards lives here. To change the site, edit this file.
//
// One card:
//   name     the title
//   tag      the small label above the title
//   line     one sentence under the title
//   link     optional web address
//   media    optional path to a photo or video in assets/ (empty = show the "need" box)
//   need     what photo or video belongs in the empty box
//   featured true = the card is double width
//   draft    true = the words are a first guess, Ethan has not approved them
//
// STILL MISSING (PLAN-alex-feedback.md "Ethan to provide"): a missing value never shows a box or "coming soon";
// the page just leaves that part out until it is filled in.
//   offclock Sports photo   his tennis photo → the Sports card in About me (words only until then)
//   recipe        his espresso recipe → a chalk line under the machine on the counter
//   shelf[i].why  one line per book on what it changed for him (Ethan writes it; never made up) → under that book
//                 in the Reading list
//   bio.photo2    a photo of him making coffee → pinned on the cork board next to the Florence photo
//   hand          pen scans of his handwriting (traced to assets/hand/*.svg with verify/trace.py) → they replace the
//                 street cue and the 3 board tabs; shifts[i].note = one short handwritten note on each ticket
//   publish       verify/publish.sh REFUSES while any `draft: true` (here) or `<!-- draft -->` (index.html) is left
window.SITE = {
  // The small link on every screen to the plain page (everything.html: everything, no walking, no motion)
  plainLinkText: "Quick view",

  // The register's cork board. The bio's words live in index.html (.bio-card); these are the slots still to fill.
  bio: {
    photo2: null, // e.g. "assets/about/making-coffee.jpg" (put the file there first)
    photo2Alt: "Me making coffee",
  },

  // His handwriting (pen on paper, scanned, traced): null = the printed words. The words stay for screen readers.
  hand: {
    cue: null, // "Scroll to come in" under the house, e.g. "assets/hand/cue.svg"
    tabs: { specials: null, shifts: null, offclock: null }, // the 3 tabs on the counter's board
  },

  // Ethan's espresso recipe: grams in, grams out, seconds. The chalk line under the machine shows only once all
  // three are filled in, e.g. { dose: 18, yield: 36, seconds: 28 } prints "18 g in · 36 g out · 28 s".
  recipe: { dose: null, yield: null, seconds: null },

  // One entry per room, in the order of the tabs on the counter's board.
  rooms: {
    specials: { bags: true }, // bags = coffee bags on a shelf, no spell ring
    shifts: { tickets: true }, // tickets = order tickets on a rail, no spell ring
    offclock: {},
  },

  // The open book on the counter inside the shop. Change these lines when you start a new book.
  reading: {
    title: "Empire of AI",
    author: "Karen Hao",
    cover: "assets/books/empire-of-ai.jpg", // a cover image in assets/books/ (this one is from Open Library, free)
    // a line from the book, on the right page under the author (leave it out for no quote; keep it under ~25 words)
    quote: "Just as empires of old eventually fell to more inclusive forms of governance, we, too, can shape the future of AI together.",
    takeaway: "“Just as empires of old eventually fell to more inclusive forms of governance, we, too, can shape the future of AI together.”", // Ethan's main takeaway, shown when the title in the Reading list is clicked (null = "Coming soon.")
  },

  // Ethan's own book, on its stand on the table inside. Click it: the card shows these. (The stand's image is in index.html.)
  wrote: {
    title: "Life Stories",
    author: "Ethan Yap",
    cover: "assets/books/life-stories.jpg", // from Amazon's public cover image server
    label: "Written by me",
    note: "In 5 months, I wrote, published, and delivered a 47-story reading and writing book for students learning English as a second language. I then expanded its reach in San Francisco so that any English learner could use it. Check it out here!",
    link: "https://www.amazon.com/dp/B0DWWTB2XV",
  },

  // The Reading list beside the room inside: `reading` (marked "Reading now"), then these finished books, in this
  // order (as many as fit: the card grows; inside.mjs I7 = the inside still fits). Each title must be in `shelf` below. The list's words live in index.html too (so the page reads
  // without JavaScript): change BOTH (verify/shelf.mjs N1 checks they match).
  readingPicks: ["Zero to One", "The Worlds I See", "Atomic Habits", "Map", "The Almanack of Naval Ravikant"],

  // Every book Ethan has finished (the bookcase went 2026-11-21; the list shows only readingPicks).
  //   cover   a cover image in assets/books/ (from Open Library, free; Tipping Point and Map from Amazon's public cover images)
  //   why     optional: one line on what the book changed for him (his words only)
  //   takeaway  optional: his main takeaway, shown on the card when the title in the Reading list is clicked
  //             (add `takeaway: "..."` to a line below; missing = "Coming soon.")
  //   spine, ink, ink2, type, h, w: the old bookcase's spine look, kept in case it comes back
  shelf: [
    { title: "Zero to One", author: "Peter Thiel", cover: "assets/books/zero-to-one.jpg", takeaway: "Don’t scale what already exists. Find a truth that few people agree with you on, and start building.", spine: "#6F9FDB", ink: "#14171C", ink2: "#F6F4EE", type: "serif caps", h: 15.8, w: 3.1 },
    { title: "Atomic Habits", author: "James Clear", cover: "assets/books/atomic-habits.jpg", takeaway: "Get 1% better every day, and the results will compound into something remarkable.", spine: "#F1EDE4", ink: "#B48646", ink2: "#1C1C1C", type: "sans bold", h: 15.6, w: 3.5 },
    { title: "The Tipping Point", author: "Malcolm Gladwell", cover: "assets/books/tipping-point.jpg", spine: "#C3D24A", ink: "#1E1E1C", type: "serif", h: 14.2, w: 2.9 },
    { title: "The Worlds I See", author: "Fei-Fei Li", cover: "assets/books/worlds-i-see.jpg", takeaway: "Chase the idea that sparks your curiosity most, and let it be your North Star.", spine: "#13213F", ink: "#F4F1EA", ink2: "#E3B66C", type: "sans bold caps", h: 15.8, w: 3.6 },
    { title: "Between the World and Me", author: "Ta-Nehisi Coates", cover: "assets/books/between-the-world-and-me.jpg", spine: "#EDE8DE", ink: "#151515", type: "sans bold caps", h: 14.4, w: 3 },
    { title: "The Almanack of Naval Ravikant", author: "Eric Jorgenson", cover: "assets/books/almanack.jpg", takeaway: "Every desire is a contract where you trade some happiness to get what you want. Focus on one that’s worth it, and build toward it.", spine: "#F7F7F5", ink: "#2A2A2A", ink2: "#8A8A8A", type: "sans light caps", h: 15.1, w: 3.1 },
    { title: "Ceremony", author: "Leslie Marmon Silko", cover: "assets/books/ceremony.jpg", spine: "#1E3A63", ink: "#F2F2EE", ink2: "#9CB9E0", type: "serif bold caps", h: 14.4, w: 3.1 },
    { title: "Map", author: "Wisława Szymborska", cover: "assets/books/map.jpg", takeaway: "Embrace the present moment. Share your unique perspectives and gifts with the world.", spine: "#6B5540", ink: "#E9D9A8", ink2: "#F1E9D8", type: "serif caps", h: 16.3, w: 4.1 },
  ],

  // My Builds (was "House blends"; PLAN-blends.md): one coffee bag per thing Ethan built, on the roaster's shelf, in this order.
  //   tag    the small word on the label      notes  the "roast notes" on the card (2-3 facts or tools)
  //   label  the label's colour
  //   photo  a screenshot in assets/blends/ (1600 wide JPEG), shown at the top of the card, cropped to 2:1 from the top
  specials: [
    {
      name: "Crema",
      tag: "Builder",
      line: "App that shows coffee shops the cost, margin and recipe of every drink.",
      notes: ["Live app", "$0 to run", "JavaScript", "Vercel Functions", "Vercel Blob"],
      link: "https://portafile.vercel.app",
      caseStudy: "crema.html", // its own page: the story + a silent 30 s demo (verify/case.mjs)
      photo: "assets/blends/crema.jpg",
      label: "#B5654F",
    },
    {
      name: "Finance Board",
      tag: "Team tool",
      line: "A research board built for the 24 interns in an AI × finance internship, to post research on how AI is changing different industries and connect it back to finance.",
      notes: ["Google OAuth", "Private to the team", "Node.js", "Upstash Redis", "92 automated tests"],
      link: "https://github.com/ethankwyap-stack/finance-board-showcase",
      photo: "assets/blends/finance-board.jpg",
      caseStudy: "finance-board.html", // its own page + a silent 30 s demo on fake data (verify/case.mjs)
      label: "#5F8A9E",
    },
    {
      name: "Class Wiki",
      tag: "Study tool",
      line: "Class materials end up scattered, and daily practice is hard to keep up. Class Wiki turns lectures, slides, PDFs and videos into one store of class context, then builds quizzes, flashcards and reviews from it. You can even ask it questions in a chat!",
      notes: ["Python", "Claude Code", "Spaced repetition", "Tailscale"],
      link: "https://github.com/ethankwyap-stack/class-wiki-public",
      caseStudy: "class-wiki.html",
      photo: "assets/blends/class-wiki.jpg",
      label: "#7F9670",
    },
    {
      name: "Card Lister",
      tag: "Side hustle",
      line: "Upload a video of yourself reading your cards out loud. The site hears each card, matches its picture, and makes a listing file you upload to your store.",
      notes: ["Python", "OpenCV", "Whisper", "Hundreds of cards in under 2 hours"],
      link: "https://github.com/ethankwyap-stack/card-lister-public",
      caseStudy: "card-lister.html",
      photo: "assets/blends/card-lister.jpg",
      label: "#C49A4A",
    },
    {
      name: "Agentic OS",
      tag: "Second brain",
      line: "Personal storage for all my skills, projects and notes, and how they connect.",
      notes: ["Python", "JavaScript", "Claude", "Ollama", "Tailscale"],
      link: "https://github.com/ethankwyap-stack/agentic-os-showcase",
      caseStudy: "agentic-os.html",
      photo: "assets/blends/agentic-os.jpg",
      label: "#8E6F8C",
    },
  ],
  // The drum roaster at the end of the shelf: an idea Ethan is working through now (Ethan's words, 2026-11-18).
  //   title  on the tag (keep it to ~4 words)     line + notes  the card that opens when you click the roaster
  roasting: {
    title: "A company brain",
    line: "Company info is scattered across drives, chats and inboxes, so people waste time hunting for it. What if one place held all of it, and you could just ask a chatbot in plain English? How can we balance this use case with data privacy and security?",
    notes: ["Idea stage", "NLP chatbot search", "Access rules per person"],
  },

  // The Experience room: one order ticket per job, clipped to the rail in this order (Ethan's order).
  //   about  the small line under the name     items  2 line items; **words** print bold (the numbers)
  //   draw   the ticket's drawing: pourover | tv | town | phone | matcha (main.js TICKET_ART)
  //   stub   the tear-off stub: one takeaway ({ text }; unapproved words also get draft: true)
  // Facts only from Ethan or the experience bank (~/.claude/skills/tailor-resume/experience-bank.md).
  // The coffee punch card by the Experience title (PLAN-feedback-2026-12-01 D): each torn stub punches a hole; all 5 =
  //   done + a "Let’s get coffee!" button that opens the register's email card. Words: Ethan 2026-12-01.
  punch: { hint: "Tear off", done: "Coffee’s on me" },
  shifts: [
    {
      name: "The Roasters Pack",
      role: "Intern",
      about: "Coffee subscription brand",
      dates: "Jul 2025 – Present",
      items: [
        "Built an AI-powered (Claude) tool that screened **1,500+** prospects down to **150+** qualified leads across North America, Australia and the U.K.",
        "Calibrated the screening rules against **93** of the client’s own approve/reject decisions",
      ],
      draw: "pourover",
      note: null, // his handwritten note on the ticket: { src: "assets/hand/roasters.svg", says: "the words it says" }
      stub: { text: "Test the AI against real decisions before you trust it." },
    },
    {
      name: "Tatari",
      role: "Business Intern",
      about: "TV and streaming ad analytics · San Francisco",
      dates: "Jun – Jul 2025",
      items: [
        "Led an analysis of key players in the influencer industry and presented it to the executive team",
        "Conducted **6** cross-department interviews and published them as profiles in the company-wide newsletter",
      ],
      draw: "tv",
      note: null,
      stub: { text: "Coworkers from different departments have more in common with each other than it may seem." },
    },
    {
      name: "MLSN MiniDavis",
      role: "Developer",
      about: "An agent-managed version of Davis · 5-person team",
      dates: "Sep 2026 – Present",
      items: [
        "Built the town’s memory: every event saved in SQLite with a source ID; **5** recent + **3** related records recalled each turn",
        "Built search by meaning (MiniLM) that found the right record in the top 3 results for **10/10** searches, even when reworded",
      ],
      draw: "town",
      note: null,
      stub: { text: "Every memory needs a direct source you can trace back." },
    },
    {
      name: "Youphoria",
      role: "Marketing Director",
      about: "Wellness app",
      dates: "Oct 2026 – Present",
      items: [
        "Analyzed the app’s 2026 Instagram data (**14** posts, **4,700+** account views) in Python, ranking every post by engagement",
        "Found **85.7%** of interactions came from our own accounts, so we reset KPIs to outside engagement",
      ],
      draw: "phone",
      note: null,
      stub: { text: "Check where numbers from campaigns come from." },
    },
    {
      name: "Shiro Noir Coffee & Tea",
      role: "Barista",
      about: "Coffee and matcha shop",
      dates: "Oct 2026 – Present",
      items: [
        "Serve **30** drinks per hour on a team of **2 to 3** baristas",
        "Craft **10+** specialty drinks that need careful layering, and whisk matcha by hand",
      ],
      draw: "matcha",
      note: null,
      stub: { text: "Efficient systems drive success more than hurrying, especially during rush hours." },
    },
  ],

  offclock: [
    // first card in front (Ethan, 2026-11-19)
    {
      name: "Favorite Movies/TV Shows",
      tag: "On screen",
      // no line (Ethan's ask)
      watched: ["Dr. Strange", "Oppenheimer", "Loki", "Mr. Robot", "Game of Thrones"],
      // his sister's drawing (a birthday card panel), shown as the plain photo.
      drawing: "assets/about/strange-doom.jpg",
      drawingLabel: "A marker drawing: Doctor Strange opens a sling ring portal to Doctor Doom",
      credit: "Drawn by my sister",
    },
    {
      name: "Coffee craft",
      tag: "Daily",
      line: "Started out as a home barista using a Breville Bambino and Baratza Encore ESP grinder to learn how to make latte art. I’m now working at Shiro Noir Coffee & Tea in Davis!",
      // the slider: one photo per date, oldest first. Each is cropped round to the cup (assets/about/latte/).
      timeline: [
        { date: "2026-08-02", src: "assets/about/latte/2026-08-02.jpg" },
        { date: "2026-08-10", src: "assets/about/latte/2026-08-10.jpg" },
        { date: "2026-08-17", src: "assets/about/latte/2026-08-17.jpg" },
        { date: "2026-08-19", src: "assets/about/latte/2026-08-19.jpg" },
        { date: "2026-08-20", src: "assets/about/latte/2026-08-20.jpg" },
        { date: "2026-08-24", src: "assets/about/latte/2026-08-24.jpg" },
        { date: "2026-09-01", src: "assets/about/latte/2026-09-01.jpg" },
        { date: "2026-09-16", src: "assets/about/latte/2026-09-16.jpg" },
        { date: "2026-09-17", src: "assets/about/latte/2026-09-17.jpg" },
        { date: "2026-11-05", src: "assets/about/latte/2026-11-05.jpg" },
      ],
    },
    {
      name: "Mega Darkrai ex",
      tag: "Pokémon hobby",
      line: "I collect cards for the art. I got this one at my first card show, after negotiating for it.",
      holo: "assets/about/mega-darkrai-ex.jpg",
      holoLabel: "My Mega Darkrai ex Pokémon card",
    },
    {
      name: "Sports",
      tag: "Game day",
      line: "I love running, playing tennis, biking and playing volleyball.",
      // his tennis clip (2026-12-02: his doubles shot, cut from assets/inbox/tennis-doubles-2026-12-02.mov, silent, 4:3); a .mp4 = a
      // looping video whose still is the same name .jpg; a .jpg = a photo; null = the card shows its words only
      photo: "assets/about/tennis.mp4",
      photoAlt: "Me playing tennis",
    },
  ],
  // The receipt's links (email, LinkedIn, GitHub) live in index.html, so they show with no JavaScript.
};
