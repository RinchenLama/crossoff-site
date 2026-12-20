/* CrossOff site — one small script, no dependencies.
   Everything degrades gracefully: with JS off the page is fully readable and
   every element is in its final state (see the reduced-motion rules in CSS). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const raf = window.requestAnimationFrame.bind(window);

  /* ---------- Navigation ---------- */
  const nav = $("#nav");
  const menuBtn = $(".menu-btn");
  const panel = $("#nav-panel");
  if (nav) {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      raf(() => { nav.classList.toggle("is-scrolled", scrollY > 8); ticking = false; });
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
  const closeMenu = () => {
    if (!panel) return;
    panel.classList.remove("is-open");
    nav && nav.classList.remove("is-open");
    menuBtn && menuBtn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  };
  if (menuBtn && panel) {
    menuBtn.addEventListener("click", () => {
      const open = panel.classList.toggle("is-open");
      nav.classList.toggle("is-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      document.body.style.overflow = open ? "hidden" : "";
    });
    $$("a", panel).forEach((a) => a.addEventListener("click", closeMenu));
    addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
    matchMedia("(min-width: 821px)").addEventListener("change", (e) => { if (e.matches) closeMenu(); });
  }
  // Active section awareness (desktop links only)
  const navLinks = $$(".nav-links a[href^='#']");
  if (navLinks.length && "IntersectionObserver" in window) {
    const map = new Map();
    navLinks.forEach((a) => { const sec = $(a.getAttribute("href")); if (sec) map.set(sec, a); });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { navLinks.forEach((a) => a.classList.remove("is-active")); map.get(en.target).classList.add("is-active"); }
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    map.forEach((_, sec) => io.observe(sec));
  }

  /* ---------- Reveal on scroll ---------- */
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const countUp = (el) => {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const dur = 1400;
    if (reduce) { el.textContent = target.toFixed(decimals); return; }
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      el.textContent = (target * easeOut(p)).toFixed(decimals);
      if (p < 1) raf(step);
    };
    raf(step);
  };
  const revealables = $$("[data-reveal], .postponed, .ring, [data-anim]");
  if (reduce || !("IntersectionObserver" in window)) {
    revealables.forEach((el) => el.classList.add("in"));
    $$("[data-count]").forEach(countUp);
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        $$("[data-count]", en.target).forEach(countUp);
        if (en.target.dataset.count !== undefined) countUp(en.target);
        io.unobserve(en.target);
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -6% 0px" });
    revealables.forEach((el) => io.observe(el));
    $$("[data-count]").filter((el) => !el.closest("[data-reveal], [data-anim]")).forEach((el) => io.observe(el));
  }

  /* ---------- Cross-off helpers (shared by hero + try-it demo) ---------- */
  const crossOff = (task, on) => {
    task.classList.toggle("done", on);
    task.setAttribute("aria-checked", String(on));
  };

  /* ---------- Hero: the app crossing things off by itself ---------- */
  const heroApp = $("#hero-app");
  if (heroApp && !reduce) {
    const tasks = $$(".task", heroApp);
    const xpCard = $("#fc-xp");
    const weekBars = $$("#fc-week .bars i");
    let i = 0, timer = 0, running = false;
    const tick = () => {
      if (!running) return;
      if (i < tasks.length) {
        const t = tasks[i];
        crossOff(t, true);
        if (xpCard) { xpCard.querySelector("small").textContent = t.querySelector(".task-title").textContent; xpCard.classList.remove("bump"); void xpCard.offsetWidth; xpCard.classList.add("bump"); }
        if (weekBars[i]) weekBars[i].style.transform = "scaleY(1)";
        i++;
        timer = setTimeout(tick, i === tasks.length ? 3200 : 1900);
      } else {
        tasks.forEach((t) => crossOff(t, false));
        weekBars.forEach((b, k) => { if (k < 5) b.style.transform = "scaleY(.35)"; });
        i = 0;
        timer = setTimeout(tick, 1400);
      }
    };
    const start = () => { if (running) return; running = true; timer = setTimeout(tick, 900); };
    const stop = () => { running = false; clearTimeout(timer); };
    weekBars.forEach((b, k) => { if (k < 5) b.style.transform = "scaleY(.35)"; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((en) => en[0].isIntersecting ? start() : stop(), { threshold: 0.25 }).observe(heroApp);
    } else start();
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : (heroApp.getBoundingClientRect().top < innerHeight && start())));
  }

  /* ---------- Hero tilt + parallax (fine pointers only) ---------- */
  const stage = $(".hero-stage");
  const tilt = $(".hero-tilt");
  if (stage && tilt && fine && !reduce) {
    let rx = 0, ry = 0, tx = 0, ty = 0, frame = 0;
    const floats = $$(".float-card", stage);
    const render = () => {
      rx += (tx - rx) * 0.12; ry += (ty - ry) * 0.12;
      tilt.style.transform = `rotateX(${(-ry * 5).toFixed(2)}deg) rotateY(${(rx * 7).toFixed(2)}deg)`;
      floats.forEach((f, k) => { const d = 6 + (k % 3) * 4; f.style.translate = `${(rx * d).toFixed(1)}px ${(ry * d).toFixed(1)}px`; });
      if (Math.abs(tx - rx) > 0.002 || Math.abs(ty - ry) > 0.002) frame = raf(render); else frame = 0;
    };
    stage.addEventListener("pointermove", (e) => {
      const r = stage.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (!frame) frame = raf(render);
    });
    stage.addEventListener("pointerleave", () => { tx = 0; ty = 0; if (!frame) frame = raf(render); });
  }

  /* ---------- Card cursor light ---------- */
  if (fine) {
    $$(".card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    });
  }

  /* ---------- Try it: tap a task ---------- */
  const demo = $("#demo");
  if (demo) {
    const tasks = $$(".task", demo);
    const xpEl = $("#demo-xp");
    const lvlEl = $("#demo-level");
    const doneEl = $("#demo-done");
    const reset = $("#demo-reset");
    const baseXp = parseInt(xpEl?.dataset.base || "810", 10);
    const nextAt = 975; // 810 + the 165 XP still needed at 60/225, like the Progress screen
    const update = () => {
      const done = tasks.filter((t) => t.classList.contains("done"));
      const xp = baseXp + done.reduce((n, t) => n + parseInt(t.dataset.xp || "5", 10), 0);
      if (xpEl) xpEl.textContent = xp;
      if (lvlEl) lvlEl.textContent = xp >= nextAt ? "7" : "6";
      if (doneEl) doneEl.textContent = done.length === tasks.length ? "All done. That's the whole point." : `${done.length} of ${tasks.length} crossed off`;
      demo.classList.toggle("is-complete", done.length === tasks.length);
    };
    tasks.forEach((t) => {
      const toggle = () => { crossOff(t, !t.classList.contains("done")); update(); };
      t.addEventListener("click", toggle);
      t.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(); } });
    });
    reset && reset.addEventListener("click", () => { tasks.forEach((t) => crossOff(t, false)); update(); });
    update();
  }

  /* ---------- Buddy approval card plays itself once ---------- */
  const push = $("#push");
  if (push && !reduce && "IntersectionObserver" in window) {
    const yes = $(".yes", push);
    const body = $(".push-body", push);
    const after = push.dataset.approved;
    new IntersectionObserver((en, io) => {
      if (!en[0].isIntersecting) return;
      io.disconnect();
      setTimeout(() => yes && yes.classList.add("pressed"), 1100);
      setTimeout(() => {
        if (body && after) body.innerHTML = after;
        push.classList.add("is-approved");
      }, 1700);
    }, { threshold: 0.6 }).observe(push);
  }

  /* ---------- Smooth in-page links that respect the fixed header ---------- */
  $$("a[href^='#']").forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      closeMenu();
      const y = target.getBoundingClientRect().top + scrollY - 72;
      scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
      history.replaceState(null, "", id);
    });
  });
})();
