import { playOver, playSnap, playThread, setAudioPaused, unlockAudio } from "./audio.js";
import { t } from "./i18n.js";
import { flushSave, getBest, setBest } from "./save.js";
import { sendScore } from "./youtube.js";

// Endless kite run. The kite stays low on the screen and the sky scrolls down,
// which reads clearly in a tall feed. State survives resize.

const MODE_PLAY = "play";
const MODE_PAUSE = "pause";
const MODE_OVER = "over";

export function createGame(canvas, ui) {
  const ctx = canvas.getContext("2d");
  const keys = { left: false, right: false };
  const stars = makeStars(48);
  const hills = [0.15, 0.35, 0.55, 0.72, 0.88];

  let width = 1;
  let height = 1;
  let kiteX = 0;
  let targetX = 0;
  let kiteY = 0;
  let kiteSize = 28;
  let camera = 0;
  let elapsed = 0;
  let score = 0;
  let combo = 1;
  let lives = 3;
  let invuln = 0;
  let shake = 0;
  let taught = false;
  let mode = MODE_PLAY;
  let systemPaused = false;
  let loopOn = false;
  let lastTime = 0;
  let spawnCursor = 0;
  let pointerStamp = -1;
  const rings = [];
  const gusts = [];
  const bursts = [];

  const pauseBtn = button("pauseBtn", "", () => userPause());
  pauseBtn.innerHTML = "<i></i><i></i>";
  const pausePanel = panel();
  const pauseTitle = heading();
  const resumeBtn = button("resumeBtn", "", () => userResume(), "action");
  const pauseAgainBtn = button("pauseAgain", "", () => restart(), "action secondary");
  pausePanel.append(card(pauseTitle, resumeBtn, pauseAgainBtn));
  const overPanel = panel();
  const overTitle = heading();
  const overScore = paragraph();
  const overBest = paragraph();
  const againBtn = button("againBtn", "", () => restart(), "action");
  overPanel.append(card(overTitle, overScore, overBest, againBtn));
  ui.append(pauseBtn, pausePanel, overPanel);

  function applyCopy() {
    pauseBtn.setAttribute("aria-label", t("pause"));
    pauseTitle.textContent = t("title");
    resumeBtn.textContent = t("resume");
    pauseAgainBtn.textContent = t("again");
    overTitle.textContent = t("over");
    againBtn.textContent = t("again");
    refreshOverText();
  }

  function refreshOverText() {
    overScore.textContent = `${t("score")} ${score}`;
    overBest.textContent = `${t("best")} ${getBest()}`;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const prev = width;
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const uiBand = 76;
    kiteSize = Math.max(16, Math.min(34, height * 0.05, width * 0.07));
    kiteY = Math.max(kiteSize + 72, Math.min(height * 0.7, height - uiBand - kiteSize));
    if (prev > 1 && kiteX > 0) kiteX = (kiteX / prev) * width;
    kiteX = clamp(kiteX || width / 2, edge(), width - edge());
    targetX = clamp(targetX || kiteX, edge(), width - edge());
    if (!loopOn) draw();
  }

  function resetRun() {
    score = 0;
    combo = 1;
    lives = 3;
    invuln = 0;
    shake = 0;
    taught = false;
    elapsed = 0;
    camera = 0;
    rings.length = 0;
    gusts.length = 0;
    bursts.length = 0;
    kiteX = width / 2;
    targetX = kiteX;
    const guideY = 240;
    rings.push({
      x: width / 2,
      worldY: guideY,
      r: Math.min(110, width * 0.28),
      scored: false,
      missed: false,
      guide: true,
    });
    spawnCursor = guideY;
    mode = MODE_PLAY;
    showPanels();
    setAudioPaused(systemPaused);
  }

  function showPanels() {
    const paused = mode === MODE_PAUSE;
    const over = mode === MODE_OVER;
    pausePanel.hidden = !paused;
    overPanel.hidden = !over;
    pauseBtn.hidden = mode !== MODE_PLAY;
    if (over) refreshOverText();
  }

  function edge() {
    return Math.max(28, kiteSize);
  }

  function speed() {
    return Math.min(460, 150 + elapsed * 1.15);
  }

  function gapSize() {
    return Math.max(200, 380 - elapsed * 0.9);
  }

  function ringRadius() {
    return Math.max(34, 72 - elapsed * 0.12);
  }

  function update(dt) {
    if (keys.left) targetX -= 340 * dt;
    if (keys.right) targetX += 340 * dt;
    targetX = clamp(targetX, edge(), width - edge());
    kiteX += (targetX - kiteX) * Math.min(1, dt * 12);
    elapsed += dt;
    camera += speed() * dt;
    if (invuln > 0) invuln -= dt;
    if (shake > 0) shake -= dt;

    while (spawnCursor < camera + height + 160) {
      spawnCursor += gapSize();
      spawnRing(spawnCursor);
    }

    const kiteHit = kiteSize * 0.55;
    for (const ring of rings) {
      if (ring.scored || ring.missed) continue;
      const rel = ring.worldY - camera;
      const prev = rel + speed() * dt;
      if (prev > 0 && rel <= 0) {
        const caught = Math.abs(ring.x - kiteX) <= ring.r * 0.62;
        if (caught) catchRing(ring);
        else miss();
        ring.scored = caught;
        ring.missed = !caught;
      }
    }

    if (invuln <= 0) {
      for (const gust of gusts) {
        const gy = screenY(gust.worldY);
        if (Math.hypot(gust.x - kiteX, gy - kiteY) < gust.r + kiteHit) {
          miss();
          break;
        }
      }
    }

    for (const burst of bursts) burst.life -= dt;
    trim(rings, (item) => screenY(item.worldY) < height + 120);
    trim(gusts, (item) => screenY(item.worldY) < height + 120);
    trim(bursts, (item) => item.life > 0);

    if (score > getBest()) setBest(score);
  }

  function spawnRing(worldY) {
    const r = ringRadius();
    const sway = Math.sin(worldY * 0.004) * Math.min(width * 0.28, 160);
    const x = clamp(width / 2 + sway, r + 8, width - r - 8);
    rings.push({ x, worldY, r, scored: false, missed: false, guide: false });
    if (elapsed > 8 && Math.random() < 0.5) {
      const side = Math.random() < 0.5 ? -1 : 1;
      gusts.push({
        x: clamp(x + side * (r + 78), 36, width - 36),
        worldY: worldY - gapSize() * 0.45,
        r: 26 + Math.random() * 18,
      });
    }
  }

  function catchRing(ring) {
    score += 10 * combo;
    combo = Math.min(8, combo + 1);
    taught = true;
    playThread();
    bursts.push({ x: ring.x, worldY: ring.worldY, life: 0.35 });
  }

  function miss() {
    if (invuln > 0 || mode !== MODE_PLAY) return;
    lives -= 1;
    combo = 1;
    invuln = 0.9;
    shake = 0.25;
    playSnap();
    if (lives <= 0) endRun();
  }

  function endRun() {
    mode = MODE_OVER;
    setBest(score);
    showPanels();
    playOver();
    stopLoop();
    draw();
    // Best is updated before the score is sent, so both numbers match.
    Promise.all([flushSave(), sendScore(getBest())]).catch(() => {});
  }

  function userPause() {
    if (systemPaused || mode !== MODE_PLAY) return;
    mode = MODE_PAUSE;
    setAudioPaused(true);
    showPanels();
    stopLoop();
    draw();
    flushSave();
  }

  function userResume() {
    if (systemPaused || mode !== MODE_PAUSE) return;
    mode = MODE_PLAY;
    setAudioPaused(false);
    showPanels();
    startLoop();
  }

  function restart() {
    if (systemPaused) return;
    resetRun();
    setAudioPaused(false);
    draw();
    startLoop();
  }

  function systemPause() {
    if (systemPaused) return;
    systemPaused = true;
    setAudioPaused(true);
    ui.classList.add("frozen");
    stopLoop();
    flushSave();
  }

  function systemResume() {
    if (!systemPaused) return;
    systemPaused = false;
    ui.classList.remove("frozen");
    setAudioPaused(mode !== MODE_PLAY);
    if (mode === MODE_PLAY) startLoop();
    else draw();
  }

  function screenY(worldY) {
    return kiteY - (worldY - camera);
  }

  function draw() {
    const ox = shake > 0 ? Math.sin(shake * 80) * 6 : 0;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(ox, 0);
    drawSky();
    drawHills();
    for (const gust of gusts) drawGust(gust);
    for (const ring of rings) drawRing(ring);
    for (const burst of bursts) drawBurst(burst);
    drawString();
    drawKite();
    if (!taught) drawHint();
    drawHud();
    ctx.restore();
  }

  function drawSky() {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#1b1440");
    sky.addColorStop(0.55, "#6a2d6e");
    sky.addColorStop(1, "#e07a3d");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#fff6e8";
    for (const star of stars) {
      const y = (star.y * height + camera * star.depth) % height;
      ctx.globalAlpha = star.a;
      ctx.fillRect(star.x * width, y, star.s, star.s);
    }
    ctx.globalAlpha = 1;
  }

  function drawHills() {
    ctx.fillStyle = "#140c22";
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let i = 0; i < hills.length; i += 1) {
      const x = hills[i] * width;
      const y = height - 28 - Math.sin(camera * 0.002 + i) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd56a";
    for (let i = 0; i < 5; i += 1) {
      const x = ((i * 90 - camera * 0.15) % (width + 40)) + 10;
      ctx.fillRect(x, height - 46, 8, 10);
    }
  }

  function drawRing(ring) {
    const y = screenY(ring.worldY);
    if (y < -160 || y > height + 160) return;
    ctx.save();
    ctx.translate(ring.x, y);
    ctx.strokeStyle = ring.missed ? "#8a6070" : "#9ff7e4";
    ctx.globalAlpha = ring.scored || ring.missed ? 0.35 : 1;
    ctx.lineWidth = Math.max(4, ring.r * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, ring.r, ring.r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawGust(gust) {
    const y = screenY(gust.worldY);
    if (y < -120 || y > height + 120) return;
    ctx.save();
    ctx.translate(gust.x, y);
    ctx.rotate(elapsed + gust.worldY * 0.01);
    ctx.fillStyle = "rgba(28, 16, 58, 0.85)";
    ctx.beginPath();
    ctx.arc(0, 0, gust.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 214, 160, 0.8)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, gust.r * 0.55, 0.4, 2.4);
    ctx.stroke();
    ctx.restore();
  }

  function drawBurst(burst) {
    const y = screenY(burst.worldY);
    ctx.save();
    ctx.translate(burst.x, y);
    ctx.fillStyle = "#ffd56a";
    ctx.globalAlpha = Math.max(0, burst.life / 0.35);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const d = (1 - burst.life / 0.35) * 36;
      ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, 4, 4);
    }
    ctx.restore();
  }

  function drawString() {
    ctx.strokeStyle = "rgba(255, 246, 232, 0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width / 2, height);
    ctx.quadraticCurveTo(width / 2, (kiteY + height) / 2, kiteX, kiteY + kiteSize);
    ctx.stroke();
  }

  function drawKite() {
    const bob = Math.sin(elapsed * 3) * 3;
    ctx.save();
    ctx.translate(kiteX, kiteY + bob);
    if (invuln > 0 && Math.sin(elapsed * 30) > 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = "#ffd56a";
    ctx.beginPath();
    ctx.moveTo(0, -kiteSize);
    ctx.lineTo(kiteSize * 0.72, 0);
    ctx.lineTo(0, kiteSize * 1.15);
    ctx.lineTo(-kiteSize * 0.72, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#9d2340";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -kiteSize);
    ctx.lineTo(0, kiteSize * 1.15);
    ctx.moveTo(-kiteSize * 0.72, 0);
    ctx.lineTo(kiteSize * 0.72, 0);
    ctx.stroke();
    ctx.fillStyle = "#c23b4a";
    for (let i = 1; i <= 4; i += 1) {
      const tail = kiteSize * 1.15 + i * kiteSize * 0.38;
      const sway = Math.sin(elapsed * 6 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(sway, tail);
      ctx.lineTo(sway + 5, tail + 7);
      ctx.lineTo(sway - 5, tail + 7);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHint() {
    const guide = rings.find((ring) => ring.guide && !ring.scored && !ring.missed);
    if (!guide) return;
    const y = screenY(guide.worldY);
    const dir = Math.sign(guide.x - kiteX) || 1;
    ctx.save();
    ctx.translate(kiteX + dir * (kiteSize + 18), kiteY);
    ctx.fillStyle = "#fff6e8";
    ctx.globalAlpha = 0.5 + Math.sin(elapsed * 6) * 0.5;
    ctx.beginPath();
    ctx.moveTo(dir * 14, 0);
    ctx.lineTo(0, -8);
    ctx.lineTo(0, 8);
    ctx.fill();
    ctx.restore();
  }

  function drawHud() {
    const top = 18 + safeInset("top");
    ctx.fillStyle = "#fff6e8";
    ctx.textAlign = "center";
    ctx.font = `700 ${Math.max(18, Math.min(32, height * 0.045))}px Trebuchet MS, Segoe UI, sans-serif`;
    ctx.fillText(String(score), width / 2, top + 28);
    ctx.font = `600 ${Math.max(12, Math.min(16, height * 0.028))}px Trebuchet MS, Segoe UI, sans-serif`;
    ctx.fillText(`${t("best")} ${Math.max(getBest(), score)}`, width / 2, top + 50);
    const left = 18 + safeInset("left");
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(left + 12 + i * 22, top + 16, 7, 0, Math.PI * 2);
      ctx.fillStyle = i < lives ? "#ffd56a" : "rgba(255,246,232,0.25)";
      ctx.fill();
    }
  }

  function frame(now) {
    if (!loopOn) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (mode === MODE_PLAY && !systemPaused) update(dt);
    draw();
    if (loopOn) requestAnimationFrame(frame);
  }

  function startLoop() {
    if (loopOn || systemPaused || mode !== MODE_PLAY) return;
    loopOn = true;
    lastTime = performance.now();
    requestAnimationFrame(frame);
  }

  function stopLoop() {
    loopOn = false;
  }

  function onPointer(event) {
    if (systemPaused || mode !== MODE_PLAY) return;
    unlockAudio();
    const rect = canvas.getBoundingClientRect();
    targetX = clamp(event.clientX - rect.left, edge(), width - edge());
    pointerStamp = elapsed;
  }

  function onKeyDown(event) {
    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") keys.left = true;
    if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") keys.right = true;
    // Esc closes the pause panel. preventDefault is intentionally not called.
    if (event.key === "Escape" && !systemPaused) {
      if (mode === MODE_PLAY) userPause();
      else if (mode === MODE_PAUSE) userResume();
      else if (mode === MODE_OVER) restart();
    }
  }

  function onKeyUp(event) {
    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") keys.left = false;
    if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") keys.right = false;
  }

  function bindInput() {
    canvas.addEventListener("pointerdown", onPointer);
    canvas.addEventListener("pointermove", onPointer);
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", resize);
  }

  function bootFrame() {
    resize();
    kiteX = width / 2;
    targetX = kiteX;
    draw();
  }

  function begin() {
    applyCopy();
    resetRun();
    bindInput();
    draw();
    startLoop();
  }

  return { applyCopy, bootFrame, begin, systemPause, systemResume, resize };
}

function makeStars(count) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: Math.random(),
      y: Math.random(),
      s: Math.random() < 0.8 ? 2 : 3,
      a: 0.35 + Math.random() * 0.6,
      depth: 0.05 + Math.random() * 0.2,
    });
  }
  return stars;
}

function button(id, label, onClick, className) {
  const el = document.createElement("button");
  el.id = id;
  el.type = "button";
  el.textContent = label;
  if (className) el.className = className;
  el.addEventListener("click", onClick);
  return el;
}

function panel() {
  const el = document.createElement("div");
  el.className = "panel";
  el.hidden = true;
  return el;
}

function card(...children) {
  const el = document.createElement("div");
  el.className = "card";
  el.append(...children);
  return el;
}

function heading() {
  const el = document.createElement("h1");
  return el;
}

function paragraph() {
  return document.createElement("p");
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function trim(list, keep) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (!keep(list[i])) list.splice(i, 1);
  }
}

function safeInset(side) {
  const name = `--safe-${side}`;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name);
  const value = parseFloat(raw);
  return Number.isFinite(value) ? value : 0;
}
