import { flushSync } from "react-dom";

/** One-off flourishes drawn over the page. All are skipped for reduced motion. */

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Runs a synchronous reorder, then slides each element from where it was. */
export function slideFrom(elements: Iterable<Element>, change: () => void): void {
  const before = Array.from(elements, (el) => [el, el.getBoundingClientRect().left] as const);
  flushSync(change);
  if (reducedMotion()) return;
  for (const [el, left] of before) {
    const dx = left - el.getBoundingClientRect().left;
    if (!dx) continue;
    el.animate(
      [{ translate: `${dx}px 0` }, { translate: `${dx / 2}px -10px` }, { translate: "0 0" }],
      {
        duration: 320,
        easing: "cubic-bezier(.3,.7,.3,1)",
      },
    );
  }
}

/** Arcs a copy of a letter from one element to another. */
export function flyLetter(
  letter: string,
  from: Element | null | undefined,
  to: Element | null | undefined,
  { delay = 0, duration = 240 } = {},
): void {
  if (!from || !to || reducedMotion()) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const ghost = document.createElement("span");
  ghost.textContent = letter;
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;display:flex;align-items:center;justify-content:center;border-radius:12px;background:var(--color-surface-navigation);color:var(--color-navigation);font-weight:900;font-size:1.25rem;box-shadow:0 10px 20px rgb(0 0 0 / .25);pointer-events:none;z-index:100;opacity:0`;
  document.body.append(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const flight = ghost.animate(
    [
      { opacity: 1, transform: "translate(0, 0) scale(1)" },
      {
        opacity: 1,
        transform: `translate(${dx / 2}px, ${dy / 2 - 36}px) scale(1.25) rotate(8deg)`,
      },
      { opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(${b.width / a.width})` },
    ],
    // Unseen until it sets off, or it would sit on its letter through the delay.
    { duration, delay, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" },
  );
  flight.onfinish = flight.oncancel = () => ghost.remove();
}

export function burstConfetti(colors: string[]): void {
  if (reducedMotion()) return;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  canvas.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:100";
  document.body.append(canvas);

  const pieces = Array.from({ length: 140 }, (_, i) => ({
    x: canvas.width / 2,
    y: canvas.height * 0.55,
    vx: (Math.random() - 0.5) * 16,
    vy: -Math.random() * 18 - 4,
    size: Math.random() * 7 + 4,
    spin: Math.random() * Math.PI,
    color: colors[i % colors.length],
  }));

  const startedAt = performance.now();
  const frame = (now: number) => {
    const age = now - startedAt;
    if (age > 2200) return canvas.remove();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = Math.min(1, (2200 - age) / 600);
    for (const piece of pieces) {
      piece.vy += 0.45;
      piece.vx *= 0.985;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.spin += 0.2;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.spin);
      context.fillStyle = piece.color;
      context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      context.restore();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
