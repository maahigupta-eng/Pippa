// Pippa public site: masthead, scroll reveals, chart, method progress, and the hero register.
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Masthead: collapse the top tier on scroll; mobile menu */
  const mast = document.getElementById("masthead");
  // Folding the top tier shortens the page above the fold, which moves scrollY. Separate on/off
  // thresholds (wider apart than the tier's height) stop the header flickering between states.
  let compact = false;
  const onScroll = () => {
    if (!mast) return;
    const y = window.scrollY;
    if (!compact && y > 140) compact = true;
    else if (compact && y < 12) compact = false;
    mast.classList.toggle("compact", compact);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const btn = document.querySelector(".menu-btn");
  const row = document.getElementById("mast-nav");
  btn?.addEventListener("click", () => {
    const open = row.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "Close" : "Menu";
  });

  /* Headlines: split into words that rise in one by one */
  document.querySelectorAll(".split").forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute("aria-label", el.textContent.trim());
    el.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true" style="--i:${i}">${w}</span>`).join(" ");
  });

  /* Count-up numbers */
  const countUp = (el) => {
    const target = parseFloat(el.dataset.count);
    const dec = (el.dataset.count.split(".")[1] || "").length;
    const pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    if (reduced) return;
    const start = performance.now(), dur = 1100;
    const step = (t) => {
      const k = Math.min(1, (t - start) / dur);
      el.textContent = pre + (target * (1 - Math.pow(1 - k, 3))).toFixed(dec) + suf;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /* Scroll reveal, staggered among siblings that arrive together */
  const io = new IntersectionObserver((entries) => {
    let n = 0;
    entries.filter((e) => e.isIntersecting).forEach((e) => {
      e.target.style.setProperty("--stagger", `${Math.min(n++, 4) * 90}ms`);
      e.target.classList.add("in");
      e.target.querySelectorAll?.("dt [data-count]").forEach(countUp);
      io.unobserve(e.target);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
  document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

  /* Chart: bars grow and values count up when it comes into view */
  const chart = document.getElementById("aid-chart");
  if (chart) {
    new IntersectionObserver(([e], obs) => {
      if (!e.isIntersecting) return;
      chart.classList.add("in");
      chart.querySelectorAll(".vals [data-count]").forEach((t, i) => setTimeout(() => countUp(t), 500 + i * 120));
      obs.disconnect();
    }, { threshold: 0.35 }).observe(chart);
  }

  /* Method page: a yellow line fills as you read down the steps */
  const steps = document.getElementById("steps");
  if (steps) {
    const items = [...steps.children];
    const update = () => {
      const r = steps.getBoundingClientRect();
      const mid = window.innerHeight * 0.55;
      const p = Math.max(0, Math.min(1, (mid - r.top) / r.height));
      steps.style.setProperty("--p", p.toFixed(3));
      items.forEach((li) => li.classList.toggle("passed", li.getBoundingClientRect().top < mid));
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }


  /* Request access form: sends through Web3Forms; falls back to email until a key is set */
  const form = document.getElementById("access-form");
  if (form) {
    const note = document.getElementById("form-note");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const data = new FormData(form);
      if (data.get("botcheck")) return;
      const key = form.dataset.key;
      if (!key || key === "WEB3FORMS_KEY") {
        const body = ["Name: " + data.get("name"), "Email: " + data.get("email"), "Organisation: " + (data.get("organisation") || ""), "You are: " + data.get("who"), "", data.get("message")].join("\n");
        location.href = "mailto:maahigupta@gmail.com?subject=" + encodeURIComponent("Pippa access request") + "&body=" + encodeURIComponent(body);
        return;
      }
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true; btn.textContent = "Sending…";
      note.className = "form-note"; note.textContent = "";
      try {
        const res = await fetch(form.action, { method: "POST", headers: { Accept: "application/json" }, body: data });
        const out = await res.json();
        if (!res.ok || !out.success) throw new Error(out.message || "Something went wrong.");
        const first = String(data.get("name") || "").trim().split(/\s+/)[0];
        form.classList.add("sent");
        form.innerHTML = `<div class="sent-box" role="status"><span class="sent-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><h2>Thank you${first ? ", " + first.replace(/[<>&"]/g, "") : ""}.</h2><p>Your request is in. We'll reply faster than you can say shukriya.</p><a class="tlink" href="/about">While you wait, see how Pippa works</a></div>`;
      } catch (err) {
        btn.disabled = false; btn.textContent = "Send request";
        note.className = "form-note err";
        note.innerHTML = "That didn't send. Please try again, or write to <a href='mailto:maahigupta@gmail.com'>maahigupta@gmail.com</a>.";
      }
    });
  }


  /* Hero: internal and external resources, weighed against each other.
     A small physics loop: weights fall under gravity and settle, the beam follows a damped spring. */
  const svg = document.getElementById("bal-svg");
  if (svg) {
    const NS = "http://www.w3.org/2000/svg";
    const el = (tag, attrs, parent) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      (parent || svg).appendChild(n);
      return n;
    };
    const PX = 280, PY = 54, HALF = 196, HANG = 122, TRAY = 150, WH = 28, GAP = 5;
    const SETS = [
      [["Skills", "Space", "Equipment"], ["Grants", "Investment", "Partners"]],
      [["Staff time", "Data", "Networks"], ["Loans", "In-kind", "Fellowships"]],
      [["Facilities", "Know-how", "Surplus"], ["Donors", "Investors", "Sponsors"]],
    ];

    el("ellipse", { cx: PX, cy: 274, rx: 92, ry: 7, class: "bal-shadow" });
    el("path", { d: `M${PX - 5} ${PY + 6} L${PX - 30} 264 Q${PX} 270 ${PX + 30} 264 L${PX + 5} ${PY + 6} Z`, class: "bal-stand" });
    const hangL = el("path", { class: "bal-hang" }), hangR = el("path", { class: "bal-hang" });
    const trayL = el("rect", { width: TRAY, height: 7, rx: 3.5, class: "bal-tray" });
    const trayR = el("rect", { width: TRAY, height: 7, rx: 3.5, class: "bal-tray" });
    const beam = el("rect", { x: PX - HALF - 8, y: PY - 4, width: 2 * HALF + 16, height: 8, rx: 4, class: "bal-beam-bar" });
    el("circle", { cx: PX, cy: PY, r: 9, class: "bal-pivot" });
    const layer = el("g", {});

    let angle = 0, vel = 0, set = 0;
    let weights = [];
    const ends = () => {
      const c = Math.cos(angle), s = Math.sin(angle);
      return { l: [PX - HALF * c, PY - HALF * s], r: [PX + HALF * c, PY + HALF * s] };
    };
    const makeWeight = (label, side, i, delay) => {
      const g = el("g", { class: `bal-w ${side}` }, layer);
      const w = Math.max(78, label.length * 8.4 + 30);
      el("rect", { x: -w / 2, y: 0, width: w, height: WH, rx: 7 }, g);
      const tx = el("text", { x: 0, y: WH / 2 + 5 }, g);
      tx.textContent = label;
      return { g, side, i, t0: delay, y: -260, vy: 0, landed: false, squash: 0, out: false, op: 0 };
    };
    const startSet = (now) => {
      const [L, R] = SETS[set % SETS.length];
      set++;
      weights.forEach((w) => w.g.remove());
      weights = [];
      for (let i = 0; i < 3; i++) {
        weights.push(makeWeight(L[i], "in", i, now + 200 + i * 640));
        weights.push(makeWeight(R[i], "ex", i, now + 520 + i * 640));
      }
      cycleEnd = Infinity;
    };
    let cycleEnd = 0, leaving = false, last = performance.now(), done = false;

    const draw = () => {
      const { l, r } = ends();
      const ty = (e) => e[1] + HANG;
      hangL.setAttribute("d", `M${l[0]} ${l[1]} L${l[0]} ${ty(l)}`);
      hangR.setAttribute("d", `M${r[0]} ${r[1]} L${r[0]} ${ty(r)}`);
      trayL.setAttribute("x", l[0] - TRAY / 2); trayL.setAttribute("y", ty(l));
      trayR.setAttribute("x", r[0] - TRAY / 2); trayR.setAttribute("y", ty(r));
      beam.setAttribute("transform", `rotate(${(angle * 180) / Math.PI} ${PX} ${PY})`);
      for (const w of weights) {
        const e = w.side === "in" ? l : r;
        const rest = ty(e) - (w.i + 1) * (WH + GAP) + GAP;
        const sq = 1 - w.squash * 0.12, sx = 1 + w.squash * 0.06;
        w.g.setAttribute("transform", `translate(${e[0]} ${rest + w.y + WH * (1 - sq)}) scale(${sx} ${sq})`);
        w.g.style.opacity = w.op;
      }
    };

    const step = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!cycleEnd) startSet(now);
      if (!leaving && now > cycleEnd) leaving = true;
      let mL = 0, mR = 0;
      for (const w of weights) {
        if (now < w.t0) continue;
        if (leaving) {
          w.op = Math.max(0, w.op - dt * 4.5);
          continue;
        }
        w.op = Math.min(1, w.op + dt * 6);
        if (!w.landed) {
          w.vy += 3000 * dt; w.y += w.vy * dt;
          if (w.y >= 0) {
            w.y = 0;
            if (w.vy > 420) { w.squash = Math.min(1, w.vy / 1400); w.vy = -w.vy * 0.22; }
            else { w.vy = 0; w.landed = true; }
          }
        }
        w.squash = Math.max(0, w.squash - dt * 7);
        if (w.y > -6) w.side === "in" ? mL++ : mR++;
      }
      if (leaving && weights.every((w) => w.op <= 0 || now < w.t0)) { leaving = false; startSet(now); }
      const target = Math.max(-0.12, Math.min(0.12, (mR - mL) * 0.075));
      vel += (70 * (target - angle) - 7.5 * vel) * dt;
      angle += vel * dt;
      draw();
      const settled = weights.length && weights.every((w) => w.landed && w.squash === 0) && Math.abs(vel) < 0.002 && Math.abs(angle) < 0.002;
      if (settled) { angle = 0; draw(); running = false; done = true; return; }
      if (running) requestAnimationFrame(step);
    };

    let running = false;
    let seen = false;
    try { seen = localStorage.getItem("pippa.balanceSeen") === "1"; localStorage.setItem("pippa.balanceSeen", "1"); } catch {}
    if (reduced || seen) {
      const [L, R] = SETS[0];
      for (let i = 0; i < 3; i++) { weights.push(makeWeight(L[i], "in", i, 0)); weights.push(makeWeight(R[i], "ex", i, 0)); }
      weights.forEach((w) => { w.y = 0; w.op = 1; });
      draw();
    } else {
      draw();
      new IntersectionObserver(([en]) => {
        const should = en.isIntersecting;
        if (should && !running && !done) { running = true; last = performance.now(); requestAnimationFrame(step); }
        if (!should) running = false;
      }).observe(svg);
    }
  }

  /* Hero register */
  const rowsEl = document.getElementById("reg-rows");
  if (!rowsEl) return;
  const ROWS = [
    { id: "A-014", item: "Minibus, 18 seats", use: "School runs, weekdays 7 to 9", value: "38,000" },
    { id: "B-002", item: "Multipurpose hall", use: "Used 2 days a month", value: "210,000", find: "Host teacher training in the hall", amount: 12000 },
    { id: "C-031", item: "Dental chair", use: "Donor-restricted", value: "9,400", restricted: true },
    { id: "B-007", item: "Guesthouse", use: "Empty outside visits", value: "164,000", restricted: true, flag: "Near children, leave alone" },
    { id: "D-110", item: "Carpentry workshop", use: "Closed since 2023", value: "52,000", find: "Youth skills course with a local trade school", amount: 18500 },
    { id: "A-020", item: "Solar array, 40 kW", use: "Surplus sold back at a loss", value: "61,000", find: "Sell surplus power to the clinic next door", amount: 6200 },
    { id: "E-003", item: "Farmland, 4 ha", use: "Bequest, terms unread", value: "88,000", restricted: true, flag: "Check bequest terms" },
    { id: "F-019", item: "Kitchen, commercial", use: "Lunch only, 5 days", value: "27,000", find: "Rent evening slots to a catering co-op", amount: 7800 },
    { id: "A-031", item: "Office laptops, 22", use: "In daily use", value: "17,600" },
  ];
  const trayEl = document.getElementById("reg-tray");
  const totalEl = document.getElementById("reg-total");
  const statusEl = document.getElementById("reg-status");
  const register = document.querySelector(".register");
  const fmt = (n) => "USD " + Math.round(n).toLocaleString("en-US") + " a year";

  function build() {
    rowsEl.innerHTML = ""; trayEl.innerHTML = ""; totalEl.textContent = fmt(0);
    for (const r of ROWS) {
      const li = document.createElement("li");
      li.className = "reg-row";
      li.innerHTML = `<span class="item"><span class="id">${r.id}</span>${r.item}</span>` +
        `<span class="use"><span class="use-text">${r.use}</span>` +
        (r.restricted ? `<span class="reg-flag">${r.flag || "Restricted, leave alone"}</span>` : "") +
        `</span><span class="num">${r.value}</span>`;
      rowsEl.appendChild(li);
    }
    return [...rowsEl.children];
  }
  function addFinding(r) {
    const li = document.createElement("li");
    li.innerHTML = `<b>${r.find}</b><span>+${r.amount.toLocaleString("en-US")}</span>`;
    trayEl.appendChild(li);
  }
  function tally(from, to) {
    const start = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - start) / 700);
      totalEl.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  if (reduced) {
    const els = build(); let total = 0;
    ROWS.forEach((r, i) => {
      if (r.find) { els[i].classList.add("found"); addFinding(r); total += r.amount; }
      else els[i].classList.add(r.restricted ? "restricted" : "dim");
    });
    totalEl.textContent = fmt(total);
    statusEl.textContent = `Read ${ROWS.length} lines, ${trayEl.children.length} findings`;
    return;
  }
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(register);
  const whenVisible = async () => { while (!visible || document.hidden) await wait(400); };
  (async function run() {
    for (;;) {
      register.classList.remove("resetting");
      const els = build(); let total = 0;
      await wait(900);
      for (let i = 0; i < ROWS.length; i++) {
        await whenVisible();
        const r = ROWS[i], el = els[i];
        statusEl.textContent = `Reading line ${i + 1} of ${ROWS.length}`;
        el.classList.add("reading");
        await wait(r.find || r.restricted ? 900 : 520);
        el.classList.remove("reading");
        if (r.find) { el.classList.add("found"); await wait(450); addFinding(r); tally(total, total + r.amount); total += r.amount; }
        else el.classList.add(r.restricted ? "restricted" : "dim");
        await wait(260);
      }
      statusEl.textContent = `Read ${ROWS.length} lines, ${trayEl.children.length} findings`;
      await wait(5200);
      register.classList.add("resetting");
      await wait(600);
    }
  })();
})();

