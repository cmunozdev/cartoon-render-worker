// Warm paper backdrop for the emoji-hearts short: one 1080 x 1920 canvas, seeded so every render is identical.
// Same sheet as the emoji test (sticker + caption cards on paper), rebuilt here so this composition does not
// depend on the test folder. Built once per bundle and reused.
const rnd = (() => { let s = 20261130; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();

export const paperUrl = (w = 1080, h = 1920): string => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#f2e2c6";
  g.fillRect(0, 0, w, h);
  // soft top-left window light
  const rg = g.createRadialGradient(w * 0.30, h * 0.16, 0, w * 0.30, h * 0.16, Math.hypot(w, h) * 0.72);
  rg.addColorStop(0, "#fdf6e6");
  rg.addColorStop(0.45, "#f6e9d1");
  rg.addColorStop(1, "#e8d2ae");
  g.fillStyle = rg;
  g.fillRect(0, 0, w, h);
  // fibres
  g.lineCap = "round";
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w, y = rnd() * h, len = 4 + rnd() * 34, a = (rnd() - 0.5) * 0.5;
    g.strokeStyle = rnd() < 0.5 ? "rgba(120,88,52,0.045)" : "rgba(255,252,240,0.07)";
    g.lineWidth = 0.6 + rnd() * 0.9;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  // pulp specks
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(120,86,50,${0.03 + rnd() * 0.05})`;
    g.beginPath();
    g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  // edge vignette
  const vg = g.createRadialGradient(w / 2, h * 0.44, h * 0.28, w / 2, h * 0.44, h * 0.78);
  vg.addColorStop(0, "rgba(90,58,30,0)");
  vg.addColorStop(0.72, "rgba(90,58,30,0.05)");
  vg.addColorStop(1, "rgba(78,48,24,0.16)");
  g.fillStyle = vg;
  g.fillRect(0, 0, w, h);
  return cv.toDataURL("image/jpeg", 0.92);
};
