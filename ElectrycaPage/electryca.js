import { initGameMode } from "../CommonClasses/gameMode.js";
import { Platform } from "../CommonClasses/platform.js";
import { Enemy } from "../CommonClasses/enemy.js";
import { Animation } from "../CommonClasses/animation.js";

/* =========================================================
   Electryca: Horror-Variante der Projektseite.
   Normalmodus: Seite komplett beleuchtet, ohne Gegner, Taschenlampe und Rätsel.
   Spielmodus: dunkel, Taschenlampe (Mausklick), Gegner, Code im Dunkeln finden.
   Spielfigur, Kamera, Türen und Tasten stecken in CommonClasses/gameMode.js.
   ========================================================= */

const FLASHLIGHT_RANGE = 350;
const FLASHLIGHT_ANGLE = Math.PI / 5;            // 36 Grad
const TUTORIAL_HALF_ANGLE = Math.PI / 6;         // halber Öffnungswinkel der festen Lampe
const MAX_ENEMIES = 6;
const CODE = "4827";

// Texte, die nur im Licht sichtbar sind: [Positionselement, Text, Schriftgröße]
const HIDDEN_TEXTS = [
    ["#hiddenCodePosition", CODE, 24],
    ["#hiddenArrowPosition", "\u279C", 60],
    ["#hiddenTextPosition", "Find the code in the dark", 24],
    ["#hiddenTextPosition2", "Toggle flashlight with left mouse click", 24],
];

const quinnPaths = Array.from({ length: 45 }, (_, i) =>
    `../Images/Animation/QuinnRunSequence.${String(i).padStart(4, "0")}.png`);

const spawnPoints = [];
const enemies = [];
const extraHelpers = [];

let gameOn = false;
let solved = false;               // Code eingegeben: Licht an
let flashlightOn = true;
let mouseX = 0;
let mouseY = 0;
let playerRef = null;
let tutorialLight = null;

const codeInput = document.getElementById("codeInput");
const lightbox = document.getElementById("lightbox");

const syncLights = () => document.body.classList.toggle("lights-on", !gameOn || solved);

/* ---------- Feste, flackernde Lampe ---------- */

class FlickeringLight {
    constructor(x, y, range) {
        this.x = x;
        this.y = y;
        this.range = range;
        this.isOn = true;
        this.timer = 0;
        this.nextFlicker = 10;
    }

    update(deltaTime) {
        if (!Number.isFinite(deltaTime)) return;
        this.timer += deltaTime;
        if (this.timer >= this.nextFlicker) {
            this.isOn = !this.isOn;
            this.timer = 0;
            this.nextFlicker = this.isOn ? 70 + Math.random() * 300 : 150 + Math.random() * 600;
        }
    }

    draw(ctx) {
        if (!this.isOn) return;
        ctx.save();
        ctx.fillStyle = "rgba(255, 245, 180, 0.25)";
        ctx.beginPath();
        conePath(ctx, this.x - scrollX, this.y - scrollY, this.range, Math.PI / 2 - TUTORIAL_HALF_ANGLE, Math.PI / 2 + TUTORIAL_HALF_ANGLE);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}

/* ---------- Licht-Geometrie ---------- */

function conePath(ctx, x, y, range, a0, a1) {
    ctx.moveTo(x, y);
    ctx.arc(x, y, range, a0, a1);
}

function flashCone(player) {
    const x = player.x + player.width / 2 - scrollX;
    const y = player.y + player.height / 2 - scrollY;
    return { x, y, angle: Math.atan2(mouseY - y, mouseX - x) };
}

function drawClipped(ctx, x, y, range, a0, a1, draw) {
    ctx.save();
    ctx.beginPath();
    conePath(ctx, x, y, range, a0, a1);
    ctx.closePath();
    ctx.clip();
    draw();
    ctx.restore();
}

const angleBetween = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function isEnemyIlluminated(enemy, player) {
    const ex = enemy.x + enemy.width / 2;
    const ey = enemy.y + enemy.height / 2;

    if (tutorialLight.isOn) {
        const dx = ex - tutorialLight.x;
        const dy = ey - tutorialLight.y;
        if (Math.hypot(dx, dy) <= tutorialLight.range &&
            Math.abs(angleBetween(Math.atan2(dy, dx), Math.PI / 2)) <= TUTORIAL_HALF_ANGLE) return true;
    }

    if (flashlightOn) {
        const px = player.x + player.width / 2;
        const py = player.y + player.height / 2;
        const dx = ex - px;
        const dy = ey - py;
        if (Math.hypot(dx, dy) > FLASHLIGHT_RANGE) return false;
        const dir = Math.atan2(mouseY + scrollY - py, mouseX + scrollX - px);
        return Math.abs(angleBetween(Math.atan2(dy, dx), dir)) <= FLASHLIGHT_ANGLE / 2;
    }
    return false;
}

function drawEnemy(enemy, dt, ctx, player) {
    if (solved) {                                    // Licht an: Gegner stehen still und sind sichtbar
        enemy.isLit = true;
        enemy.draw(ctx);
        return;
    }

    enemy.isLit = isEnemyIlluminated(enemy, player);
    enemy.update(dt);
    if (enemy.animation && enemy.isMoving) enemy.animation.update(dt);

    // Gezeichnet wird nur, was im Lichtkegel liegt
    if (flashlightOn) {
        const f = flashCone(player);
        drawClipped(ctx, f.x, f.y, FLASHLIGHT_RANGE, f.angle - FLASHLIGHT_ANGLE / 2, f.angle + FLASHLIGHT_ANGLE / 2, () => enemy.draw(ctx));
    }
    if (tutorialLight.isOn) {
        drawClipped(ctx, tutorialLight.x - scrollX, tutorialLight.y - scrollY, tutorialLight.range,
            Math.PI / 2 - TUTORIAL_HALF_ANGLE, Math.PI / 2 + TUTORIAL_HALF_ANGLE, () => enemy.draw(ctx));
    }
}

function drawFlashlight(ctx, player) {
    if (!flashlightOn) return;
    const f = flashCone(player);
    ctx.save();
    ctx.fillStyle = "rgba(255, 245, 180, 0.25)";
    ctx.beginPath();
    conePath(ctx, f.x, f.y, FLASHLIGHT_RANGE, f.angle - FLASHLIGHT_ANGLE / 2, f.angle + FLASHLIGHT_ANGLE / 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawHiddenText(ctx, player, text, x, y, size) {
    ctx.save();
    ctx.font = `bold ${size}px Arial`;
    ctx.fillStyle = "#fff5b4";

    if (!solved) {                                   // nur dort sichtbar, wo Licht hinfällt
        ctx.beginPath();
        if (flashlightOn) {
            const f = flashCone(player);
            conePath(ctx, f.x, f.y, FLASHLIGHT_RANGE, f.angle - FLASHLIGHT_ANGLE / 2, f.angle + FLASHLIGHT_ANGLE / 2);
        }
        if (tutorialLight.isOn) {
            conePath(ctx, tutorialLight.x - scrollX, tutorialLight.y - scrollY, tutorialLight.range,
                Math.PI / 2 - TUTORIAL_HALF_ANGLE, Math.PI / 2 + TUTORIAL_HALF_ANGLE);
        }
        ctx.clip();
    }

    ctx.fillText(text, x - scrollX, y - scrollY);
    ctx.restore();
}

/* ---------- Helferplattformen (nur im Spielmodus) ---------- */

function layoutHelpers() {
    extraHelpers.forEach((el) => el.remove());
    extraHelpers.length = 0;

    const infoArea = document.querySelector(".info-area");
    const infos = [...document.querySelectorAll(".info-platform")];
    const helpers = [...document.querySelectorAll(".helper-platform")];
    const GAP = 39;

    // 1) Jede Helferplattform neben ihre Info-Box setzen
    helpers.forEach((helper, index) => {
        const info = infos[index];
        if (!info) return;
        const infoRect = info.getBoundingClientRect();
        const areaRect = helper.offsetParent.getBoundingClientRect();
        helper.style.top = `${infoRect.top + infoRect.height / 2 - areaRect.top - helper.offsetHeight / 2}px`;
        helper.style.left = index % 2 === 0
            ? `${infoRect.right - areaRect.left + GAP}px`
            : `${infoRect.left - areaRect.left - helper.offsetWidth - GAP}px`;
    });

    // 2) Bei hohen Info-Boxen zusätzliche Stufen einfügen
    const areaRect = infoArea.getBoundingClientRect();
    infos.forEach((info, index) => {
        const helper = info.nextElementSibling;
        if (!helper?.classList.contains("helper-platform")) return;

        const infoRect = info.getBoundingClientRect();
        const top = infoRect.top - areaRect.top;
        const left = index % 2 === 0
            ? infoRect.right - areaRect.left + GAP
            : infoRect.left - areaRect.left - helper.offsetWidth - GAP;

        const steps = infoRect.height >= 420 ? [0.8, 0.5, 0.2] : infoRect.height > 300 ? [0.65, 0.3] : null;
        if (!steps) return;

        helper.style.left = `${left}px`;
        helper.style.top = `${top + infoRect.height * steps[0]}px`;

        for (const s of steps.slice(1)) {
            const extra = document.createElement("div");
            extra.classList.add("helper-platform");
            extra.style.left = `${left}px`;
            extra.style.top = `${top + infoRect.height * s}px`;
            infoArea.appendChild(extra);
            extraHelpers.push(extra);
        }
    });
}

/* ---------- Gegner ---------- */

function buildSpawnPoints() {
    spawnPoints.length = 0;
    const infos = [...document.querySelectorAll(".info-platform")].slice(1);   // die erste bleibt frei
    [...infos, ...document.querySelectorAll(".screenshot-gallery")]
        .forEach((el) => spawnPoints.push(new Platform(el)));

    const helpers = [...document.querySelectorAll(".helper-platform")]
        .map((el) => new Platform(el))
        .sort(() => Math.random() - 0.5);
    spawnPoints.push(...helpers.slice(0, 2));
}

function spawnEnemies(player) {
    while (enemies.length < MAX_ENEMIES) {
        const free = spawnPoints.filter((p) => !enemies.some((e) => e.getStandingPlatform(e) === p));
        if (!free.length) break;
        const b = free[Math.floor(Math.random() * free.length)].getBounds();
        enemies.push(new Enemy(b.x + Math.random() * (b.width - 60), b.y - 80, player, spawnPoints, new Animation(quinnPaths, 30)));
    }
}

/* ---------- Spielmodus ---------- */

const game = initGameMode({
    platforms: ".info-platform, .helper-platform, .screenshot-gallery, .screenshot-category",
    spawnOn: ".project-entry",
    spawnAt: 0,
    spawnFromBottom: true,
    isBlocked: () => lightbox.classList.contains("active") || document.activeElement === codeInput,

    onBeforeActivate() {          // Spielelemente sind jetzt sichtbar, Helferplattformen lassen sich messen
        gameOn = true;
        layoutHelpers();
    },

    onActivate(player) {
        playerRef = player;
        solved = false;
        flashlightOn = true;
        syncLights();
        buildSpawnPoints();
        spawnEnemies(player);
        const r = document.getElementById("lightposition").getBoundingClientRect();
        tutorialLight = new FlickeringLight(r.left + scrollX, r.top + scrollY, 300);
    },

    onDeactivate() {
        gameOn = false;
        playerRef = null;
        enemies.length = 0;
        spawnPoints.length = 0;
        extraHelpers.forEach((el) => el.remove());
        extraHelpers.length = 0;
        syncLights();
    },

    onFrame(dt, ctx) {
        const player = playerRef;
        if (!player || !tutorialLight) return;

        tutorialLight.update(dt);
        tutorialLight.draw(ctx);
        enemies.forEach((enemy) => drawEnemy(enemy, dt, ctx, player));
        drawFlashlight(ctx, player);

        for (const [selector, text, size] of HIDDEN_TEXTS) {
            const r = document.querySelector(selector).getBoundingClientRect();
            drawHiddenText(ctx, player, text, r.left + scrollX, r.top + scrollY, size);
        }
    },
});

syncLights();

codeInput?.addEventListener("input", () => {
    if (codeInput.value === CODE) {
        solved = true;
        syncLights();
    }
});

document.addEventListener("mousemove", (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
});

// Linksklick schaltet die Taschenlampe, aber nicht auf Bedienelementen
addEventListener("click", (e) => {
    if (!gameOn || e.target.closest("button, a, input, .project-entry, .lightbox, .topbar, .screenshot-category")) return;
    flashlightOn = !flashlightOn;
});

addEventListener("resize", () => {
    if (!gameOn) return;
    layoutHelpers();
    game.refreshPlatforms();
});

/* =========================================================
   Galerie und Lightbox
   ========================================================= */

document.querySelectorAll(".screenshot-category").forEach((category) => {
    category.querySelector(".screenshot-summary").addEventListener("click", (event) => {
        event.preventDefault();
        category.classList.toggle("open");
    });
});

const lightboxImage = document.getElementById("lightbox-image");
const counter = document.getElementById("lightbox-counter");
const categoryLabel = document.getElementById("lightbox-category");
const screenshots = document.querySelectorAll(".screenshot-grid img");

let currentImageIndex = 0;

function showImage(index) {
    currentImageIndex = index;
    const img = screenshots[index];
    lightboxImage.src = img.src;
    lightboxImage.alt = img.alt;
    categoryLabel.textContent = img.closest(".screenshot-category").querySelector(".screenshot-summary").textContent;
    counter.textContent = `${index + 1} / ${screenshots.length}`;
}

const previousImage = () => showImage((currentImageIndex - 1 + screenshots.length) % screenshots.length);
const nextImage = () => showImage((currentImageIndex + 1) % screenshots.length);

function closeLightbox() {
    lightbox.classList.remove("active");
    lightboxImage.src = "";
}

screenshots.forEach((img, index) => {
    img.addEventListener("click", () => {
        lightbox.classList.add("active");
        showImage(index);
    });
});

document.querySelector(".lightbox-prev").addEventListener("click", previousImage);
document.querySelector(".lightbox-next").addEventListener("click", nextImage);
document.querySelector(".lightbox-close").addEventListener("click", closeLightbox);

lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
});

document.addEventListener("keydown", (event) => {
    if (!lightbox.classList.contains("active")) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") previousImage();
    if (event.key === "ArrowRight") nextImage();
});