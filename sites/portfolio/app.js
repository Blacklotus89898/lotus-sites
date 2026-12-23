// Portfolio: search this page, and a small help chat that answers by keyword
// matching (BM25) over the page and a few fixed answers. No network, no storage.
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ---------- text helpers ----------
  const STOP = new Set("a an and are as at be by can do does for from has have how i in is it its me my of on or so that the this to was what when which why will with your about any there their them tell show find give want know".split(" "));
  const SYN = {
    k8s: "kubernetes", kube: "kubernetes", cluster: "kubernetes", openshift: "kubernetes", gitops: "argocd", argo: "argocd",
    cpp: "c++", golang: "go", ts: "typescript",
    ai: "agent", llm: "agent", claude: "agent", ml: "agent", model: "agent", mcp: "agent", bot: "agent",
    trading: "tulip", trade: "tulip",
    sre: "reliability", ops: "devops", ci: "pipeline", cd: "pipeline",
    alert: "alerts", alerting: "alerts", monitor: "monitoring", observability: "monitoring", incident: "incidents", outage: "incidents",
    hack: "security", pentest: "security", oscp: "security", ctf: "security", cyber: "security",
    robot: "robotics", ros: "robotics", embedded: "c", game: "games",
    email: "contact", mail: "contact", hire: "contact", hiring: "contact", reach: "contact", recruiter: "contact", job: "contact",
    cv: "resume", experience: "resume", internship: "resume",
    stack: "skills", tech: "skills",
    startup: "lotus", business: "lotus", selfhost: "lotus",
    school: "mcgill", degree: "mcgill", university: "mcgill", education: "mcgill",
    french: "languages", english: "languages", location: "montreal", based: "montreal",
  };
  const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w);
  const tokens = (text) =>
    (text.toLowerCase().replace(/c\+\+/g, " cpp ").match(/[a-z0-9]+/g) || [])
      .filter((w) => !STOP.has(w))
      .map(stem);
  const expand = (toks) => {
    const out = new Set(toks);
    toks.forEach((t) => SYN[t] && out.add(stem(SYN[t].replace("c++", "cpp"))));
    return [...out];
  };
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const link = (href, text) => `<a href="${href}">${text}</a>`;

  // ---------- what the page holds ----------
  const sectionName = (el) => {
    const s = el.closest("section");
    const h = s && $("h2", s);
    return h ? h.textContent : "";
  };
  const items = [];
  $$(".cards > li").forEach((li) => {
    const a = $("h3 a", li), p = $("p", li), stack = $(".stack", li);
    items.push({ el: li, title: a.textContent, where: sectionName(li), url: a.href,
      body: p.textContent, text: `${a.textContent} ${a.textContent} ${a.textContent} ${stack ? stack.textContent : ""} ${stack ? stack.textContent : ""} ${p.textContent} ${sectionName(li)}` });
  });
  $$(".jobs > li").forEach((li) => {
    const t = $("h3", li).textContent, w = $(".where", li).textContent, when = $(".when", li).textContent;
    const bullets = $$("ul li", li).map((b) => b.textContent).join(" ");
    items.push({ el: li, title: `${t}, ${w.split(",")[0]}`, where: "Experience",
      body: `${w}, ${when}. ${bullets}`, text: `${t} ${t} ${w} ${w} ${when} ${bullets} experience resume job` });
  });
  const sys = $("#systems");
  if (sys) items.push({ el: sys, title: "InHouseROS and robotics", where: "Close to the metal", url: $("a", sys).href,
    body: $$("p", sys).map((p) => p.textContent).join(" "), text: `inhouseros robotics robot cpp ${$$("p", sys).map((p) => p.textContent).join(" ")}` });
  const work = $("#work");
  if (work) items.push({ el: work, title: "The homelab platform", where: "One platform, run like production",
    body: $(".title p", work).textContent, text: `homelab platform kubernetes services warden map ${$(".title p", work).textContent}` });
  $$(".facts > div").forEach((d) => {
    const t = $("dt", d).textContent, v = $("dd", d).textContent;
    items.push({ el: d, title: t, where: "Education and more", body: v, text: `${t} ${t} ${v}` });
  });

  // ---------- BM25 ----------
  function index(docs) {
    const K1 = 1.4, B = 0.7, df = {};
    docs.forEach((d) => { d.toks = tokens(d.text); d.tf = {}; d.toks.forEach((t) => (d.tf[t] = (d.tf[t] || 0) + 1)); });
    docs.forEach((d) => Object.keys(d.tf).forEach((t) => (df[t] = (df[t] || 0) + 1)));
    const avg = docs.reduce((s, d) => s + d.toks.length, 0) / docs.length;
    const idf = (t) => Math.log(1 + (docs.length - (df[t] || 0) + 0.5) / ((df[t] || 0) + 0.5));
    return (query, prefix = false) => {
      const terms = expand(tokens(query));
      return docs.map((d) => {
        let s = 0;
        for (const t of terms) {
          let f = d.tf[t] || 0;
          if (!f && prefix && t.length > 1) f = Object.keys(d.tf).some((w) => w.startsWith(t)) ? 1 : 0;
          if (f) s += idf(t) * (f * (K1 + 1)) / (f + K1 * (1 - B + B * d.toks.length / avg));
        }
        if (query.trim().length > 2 && d.title.toLowerCase().includes(query.trim().toLowerCase())) s += 3;
        return { d, s };
      }).filter((r) => r.s > 0).sort((a, b) => b.s - a.s);
    };
  }
  const jump = (el) => {
    el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    el.classList.add("hit");
    setTimeout(() => el.classList.remove("hit"), 2500);
  };

  // ---------- search this page ----------
  const form = $(".psearch"), q = $("#psq"), res = $("#psr");
  const searchRank = index(items.map((i) => ({ ...i })));
  form.hidden = false;
  function showResults() {
    const v = q.value.trim();
    if (!v) { res.innerHTML = ""; return; }
    const r = searchRank(v, true).slice(0, 6);
    res.innerHTML = r.length
      ? r.map((x, n) => `<li><button type="button" data-i="${items.findIndex((i) => i.title === x.d.title)}"${n ? "" : ' class="first"'}><b>${esc(x.d.title)}</b><span>${esc(x.d.where)}</span></button></li>`).join("")
      : `<li class="none">Nothing on this page matches. Try the assistant: <button type="button" class="linkbtn" data-open-chat>ask a question</button></li>`;
  }
  q.addEventListener("input", showResults);
  form.addEventListener("submit", (e) => { e.preventDefault(); const b = $("button[data-i]", res); if (b) b.click(); });
  res.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) jump(items[+b.dataset.i].el); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); q.scrollIntoView({ block: "center" }); }
  });

  // ---------- chat ----------
  const FAQ = [
    { title: "About Steve", keys: "who you steve chen about bio background introduce yourself do",
      html: `I'm Steve Chen, a site reliability engineer in Montreal. I work on production incidents at Intact and study software engineering with an AI minor at McGill.` },
    { title: "Contact", keys: "contact email linkedin hire talk reach message open roles available",
      html: `Email ${link("mailto:hello@blacklotus89898.ca", "hello@blacklotus89898.ca")} or use ${link("https://linkedin.com/in/steve-chen-b08308250", "LinkedIn")}. I'm interested in SRE, platform, DevOps and security work.` },
    { title: "Experience overview", keys: "resume experience history jobs career intern internship",
      html: `Now: SRE at Intact, triaging P1 and P2 incidents on OpenShift. Before: DevSecOps intern at Intact, developer intern at Ericsson and StreamWise. ${link("#experience", "Full experience")}` },
    { title: "Skills", keys: "skills stack languages tools technologies go rust python java bash helm terraform",
      html: `In code: Go, Rust, C++, Python, Java, Bash. Platform: Kubernetes (k3s, OpenShift), ArgoCD, Helm, Kustomize, Terraform, GitHub Actions, VictoriaMetrics and Grafana.` },
    { title: "Lotus Home Cloud", keys: "lotus home cloud startup business own server self host services offer contract teams",
      html: `Lotus Home Cloud helps people run their own cloud on hardware they own: plan, build, secure and hand over. Contract platform work for teams too. ${link("https://blacklotus89898.ca/", "blacklotus89898.ca")}` },
    { title: "Location", keys: "location where based montreal city canada",
      html: `Montreal, Quebec.` },
    { title: "All projects", keys: "all every list repositories repos github code index",
      html: `Every public project, with search and filters: ${link("https://blacklotus89898.github.io/Portfolio/", "the project index")}.` },
    { title: "This assistant", keys: "assistant chatbot chat this site page built",
      html: `I match your words against this page and a few fixed answers (BM25 keyword ranking). No AI service, nothing leaves your browser. ${link("https://github.com/Blacklotus89898/lotus-sites", "Source")}` },
  ];
  const docs = [
    ...FAQ.map((f) => ({ title: f.title, html: f.html, text: `${f.title} ${f.title} ${f.keys} ${f.keys}` })),
    ...items.map((i) => ({ title: i.title, item: i, text: i.text,
      html: `<b>${esc(i.title)}</b>: ${esc(i.body)} <button type="button" class="linkbtn" data-jump="${items.indexOf(i)}">Show it</button>${i.url ? " · " + link(i.url, "Open") : ""}` })),
  ];
  const chatRank = index(docs);
  const chat = $("#chat"), log = $("#chat-log"), input = $("#chat-in"), fab = $(".chat-fab");
  const SUGG = ["Who are you?", "How do I contact you?", "Kubernetes work", "AI projects", "Incident experience"];
  const say = (html, who) => {
    const m = document.createElement("div");
    m.className = `msg ${who}`;
    if (who === "me") m.textContent = html; else m.innerHTML = html;
    log.append(m);
    log.scrollTop = log.scrollHeight;
  };
  function answer(text) {
    say(text, "me");
    const r = chatRank(text);
    if (!r.length || r[0].s < 1) {
      say(`I couldn't match that. Try a project name, a skill like "Go" or "Kubernetes", or email ${link("mailto:hello@blacklotus89898.ca", "hello@blacklotus89898.ca")}.`, "bot");
      return;
    }
    const top = r[0], rel = r.slice(1, 4).filter((x) => x.s >= top.s * 0.5);
    let html = top.d.html;
    if (rel.length) html += `<span class="rel">Related: ${rel.map((x) => `<button type="button" class="linkbtn" data-ask="${esc(x.d.title)}">${esc(x.d.title)}</button>`).join(", ")}</span>`;
    say(html, "bot");
  }
  function open() {
    chat.hidden = false; fab.hidden = true; fab.setAttribute("aria-expanded", "true");
    if (!log.children.length) say("Hi! Ask about a project, a skill, my experience or how to reach me.", "bot");
    input.focus();
  }
  function close() { chat.hidden = true; fab.hidden = false; fab.setAttribute("aria-expanded", "false"); fab.focus(); }
  $("#chat-sugg").innerHTML = SUGG.map((s) => `<button type="button" data-ask="${s}">${s}</button>`).join("");
  fab.hidden = false;
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-open-chat],[data-ask],[data-jump]");
    if (!t) return;
    if (t.hasAttribute("data-open-chat")) { open(); if (q.value.trim()) answer(q.value.trim()); }
    else if (t.hasAttribute("data-jump")) jump(items[+t.dataset.jump].el);
    else answer(t.dataset.ask);
  });
  $(".chat-x").addEventListener("click", close);
  chat.addEventListener("keydown", (e) => e.key === "Escape" && close());
  $("#chat-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (v) { answer(v); input.value = ""; }
  });
})();
