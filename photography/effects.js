(() => {
  for (const image of document.querySelectorAll(".photo-gallery img")) {
    const link = image.parentElement;
    const prepare = () => {
      if (!image.naturalWidth) return;
      window.printPhoto(image, 320).className = "photo-print";
      window.printPhoto(image, 160).className = "photo-edges";
    };
    if (image.complete) prepare();
    else image.addEventListener("load", prepare, { once: true });

    link.addEventListener("pointermove", event => {
      const x = event.offsetX / image.clientWidth;
      const y = event.offsetY / image.clientHeight;
      const distance = Math.hypot(x - .5, y - .5);
      link.style.setProperty("--focus-x", `${100 * x}%`);
      link.style.setProperty("--focus-y", `${100 * y}%`);
      link.style.setProperty("--edge-blur", Math.min(1, Math.max(0, (distance - .18) / .24)));
    });
    link.addEventListener("pointerleave", () => {
      link.style.removeProperty("--focus-x");
      link.style.removeProperty("--focus-y");
      link.style.removeProperty("--edge-blur");
    });
  }
})();
