import { useEffect, useRef } from "react";

const PIECES = 130;
const DURATION_MS = 2800;
const COLORS = ["#ff4f5e", "#2b4bff", "#7f96ff", "#ffffff", "#ffb3b8", "#10143a"];

const newPiece = (width, height) => ({
  x: width / 2 + (Math.random() - 0.5) * width * 0.3,
  y: height * 0.45,
  vx: (Math.random() - 0.5) * width * 1.3,
  vy: -height * (0.45 + Math.random() * 0.75),
  size: 7 + Math.random() * 8,
  spin: Math.random() * 12 - 6,
  color: COLORS[Math.floor(Math.random() * COLORS.length)],
  round: Math.random() < 0.4,
});

export default function Confetti() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    const scale = Math.min(window.devicePixelRatio, 2);
    const { innerWidth: width, innerHeight: height } = window;
    canvas.width = width * scale;
    canvas.height = height * scale;
    context.scale(scale, scale);

    const pieces = Array.from({ length: PIECES }, () => newPiece(width, height));
    const started = performance.now();
    let frame = requestAnimationFrame(function draw(now) {
      const seconds = (now - started) / 1000;
      context.clearRect(0, 0, width, height);
      context.globalAlpha = Math.min(1, Math.max(0, (DURATION_MS / 1000 - seconds) * 2));
      for (const { x, y, vx, vy, size, spin, color, round } of pieces) {
        context.save();
        context.translate(x + vx * seconds * 0.8, y + vy * seconds + height * 0.75 * seconds ** 2);
        context.rotate(spin * seconds);
        context.scale(1, Math.cos(spin * 2 * seconds));
        context.fillStyle = color;
        context.beginPath();
        if (round) context.arc(0, 0, size / 2, 0, Math.PI * 2);
        else context.rect(-size / 2, -size / 2, size, size * 0.7);
        context.fill();
        context.restore();
      }
      if (seconds * 1000 < DURATION_MS) frame = requestAnimationFrame(draw);
      else context.clearRect(0, 0, width, height);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvasRef} className="confetti" aria-hidden="true" />;
}
