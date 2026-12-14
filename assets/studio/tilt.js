(() => {
  const sensor = window.DeviceOrientationEvent;
  if (!isSecureContext || !sensor || !navigator.maxTouchPoints) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const forcedStill = new URLSearchParams(location.search).get("reducedMotion") === "1";
  const places = [...document.querySelectorAll("#home .actions, .corners nav")];
  const project = document.querySelector(".project-copy");
  if (project) places.push(project.querySelector(".project-actions") || project);
  const buttons = places.map(place => {
    const button = document.createElement("button");
    button.className = "tilt-control";
    button.type = "button";
    place.append(button);
    button.addEventListener("click", toggle);
    return button;
  });
  const radians = Math.PI / 180;
  const key = "truebloom-tilt";
  let listening = false, pending = false, active = false;
  let neutral = null, timer = 0, frame = 0, x = 0, y = 0, aimX = 0, aimY = 0;

  function stored() {
    try { return sessionStorage.getItem(key); } catch { return null; }
  }
  function remember(value) {
    try { sessionStorage.setItem(key, value); } catch { /* Optional across pages. */ }
  }
  function label(text) {
    for (const b of buttons) {
      b.textContent = text;
      b.hidden = motion.matches || forcedStill;
      b.disabled = pending;
      b.setAttribute("aria-label", text);
      b.setAttribute("aria-pressed", String(active));
    }
  }
  function emit() {
    dispatchEvent(new CustomEvent("studio-tilt", { detail: { x, y, active } }));
  }
  function smooth() {
    x += (aimX - x) * .32;
    y += (aimY - y) * .32;
    emit();
    frame = Math.abs(x - aimX) + Math.abs(y - aimY) > .001 ? requestAnimationFrame(smooth) : 0;
  }
  function center() {
    neutral = null;
    cancelAnimationFrame(frame);
    frame = x = y = aimX = aimY = 0;
    emit();
  }
  function stop(text = "Enable tilt") {
    clearTimeout(timer);
    removeEventListener("deviceorientation", sample);
    listening = active = false;
    center();
    label(text);
  }
  function sample(event) {
    if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
    const a = (event.alpha ?? 0) * radians, b = event.beta * radians, g = event.gamma * radians;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    // Project the current screen normal onto the axes at the user's neutral grip.
    // These axes stay continuous when the device angles wrap at 90 or 360 degrees.
    if (!neutral) {
      neutral = { right: [ca*cg - sa*sb*sg, sa*cg + ca*sb*sg, -cb*sg], up: [-sa*cb, ca*cb, sb] };
    }
    const nx = ca*sg + sa*sb*cg, ny = sa*sg - ca*sb*cg, nz = cb*cg;
    const dot = axis => nx * axis[0] + ny * axis[1] + nz * axis[2];
    const dx = dot(neutral.right), dy = -dot(neutral.up);
    const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * radians;
    const limit = v => Math.max(-1, Math.min(1, v * 2.4));
    aimX = limit(dx * Math.cos(angle) + dy * Math.sin(angle));
    aimY = limit(dy * Math.cos(angle) - dx * Math.sin(angle));
    if (!active) {
      clearTimeout(timer);
      active = true;
      remember("on");
      label("Turn tilt off");
    }
    if (!frame) frame = requestAnimationFrame(smooth);
  }
  function listen() {
    if (listening || motion.matches || forcedStill || document.hidden) return;
    listening = true;
    label("Waiting for tilt…");
    addEventListener("deviceorientation", sample, { passive: true });
    timer = setTimeout(() => stop("Retry tilt"), 3500);
  }
  async function toggle() {
    if (listening) { remember("off"); stop(); return; }
    if (pending) return;
    pending = true;
    label("Enabling tilt…");
    try {
      const granted = typeof sensor.requestPermission !== "function" || await sensor.requestPermission() === "granted";
      pending = false;
      if (granted) { remember("on"); listen(); }
      else { remember("off"); stop("Tilt blocked · Retry"); }
    } catch {
      pending = false;
      stop("Retry tilt");
    }
  }
  function restore() {
    stop();
    if (stored() === "on") listen();
  }
  screen.orientation?.addEventListener("change", center);
  addEventListener("orientationchange", center);
  addEventListener("pagehide", () => stop());
  addEventListener("pageshow", restore);
  document.addEventListener("visibilitychange", restore);
  motion.addEventListener("change", restore);
  restore();
})();
