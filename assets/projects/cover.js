(() => {
  const photo = document.querySelector(".project-photo");
  const image = photo.querySelector("img");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true;
  let frame = 0;
  let tilt = { x: 0, y: 0, active: false };

  function paint() {
    frame = 0;
    if (motion.matches) {
      image.style.transform = "";
      image.style.filter = "";
      return;
    }
    const { top, height } = photo.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, -top / Math.max(1, height)));
    const offsetY = height * progress * .45 + tilt.y * 12;
    image.style.transform = "translate3d(" + tilt.x * 22 + "px," + offsetY + "px,0)" + (tilt.active ? " scale(1.06)" : "");
    image.style.filter = progress ? "blur(" + progress * 12 + "px)" : "none";
  }

  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(paint);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(photo);
  addEventListener("studio-tilt", ({ detail }) => {
    tilt = detail;
    schedule();
  });
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  motion.addEventListener("change", paint);
  paint();
})();
