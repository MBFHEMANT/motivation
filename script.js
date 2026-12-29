"use strict";

/* =========================
   CONFIGURATION
========================= */

const motivations = [
  {
    image: "images/I1.png",
    audio: "audios/A1.ogg",
    rune: "gothic"
  },
  {
    image: "images/I2.png",
    audio: "audios/A2.ogg",
    rune: "vault"
  },
  {
    image: "images/I3.png",
    audio: "audios/A3.ogg",
    rune: "demon"
  },
  {
    image: "images/I4.png",
    audio: "audios/A4.ogg",
    rune: "temple"
  },
  {
    image: "images/I5.png",
    audio: "audios/A5.ogg",
    rune: "energy"
  },
  {
    image: "images/I6.png",
    audio: "audios/A6.ogg",
    rune: "royal"
  },
  {
    image: "images/I7.png",
    audio: "audios/A7.ogg",
    rune: "final"
  }
];

const $ = id => document.getElementById(id);

const menu = $("menu");
const doors = $("doors");
const experience = $("experience");
const photo = $("motivationPhoto");
const audio = $("audio");
const cursor = $("birthdayCursor");
const transition = $("transition");
const lightPulse = $("lightPulse");

const backButton = $("backButton");
const playPause = $("playPause");
const replayButton = $("replayButton");
const muteButton = $("muteButton");
const audioStatus = $("audioStatus");
const endMessage = $("endMessage");

const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

const coarsePointer = window.matchMedia(
  "(pointer: coarse)"
).matches;

let scene = "menu";
let currentIndex = -1;
let transitionTimers = [];
let audioReady = false;
let audioContext = null;
let analyser = null;
let audioSource = null;
let frequencyData = null;
let lastBeat = 0;
let beatStrength = 0;
let audioEnded = false;

/* =========================
   SEVEN ORIGINAL RUNES
========================= */

const runeShapes = {

  gothic: `
    <path d="M50 5 L83 30 L83 69 L50 95
             L17 69 L17 30 Z"/>
    <path d="M50 16 L50 83 M30 38 L70 38
             M33 58 L50 72 L67 58"/>
  `,

  vault: `
    <circle cx="50" cy="50" r="37"/>
    <circle cx="50" cy="50" r="24"/>
    <path d="M50 7 V30 M50 70 V93
             M7 50 H30 M70 50 H93"/>
    <path d="M50 36 L64 50 L50 64 L36 50 Z"/>
  `,

  demon: `
    <path d="M12 13 L35 29 L50 19 L65 29 L88 13
             L78 58 L50 90 L22 58 Z"/>
    <path d="M23 40 L43 48 L34 57 Z
             M77 40 L57 48 L66 57 Z"/>
    <path d="M39 69 L50 77 L61 69"/>
  `,

  temple: `
    <path d="M50 6 L90 50 L50 94 L10 50 Z"/>
    <path d="M50 23 L75 50 L50 77 L25 50 Z"/>
    <path d="M50 6 V94 M10 50 H90"/>
  `,

  energy: `
    <path d="M58 5 L22 55 H47 L40 95
             L82 40 H56 Z"/>
    <path d="M20 17 L9 37 M80 64 L91 83"/>
  `,

  royal: `
    <path d="M12 30 L30 48 L50 14 L70 48
             L88 30 L79 75 H21 Z"/>
    <path d="M22 84 H78 M50 36 V67"/>
    <circle cx="12" cy="24" r="4"/>
    <circle cx="88" cy="24" r="4"/>
  `,

  final: `
    <path d="M50 4 L61 30 L88 18 L76 44
             L96 55 L72 63 L79 88 L53 74
             L35 96 L31 69 L5 72 L22 49
             L9 24 L37 31 Z"/>
    <path d="M50 30 L68 52 L50 73 L32 52 Z"/>
  `
};

function runeSVG(name) {
  return `
    <svg viewBox="0 0 100 100"
         fill="none"
         stroke="currentColor"
         stroke-width="3"
         stroke-linejoin="round"
         aria-hidden="true">
      ${runeShapes[name]}
    </svg>
  `;
}

function numberLabel(index) {
  return String(index + 1).padStart(2, "0");
}

/* =========================
   BUILD DOORS
========================= */

function buildDoors() {
  const fragment = document.createDocumentFragment();

  motivations.forEach((item, index) => {
    const button = document.createElement("button");
    const number = numberLabel(index);

    button.type = "button";
    button.className = `door door-${index + 1}`;
    button.setAttribute(
      "aria-label",
      `Open Motivation ${number}`
    );

    button.innerHTML = `
      <div class="door-arch" aria-hidden="true">

        <div class="door-frame"></div>
        <div class="door-inner"></div>
        <div class="door-portal"></div>

        <div class="door-leaf">

          <div class="door-panel"></div>

          <div class="door-rune">
            ${runeSVG(item.rune)}
          </div>

          <span class="door-number">${number}</span>

          <span class="door-handle"></span>
          <span class="door-hinge hinge-top"></span>
          <span class="door-hinge hinge-bottom"></span>

        </div>

        <div class="door-edge"></div>

      </div>

      <span class="door-label">
        MOTIVATION ${number}
      </span>
    `;

    button.addEventListener("click", () => {
      openDoor(index, button);
    });

    fragment.appendChild(button);
  });

  doors.appendChild(fragment);
}

/* =========================
   SCENE MANAGEMENT
========================= */

function setScene(next) {
  scene = next;

  document.body.classList.toggle(
    "scene-experience", next === "experience"
  );

  document.body.classList.toggle(
    "scene-transition", next === "transition"
  );
}

function later(callback, delay) {
  const timer = window.setTimeout(callback, delay);
  transitionTimers.push(timer);
  return timer;
}

function clearTimers() {
  transitionTimers.forEach(clearTimeout);
  transitionTimers = [];
}

function resetDoors() {
  doors.classList.remove("has-selection");

  doors.querySelectorAll(".door").forEach(button => {
    button.classList.remove("selected");
    button.disabled = false;
  });
}

function stopAudio() {
  audio.pause();

  try {
    audio.currentTime = 0;
  } catch (_) {}

  audio.removeAttribute("src");
  audio.load();

  audioEnded = false;
  beatStrength = 0;
  lightPulse.style.opacity = "0";
}

/* =========================
   MAGICAL DOOR TRANSITION
========================= */

function openDoor(index, button) {
  if (scene !== "menu") return;

  setScene("transition");
  currentIndex = index;

  doors.classList.add("has-selection");

  doors.querySelectorAll(".door").forEach(door => {
    door.disabled = true;
  });

  button.classList.add("selected");

  /*
    Start audio inside the original click interaction.
    This is important for mobile autoplay restrictions.
  */

  prepareAudio(index);
  startAudio();

  transition.classList.remove("active");
  void transition.offsetWidth;
  transition.classList.add("active");

  burst(
    window.innerWidth / 2,
    window.innerHeight / 2,
    45
  );

  lightning(
    window.innerWidth / 2,
    window.innerHeight * .7,
    window.innerHeight * .55,
    -1
  );

  const delay = reducedMotion ? 80 : 850;

  later(() => {
    showExperience(index);
  }, delay);

  later(() => {
    transition.classList.remove("active");
  }, reducedMotion ? 100 : 1700);
}

/* =========================
   AUDIO
========================= */

function prepareAudio(index) {
  audio.pause();

  audio.src = motivations[index].audio;
  audio.load();

  audioEnded = false;
  audioStatus.textContent = "";
  endMessage.hidden = true;

  playPause.textContent = "PAUSE";
  muteButton.textContent = audio.muted ? "UNMUTE" : "MUTE";
}

function initAudioAnalysis() {
  if (audioReady) {
    if (audioContext && audioContext.state === "suspended") {
      audioContext.resume().catch(() => {});
    }
    return;
  }

  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    /*
      Web Audio is optional. Avoid attaching a media
      element to a Web Audio graph on file://, where
      local-file restrictions may prevent audio output.
    */

    if (location.protocol === "file:") return;

    audioContext = new AudioContextClass();

    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = .78;

    audioSource =
      audioContext.createMediaElementSource(audio);

    audioSource.connect(analyser);
    analyser.connect(audioContext.destination);

    frequencyData =
      new Uint8Array(analyser.frequencyBinCount);

    audioReady = true;

    audioContext.resume().catch(() => {});

  } catch (error) {
    console.warn("Audio analysis unavailable:", error);
  }
}

function startAudio() {
  initAudioAnalysis();

  const promise = audio.play();

  if (promise !== undefined) {
    promise.catch(error => {
      if (error.name === "AbortError") return;

      audioStatus.textContent =
        "Tap PLAY to start the audio.";

      playPause.textContent = "PLAY";
    });
  }
}

function updateAudioReactive() {
  if (
    !audioReady ||
    !analyser ||
    !frequencyData ||
    audio.paused ||
    scene !== "experience"
  ) {
    beatStrength *= .88;
    return;
  }

  analyser.getByteFrequencyData(frequencyData);

  let bass = 0;

  for (let i = 1; i <= 6; i++) {
    bass += frequencyData[i];
  }

  bass = bass / (6 * 255);

  beatStrength = beatStrength * .8 + bass * .2;

  lightPulse.style.opacity =
    String(Math.min(.32, beatStrength * .42));

  const now = performance.now();

  if (
    bass > .78 &&
    now - lastBeat > 900 &&
    !reducedMotion
  ) {
    lastBeat = now;

    lightning(
      Math.random() * window.innerWidth,
      Math.random() * window.innerHeight,
      window.innerHeight * .28,
      Math.random() > .5 ? 1 : -1
    );
  }
}

/* =========================
   EXPERIENCE
========================= */

function showExperience(index) {
  menu.hidden = true;

  experience.hidden = false;
  experience.classList.remove("paused");

  photo.src = motivations[index].image;
  photo.alt = `Motivation ${numberLabel(index)}`;

  $("currentNumber").textContent =
    `MOTIVATION ${numberLabel(index)}`;

  setScene("experience");

  endMessage.hidden = true;

  burst(
    window.innerWidth / 2,
    window.innerHeight * .65,
    30
  );

  lightning(
    window.innerWidth * .25,
    window.innerHeight * .75,
    window.innerHeight * .65,
    -1
  );

  window.scrollTo(0, 0);
}

function backToDoors() {
  clearTimers();
  stopAudio();

  transition.classList.remove("active");

  experience.hidden = true;
  menu.hidden = false;

  photo.removeAttribute("src");

  resetDoors();

  currentIndex = -1;
  setScene("menu");

  audioStatus.textContent = "";
  endMessage.hidden = true;

  clearEffects();

  window.scrollTo({
    top: 0,
    behavior: "auto"
  });
}

backButton.addEventListener("click", backToDoors);

playPause.addEventListener("click", () => {
  if (scene !== "experience") return;

  if (audio.paused || audioEnded) {

    if (audioEnded) {
      audio.currentTime = 0;
      audioEnded = false;
      endMessage.hidden = true;
    }

    startAudio();

  } else {
    audio.pause();
  }
});

replayButton.addEventListener("click", () => {
  if (scene !== "experience") return;

  audio.currentTime = 0;
  audioEnded = false;
  endMessage.hidden = true;

  startAudio();

  burst(
    window.innerWidth / 2,
    window.innerHeight / 2,
    28
  );
});

muteButton.addEventListener("click", () => {
  audio.muted = !audio.muted;

  muteButton.textContent =
    audio.muted ? "UNMUTE" : "MUTE";
});

audio.addEventListener("play", () => {
  playPause.textContent = "PAUSE";
  experience.classList.remove("paused");
  audioStatus.textContent = "";
  endMessage.hidden = true;
});

audio.addEventListener("pause", () => {
  playPause.textContent = "PLAY";
  experience.classList.add("paused");
  lightPulse.style.opacity = "0";
});

audio.addEventListener("ended", () => {
  audioEnded = true;
  endMessage.hidden = false;
  playPause.textContent = "PLAY";
  experience.classList.add("paused");
  lightPulse.style.opacity = "0";
});

audio.addEventListener("error", () => {
  if (currentIndex < 0 || !audio.getAttribute("src")) return;

  audioStatus.textContent =
    `Unable to play ${motivations[currentIndex].audio}. ` +
    `Check the file name and browser support.`;

  playPause.textContent = "PLAY";
});

photo.addEventListener("error", () => {
  if (scene !== "experience" || currentIndex < 0) return;

  audioStatus.textContent =
    `Image not found: ${motivations[currentIndex].image}`;
});

/* =========================
   CURSOR FOLLOWING TEXT
========================= */

let cursorX = window.innerWidth / 2;
let cursorY = window.innerHeight / 2;
let targetX = cursorX;
let targetY = cursorY;
let lastSpark = 0;

window.addEventListener("pointermove", event => {
  if (coarsePointer || scene !== "menu") return;

  const halfWidth = cursor.offsetWidth / 2;

  targetX = Math.max(
    halfWidth + 8,
    Math.min(window.innerWidth - halfWidth - 8, event.clientX)
  );

  targetY = Math.max(
    18,
    Math.min(window.innerHeight - 18, event.clientY + 28)
  );

  const now = performance.now();

  if (now - lastSpark > 35) {
    lastSpark = now;
    spark(event.clientX, event.clientY);
  }
}, { passive: true });

function updateCursor() {
  if (coarsePointer) return;

  cursorX += (targetX - cursorX) * .17;
  cursorY += (targetY - cursorY) * .17;

  cursor.style.left = `${cursorX}px`;
  cursor.style.top = `${cursorY}px`;
}

/* =========================
   CANVAS PARTICLES
========================= */

const canvas = $("effects");
const ctx = canvas.getContext("2d");

let width = window.innerWidth;
let height = window.innerHeight;
let particles = [];
let bolts = [];
let lastFrame = 0;
let animationId = 0;

const MAX_PARTICLES = coarsePointer ? 65 : 110;

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function ember() {
  if (particles.length >= MAX_PARTICLES) return;

  particles.push({
    x: Math.random() * width,
    y: height + 10,
    vx: (Math.random() - .5) * 22,
    vy: -15 - Math.random() * 35,
    life: 2 + Math.random() * 4,
    maxLife: 6,
    size: 1 + Math.random() * 2,
    type: "ember"
  });
}

function spark(x, y) {
  if (reducedMotion || particles.length >= MAX_PARTICLES) return;

  particles.push({
    x, y,
    vx: (Math.random() - .5) * 65,
    vy: -Math.random() * 60,
    life: .35 + Math.random() * .35,
    maxLife: .7,
    size: 1 + Math.random() * 2,
    type: "spark"
  });
}

function burst(x, y, count) {
  if (reducedMotion) return;

  for (let i = 0; i < count; i++) {
    if (particles.length >= MAX_PARTICLES) break;

    const angle = Math.random() * Math.PI * 2;
    const speed = 45 + Math.random() * 180;

    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: .5 + Math.random() * .7,
      maxLife: 1.2,
      size: 1 + Math.random() * 3,
      type: "burst"
    });
  }
}

function clearEffects() {
  particles = [];
  bolts = [];
  ctx.clearRect(0, 0, width, height);
}

/* =========================
   UPWARD / DOWNWARD LIGHTNING
========================= */

function lightning(x, y, length, direction) {
  if (reducedMotion || bolts.length >= 3) return;

  const points = [{ x, y }];
  let px = x;
  let py = y;

  const segments = 12;
  const step = length / segments;

  for (let i = 0; i < segments; i++) {
    px += (Math.random() - .5) * 42;
    py += step * direction;

    points.push({ x: px, y: py });
  }

  const branches = [];

  for (let i = 3; i < points.length - 2; i += 4) {
    const p = points[i];
    const side = Math.random() > .5 ? 1 : -1;

    branches.push([
      p,
      {
        x: p.x + side * 22,
        y: p.y + direction * step * .7
      },
      {
        x: p.x + side * 36,
        y: p.y + direction * step * 1.8
      }
    ]);
  }

  bolts.push({
    points,
    branches,
    life: .24,
    maxLife: .24
  });
}

function drawPath(points) {
  ctx.beginPath();

  points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });

  ctx.stroke();
}

function drawLightning(bolt) {
  const alpha = Math.max(0, bolt.life / bolt.maxLife);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const paths = [bolt.points, ...bolt.branches];

  ctx.shadowColor = "#ff002b";
  ctx.shadowBlur = 14;
  ctx.strokeStyle = "#ff003b";
  ctx.lineWidth = 5;

  paths.forEach(drawPath);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#ffd5df";
  ctx.lineWidth = 1.5;

  paths.forEach(drawPath);

  ctx.restore();
}

/* =========================
   MAIN ANIMATION LOOP
========================= */

let emberAccumulator = 0;
let nextLightning = 0;

function frame(time) {
  if (document.hidden) return;

  const dt = Math.min(
    (time - (lastFrame || time)) / 1000,
    .05
  );

  lastFrame = time;

  ctx.clearRect(0, 0, width, height);

  if (!reducedMotion) {
    emberAccumulator += dt;

    if (emberAccumulator > .09) {
      ember();
      emberAccumulator = 0;
    }
  }

  if (
    scene === "experience" &&
    !audio.paused &&
    !reducedMotion &&
    time > nextLightning
  ) {
    nextLightning = time + 2500 + Math.random() * 2500;

    const x = Math.random() > .5
      ? width * .12
      : width * .88;

    const upward = Math.random() > .5;

    lightning(
      x,
      upward ? height * .85 : height * .15,
      height * (.3 + Math.random() * .35),
      upward ? -1 : 1
    );
  }

  particles = particles.filter(p => p.life > 0);

  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.type === "ember") {
      p.vx += Math.sin(time * .001 + p.y) * dt * 10;
    }

    ctx.globalAlpha = Math.max(
      0,
      Math.min(1, p.life / p.maxLife)
    );

    ctx.fillStyle = "#ff3154";
    ctx.shadowColor = "#ff002b";
    ctx.shadowBlur = 7;

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;

  bolts = bolts.filter(bolt => bolt.life > 0);

  for (const bolt of bolts) {
    drawLightning(bolt);
    bolt.life -= dt;
  }

  updateCursor();
  updateAudioReactive();

  animationId = requestAnimationFrame(frame);
}

/* =========================
   VISIBILITY & KEYBOARD
========================= */

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    cancelAnimationFrame(animationId);

    if (!audio.paused) {
      audio.pause();
    }
  } else {
    lastFrame = 0;
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(frame);
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    if (scene === "experience" || scene === "transition") {
      backToDoors();
    }
  }
});

window.addEventListener("resize", resizeCanvas);

window.addEventListener("pagehide", () => {
  cancelAnimationFrame(animationId);
  audio.pause();
  clearTimers();
});

/* =========================
   INITIALIZATION
========================= */

function initialCinematic() {
  setScene("menu");

  const intro = $("intro");

  window.setTimeout(() => {
    intro.remove();
    cursor.classList.add("visible");
  }, reducedMotion ? 100 : 1850);
}

buildDoors();
resizeCanvas();
initialCinematic();

animationId = requestAnimationFrame(frame);