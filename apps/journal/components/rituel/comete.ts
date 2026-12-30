/** Envoie un filament de lumière de l'orbe jusqu'au cristal, puis prévient à l'impact. */
export function lancerComete(depuis: HTMLElement, vers: Element | null, couleur: string, impact: () => void) {
  if (!vers || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { impact(); return; }
  const a = depuis.getBoundingClientRect(), b = vers.getBoundingClientRect();
  // Cristal hors écran (mobile, page défilée) : inutile de tirer dans le vide.
  if (b.bottom < 0 || b.top > window.innerHeight) { impact(); return; }
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
  const x2 = b.left + b.width / 2, y2 = b.top + b.height / 2;
  const x1 = x0 + (x2 - x0) * 0.15, y1 = Math.min(y0, y2) - 60;
  const PAS = 18, GRAINS = 9, DUREE = 620;
  const images = Array.from({ length: PAS + 1 }, (_, i) => {
    const t = i / PAS, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * x1 + t * t * x2, y = u * u * y0 + 2 * u * t * y1 + t * t * y2;
    return { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(1.1 - t * 0.35).toFixed(2)})`, opacity: t < 0.06 ? 0 : 1 };
  });
  for (let i = 0; i < GRAINS; i++) {
    const grain = document.createElement("span");
    grain.className = "comete";
    grain.setAttribute("aria-hidden", "true");
    grain.style.setProperty("--c", couleur);
    grain.style.setProperty("--s", `${(16 - i * 1.4).toFixed(1)}px`);
    document.body.append(grain);
    const vol = grain.animate(images, { duration: DUREE, delay: 300 + i * 24, easing: "cubic-bezier(.5,0,.75,.6)", fill: "both" });
    vol.onfinish = () => { grain.remove(); if (i === 0) impact(); };
    vol.oncancel = () => grain.remove();
  }
}
