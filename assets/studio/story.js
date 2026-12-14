(() => {
  const scenes = [...document.querySelectorAll(".scene")];
  const layers = scenes.map(scene => [...scene.querySelectorAll(".plane")]);
  const header = document.querySelector(".corners");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(pointer: fine)");
  const query = new URLSearchParams(location.search);
  const reduceMotion = () => reduced.matches || query.get("reducedMotion") === "1";
  const clamp = value => Math.max(0, Math.min(1, value));
  const last = scenes.length - 1;
  let frame = 0;
  let pointerX = 0;
  let pointerY = 0;
  let active = -1;
  const warmed = new Set();

  document.documentElement.classList.add("enhanced");
  const distance = () => document.documentElement.scrollHeight - innerHeight;
  const jump = index => scrollTo(0, distance() * index / last);

  function warm(index) {
    if (!layers[index] || warmed.has(index)) return;
    warmed.add(index);
    for (const image of layers[index]) {
      image.loading = "eager";
      image.decode().catch(() => {});
    }
  }

  function paint() {
    frame = 0;
    const progress = clamp(scrollY / Math.max(1, distance())) * last;
    const from = Math.floor(progress);
    const phase = progress - from;
    const blend = clamp((phase - .52) / .48);
    const still = reduceMotion();
    const slide = still ? Number(blend >= .5) : blend * blend * (3 - 2 * blend);
    const current = Math.min(last, from + Number(slide >= .5));
    const pointer = !still && fine.matches;

    for (const [index, scene] of scenes.entries()) {
      const shown = (index === from && slide < 1) || (index === from + 1 && slide > 0);
      scene.classList.toggle("on", shown);
      scene.inert = index !== current;
      if (!shown) {
        scene.style.transform = "";
        continue;
      }
      const offset = index === from ? -slide : 1 - slide;
      scene.style.transform = 'translateY(' + offset * 100 + '%)';
      const travel = still ? 0 : progress - index;
      scene.style.setProperty("--drift", -travel * 14 + "px");
      for (const [depth, plane] of layers[index].entries()) {
        const speed = [2, -6, -13][depth];
        const pan = pointer ? pointerX * speed : 0;
        const tilt = pointer ? pointerY * speed * .55 : 0;
        plane.style.setProperty("--x", pan + "px");
        plane.style.setProperty("--y", tilt - travel * (3 + 5 * depth) + "px");
        plane.style.setProperty("--zoom", 1 + Math.abs(travel) * (.02 + depth * .035));
      }
    }
    header.hidden = scrollY < 12;
    // The top edge crosses into the next photo only at the end of the slide.
    const topScene = slide > .97 ? Math.min(last, from + 1) : from;
    const upperShadow = ["world-radio", "studio"].includes(scenes[topScene].id) && innerWidth > innerHeight;
    header.classList.toggle("dark-brand", scenes[topScene].id === "rakoon" || upperShadow);
    if (active !== current) {
      const previous = scenes[active];
      if (previous?.contains(document.activeElement)) {
        const heading = scenes[current].querySelector("h1, h2");
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      active = current;
      warm(current);
      warm(current + 1);
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  reduced.addEventListener("change", schedule);
  fine.addEventListener("change", schedule);
  addEventListener("pointermove", event => {
    if (reduceMotion() || !fine.matches || event.pointerType === "touch") return;
    pointerX = event.clientX / innerWidth * 2 - 1;
    pointerY = event.clientY / innerHeight * 2 - 1;
    schedule();
  }, { passive: true });
  document.addEventListener("pointerleave", () => {
    pointerX = pointerY = 0;
    schedule();
  });

  // Keep old #projects links, browser history and ordinary modified clicks working.
  function followHash(event) {
    const target = document.getElementById(location.hash.slice(1));
    document.querySelectorAll("dialog[open]").forEach(dialog => {
      if (dialog !== target) dialog.close();
    });
    if (target instanceof HTMLDialogElement) {
      if (!target.open) target.showModal();
    } else if (event?.oldURL && Number.isFinite(history.state?.returnProgress) &&
               document.getElementById(new URL(event.oldURL).hash.slice(1)) instanceof HTMLDialogElement) {
      scrollTo(0, history.state.returnProgress * distance());
      paint();
    } else if (scenes.includes(target)) {
      jump(scenes.indexOf(target));
      paint();
    }
  }
  document.addEventListener("click", event => {
    const link = event.target.closest("a[href^='#']");
    if (!link || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const hash = link.hash;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    event.preventDefault();
    if (location.hash !== hash) {
      if (target instanceof HTMLDialogElement) {
        history.replaceState({ ...history.state, returnProgress: scrollY / distance() }, "");
      }
      history.pushState({ studioLink: true }, "", hash);
    }
    followHash();
  });
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => {
      if (location.hash !== "#" + dialog.id) return;
      if (history.state?.studioLink) history.back();
      else history.replaceState(null, "", location.pathname + location.search);
    });
  });
  addEventListener("hashchange", followHash);
  followHash();
  if (query.has("p")) scrollTo(0, clamp(Number(query.get("p")) || 0) * distance());
  paint();

  if (query.get("screenshot") === "1") {
    const visible = [...document.querySelectorAll(".on img")];
    Promise.all([document.fonts.ready, ...visible.map(img => img.decode().catch(() => {}))])
      .then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
        document.body.id = "screenshot-ready";
      })));
  }
})();
