import { initGameMode } from "../CommonClasses/gameMode.js";
import { Platform } from "../CommonClasses/platform.js";
import { Enemy } from "../CommonClasses/enemy.js";
import { Animation } from "../CommonClasses/animation.js";

/* =========================================================
   Home Sweet Home: die Seite ist zuerst ein übertrieben einladendes Zuhause.
   Nach einer Weile reißt sie auf und zeigt die echte Welt (gleiches Layout, andere Farben).
   Risse lassen sich reparieren (E halten) oder durchschreiten (W). Hinter dem Riss warten Gegner,
   die man mit Möbeln besiegt (E aufnehmen, linke Maustaste werfen).
   Normalmodus: ganz normale Projektseite, ohne Risse und Gegner.
   Spielfigur, Kamera, Türen und Tasten stecken in CommonClasses/gameMode.js.
   ========================================================= */

const FIRST_CRACK_AFTER = 5000;   // ms nach Spielstart
const NEXT_CRACK_EVERY = 10000;
const MAX_CRACKS = 5;
const CRACK_GROW_TIME = 3000;
const REPAIR_TIME = 1500;          // ms, E halten
const REPAIRS_TO_STAY = 5;         // so viele Risse repariert = man bleibt
const ENEMY_COUNT = 5;
const PICKUP_DISTANCE = 70;

const FURNITURE_IMAGES = ["cabinet", "chair", "drawer", "niceChair", "table"].map((n) => `../Images/Furniture/${n}.png`);
const glitchPaths = Array.from({ length: 10 }, (_, i) => `../Images/GlitchAnimation/GlitchEnemy_${String(i).padStart(2, "0")}.png`);
const createGlitchAnimation = () => new Animation(glitchPaths, 150);

/* ---------- Möbel und Gegner ---------- */

class Furniture {
    constructor(x, y, imageSrc, platforms) {
        this.x = x;
        this.y = y;
        this.width = 100;
        this.height = 100;
        this.image = new Image();
        this.image.src = imageSrc;
        this.platforms = platforms;
        this.isPickedUp = false;
        this.isThrown = false;
        this.vx = 0;
        this.vy = 0;
        this.gravity = 0.4;
    }

    update() {
        if (this.isPickedUp) return;
        this.x += this.vx;
        const previousY = this.y;
        this.vy += this.gravity;
        this.y += this.vy;

        for (const platform of this.platforms) {
            const b = platform.getBounds();
            const overlapsHorizontally = this.x + this.width > b.x && this.x < b.x + b.width;
            if (overlapsHorizontally && previousY + this.height <= b.y + 5 && this.y + this.height >= b.y && this.vy >= 0) {
                this.y = b.y - this.height;
                this.vy = 0;
                this.vx -= this.vx * 0.1;   // Reibung
            }
        }
    }

    draw(ctx) {
        ctx.drawImage(this.image, this.x - scrollX, this.y - scrollY, this.width, this.height);
    }

    pickUp() {
        this.isPickedUp = true;
        this.isThrown = false;
        this.vx = 0;
        this.vy = 0;
    }

    throw(angle, speed = 16) {
        this.isPickedUp = false;
        this.isThrown = true;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
    }

    checkCollision(enemy) {
        const overlaps = this.x < enemy.x + enemy.width && this.x + this.width > enemy.x &&
            this.y < enemy.y + enemy.height && this.y + this.height > enemy.y;
        if (!overlaps) return null;

        const overlapX = Math.min(this.x + this.width, enemy.x + enemy.width) - Math.max(this.x, enemy.x);
        const overlapY = Math.min(this.y + this.height, enemy.y + enemy.height) - Math.max(this.y, enemy.y);

        if (overlapX < overlapY) {
            return { direction: this.x + this.width / 2 < enemy.x + enemy.width / 2 ? "left" : "right" };
        }
        return { direction: this.y + this.height / 2 < enemy.y + enemy.height / 2 ? "top" : "bottom" };
    }
}

class FurnitureEnemy extends Enemy {
    constructor(x, y, player, platforms, health = 1, animation = createGlitchAnimation()) {
        super(x, y, player, platforms, animation, 10);
        this.health = health;
        this.dead = false;
    }

    takeDamage(damage = 1, hitDirection) {
        this.health -= damage;
        if (this.health <= 0) this.dead = true;

        const force = 10;
        switch (hitDirection) {
            case "right": this.vx = -force; this.vy = -force / 2; break;
            case "left": this.vx = force; this.vy = -force / 2; break;
            case "top": this.vy = -force; break;
            case "bottom": this.vy = force; break;
        }
        this.isKnockedBack = true;
    }
}

/* ---------- Zustand ---------- */

let gameOn = false;
let playerRef = null;
let phase = "cozy";               // cozy | real | won | stayed
let nextCrackAt = 0;
let repairs = 0;
let holdingE = false;
let carried = null;
let realLayer = null;
let toastTimer = 0;
let enemiesSpawned = false;

const cracks = [];
const furniture = [];
const enemies = [];
const spawnPoints = [];
const furniturePlatforms = [];
const extraHelpers = [];

const lightbox = document.getElementById("lightbox");
const hint = document.querySelector(".hsh-hint");
const toast = document.querySelector(".hsh-toast");

let mouseX = 0;
let mouseY = 0;
let lastEnemyCount = -1;

const hud = document.querySelector(".hsh-hud");
const enemyCounter = hud.querySelector(".hsh-enemies b");
const carryInfo = hud.querySelector(".hsh-carry");

addEventListener("mousemove", (e) => { mouseX = e.clientX; mouseY = e.clientY; });


// nur Elemente der echten Seite, nicht der Kopie für die Risse
const level = () => document.querySelector(".project-level:not(.real-layer)");
const all = (selector) => [...level().querySelectorAll(selector)];
/* ---------- Meldungen ---------- */

function showToast(text, actions = [], ms = 0) {
    toast.querySelector("span").textContent = text;
    toast.querySelector(".hsh-actions").replaceChildren(...actions.map(({ label, href, onClick }) => {
        const el = document.createElement(href ? "a" : "button");
        el.textContent = label;
        if (href) el.href = href;
        else { el.type = "button"; el.addEventListener("click", onClick); }
        return el;
    }));
    toast.hidden = false;
    clearTimeout(toastTimer);
    if (ms) toastTimer = setTimeout(() => { toast.hidden = true; }, ms);
}

function flash() {
    const f = document.createElement("div");
    f.className = "swap-flash";
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 900);
}

/* ---------- Risse ---------- */

function rotatePoint(x, y, angle) {
    const rad = angle * Math.PI / 180;

    return [
        x * Math.cos(rad) - y * Math.sin(rad),
        x * Math.sin(rad) + y * Math.cos(rad)
    ];
}

function makeCrack(cx, cy) {
    const w = 100 * (0.8 + Math.random() * 0.4), h = 500 * (0.8 + Math.random() * 0.4), n = 28;
    const rotation = (Math.random() * 70) - 35;
    const left = [], right = [];
    for (let i = 0; i <= n; i++) {
        const t = i / n;
        const bulge = Math.sin(Math.PI * t) * 0.8 + 0.2;
        const y = -h / 2 + h * t;
        left.push([-(w / 2) * bulge + (Math.random() - 0.5) * 22, y]);
        right.push([(w / 2) * bulge + (Math.random() - 0.5) * 22, y]);
    }
    return { cx, cy, w, h, pts: [...left, ...right.reverse()], born: performance.now(), repair: 0, rotation };
}

const crackScale = (c, now) => Math.min(1, (now - c.born) / CRACK_GROW_TIME) * (1 - c.repair);

function spawnCrack() {
    const targets = all(".info-platform, .screenshot-gallery");
    for (let tries = 0; tries < 10; tries++) {
        const r = targets[Math.floor(Math.random() * targets.length)].getBoundingClientRect();
        const cx = r.left + scrollX + r.width * (0.2 + Math.random() * 0.6);
        const cy = r.top + scrollY - 55 * (0.2 + Math.random() * 3.6);
        if (cracks.every((c) => Math.hypot(c.cx - cx, c.cy - cy) > 250)) {
            cracks.push(makeCrack(cx, cy));
            return;
        }
    }
}

function nearCrack(player, now) {
    const px = player.x - 25, py = player.y - 25;
    const pw = player.width + 50, ph = player.height + 50;

    return cracks.find((c) =>
        (now - c.born) / CRACK_GROW_TIME > 0.5 &&
        px < c.cx + c.w / 2 &&
        px + pw > c.cx - c.w / 2 &&
        py < c.cy + c.h / 2 &&
        py + ph > c.cy - c.h / 2
    ) ?? null;
}

function drawCrack(ctx, c, now) {
    const s = crackScale(c, now);
    if (s <= 0.02) return;

    ctx.save();
    ctx.beginPath();

    c.pts.forEach(([x, y], i) => {
        const [rx, ry] = rotatePoint(x * s, y * s, c.rotation);

        const px = c.cx + rx - scrollX;
        const py = c.cy + ry - scrollY;

        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
    });

    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(30, 20, 15, 0.85)";
    ctx.shadowColor = "rgba(143, 200, 255, 0.9)";
    ctx.shadowBlur = 14;
    ctx.stroke();

    if (c.repair > 0) {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#f6d98f";
        ctx.beginPath();

        const [rx, ry] = rotatePoint(0, -c.h / 2 - 22, c.rotation);

        ctx.arc(
            c.cx + rx - scrollX,
            c.cy + ry - scrollY,
            14,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * c.repair
        );

        ctx.stroke();
    }

    ctx.restore();
}

// Die "echte" Seite ist eine Kopie des Layouts, die nur durch die Risse sichtbar ist
function buildRealLayer() {
    realLayer?.remove();

    realLayer = document.querySelector(".project-level").cloneNode(true);
    realLayer.classList.add("real-layer");
    realLayer.setAttribute("aria-hidden", "true");

    realLayer.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    realLayer.querySelectorAll(".project-entry").forEach((el) => el.remove());

    const content = document.createElement("div");
    content.className = "real-layer-content";

    while (realLayer.firstChild) {
        content.appendChild(realLayer.firstChild);
    }

    realLayer.appendChild(content);

    realLayer.style.display = "none";
    document.body.appendChild(realLayer);
}

function updateRealLayer(now) {
    if (!realLayer) return;

    const content = realLayer.querySelector(".real-layer-content");

    const PARALLAX = 0.8;

    const offsetX = (1 - PARALLAX) * (scrollX + window.innerWidth / 2);
    const offsetY = (1 - PARALLAX) * (scrollY + window.innerHeight / 2);

    content.style.transformOrigin = "0 0";
    content.style.transform = `
        translate(${offsetX}px, ${offsetY}px)
        scale(${PARALLAX})
    `;

    if (!cracks.length) {
        realLayer.style.display = "none";
        return;
    }

    const d = cracks.map((c) => {
        const s = crackScale(c, now);

        const points = c.pts.map(([x, y]) => {
            const [rx, ry] = rotatePoint(x * s, y * s, c.rotation);

            return `${(c.cx + rx).toFixed(1)} ${(c.cy + ry).toFixed(1)}`;
        });

        return "M" + points.join("L") + "Z";
    }).join("");

    realLayer.style.display = "block";
    realLayer.style.clipPath = `path("${d}")`;
}

/* ---------- Ablauf ---------- */

function buildFurniture() {
    furniturePlatforms.length = 0;
    all(".hero-platform, .info-platform, .helper-platform, .screenshot-gallery")
        .forEach((el) => furniturePlatforms.push(new Platform(el)));

    const r = all(".info-platform")[0].getBoundingClientRect()
    furniture.length = 0;
    [...FURNITURE_IMAGES].sort(() => Math.random() - 0.5).slice(0, 3).forEach((src, i) => {
        furniture.push(new Furniture(r.left + scrollX + r.width * (0.2 + i * 0.3), r.top + scrollY - 140, src, furniturePlatforms));
    });
}

function startRound() {
    lastEnemyCount = -1;
    phase = "cozy";
    repairs = 0;
    carried = null;
    enemiesSpawned = false;
    cracks.length = 0;
    enemies.length = 0;
    spawnPoints.length = 0;
    nextCrackAt = performance.now() + FIRST_CRACK_AFTER;
    document.body.classList.remove("real", "stayed");
    toast.hidden = true;
    buildFurniture();
    buildRealLayer();
}

function stopRound() {
    hud.hidden = true;
    lastEnemyCount = -1;
    gameOn = false;
    playerRef = null;
    cracks.length = 0;
    furniture.length = 0;
    enemies.length = 0;
    spawnPoints.length = 0;
    carried = null;
    realLayer?.remove();
    realLayer = null;
    extraHelpers.forEach((el) => el.remove());
    extraHelpers.length = 0;
    document.body.classList.remove("real", "stayed");
    hint.hidden = true;
    toast.hidden = true;
}

function buildSpawnPoints() {
    spawnPoints.length = 0;

    const level = document.querySelector(".project-level");

    [...level.querySelectorAll(".info-platform")].slice(1)
        .concat([...level.querySelectorAll(".screenshot-gallery")])
        .forEach((el) => spawnPoints.push(new Platform(el)));

    // Hilfsplattformen vorerst weiterhin weglassen
}

function spawnEnemies(player) {
    while (enemies.length < ENEMY_COUNT) {
        const free = spawnPoints.filter((p) => !enemies.some((e) => e.getStandingPlatform(e) === p));
        if (!free.length) break;
        const b = free[Math.floor(Math.random() * free.length)].getBounds();
        enemies.push(new FurnitureEnemy(b.x + Math.random() * (b.width - 60), b.y - 80, player, spawnPoints, 3));
    }
    enemiesSpawned = true;
}

function enterReal() {
    phase = "real";
    cracks.length = 0;
    realLayer.style.display = "none";
    document.body.classList.add("real");
    flash();
    buildSpawnPoints();
    spawnEnemies(playerRef);
    showToast("You are escaping! Destroy all enemies by throwing furniture at them.", [], 6000);
}

function endStay() {
    phase = "stayed";
    cracks.length = 0;
    document.body.classList.add("stayed");
    showToast("You stayed. Everything is fine.", [{ label: "Look again", onClick: startRound }]);
}

function win() {
    phase = "won";
    showToast("You broke free.", [{ label: "Back to portfolio", href: "../index.html" }, { label: "Play again", onClick: startRound }]);
}

/* ---------- Eingaben ---------- */

function handleE() {                         // Taste E (von gameMode.js); true = verbraucht
    if (!gameOn || !playerRef) return false;
    holdingE = true;
    if (phase === "cozy" && nearCrack(playerRef, performance.now())) return true;   // Reparatur: E halten
    if (carried) return false;

    for (const item of furniture) {
        if (item.isPickedUp) continue;
        const dx = playerRef.x + playerRef.width / 2 - (item.x + item.width / 2);
        const dy = playerRef.y + playerRef.height / 2 - (item.y + item.height / 2);
        if (Math.hypot(dx, dy) < PICKUP_DISTANCE) {
            item.pickUp();
            carried = item;
            return true;
        }
    }
    return false;
}

addEventListener("keyup", (e) => { if (e.key.toLowerCase() === "e") holdingE = false; });

addEventListener("keydown", (e) => {         // W: durch den Riss gehen
    if (!gameOn || phase !== "cozy" || e.repeat || lightbox.classList.contains("active")) return;
    if (!["w", "arrowup"].includes(e.key.toLowerCase())) return;
    const c = nearCrack(playerRef, performance.now());
    if (c && crackScale(c, performance.now()) > 0.9) enterReal();
});

addEventListener("mousedown", (e) => {       // Linksklick: Möbel werfen (im Zuhause nur ablegen)
    if (!gameOn || e.button !== 0 || !carried) return;
    if (e.target.closest("button, a, .lightbox, .topbar, .hsh-toast")) return;

    if (phase === "real") {
        carried.throw(Math.atan2(
            e.clientY + scrollY - carried.y - carried.height / 2,
            e.clientX + scrollX - carried.x - carried.width / 2));
    } else {
        carried.isPickedUp = false;
    }
    carried = null;
});






function drawPickupBadges(ctx, player) {            // E über Möbeln in Reichweite
    if (carried) return;
    for (const item of furniture) {
        if (item.isPickedUp) continue;
        const dx = player.x + player.width / 2 - (item.x + item.width / 2);
        const dy = player.y + player.height / 2 - (item.y + item.height / 2);
        if (Math.hypot(dx, dy) >= PICKUP_DISTANCE) continue;
        const x = item.x + item.width / 2 - scrollX;
        const y = item.y - 14 - scrollY;
        ctx.save();
        ctx.fillStyle = "#2b1b14";
        ctx.strokeStyle = "#f6d98f";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 11, y - 11, 22, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f6d98f";
        ctx.font = "bold 13px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("E", x, y + 1);
        ctx.restore();
    }
}

function drawAim(ctx) {                             // Wurfbahn und Fadenkreuz in der echten Welt
    if (phase !== "real" || !carried) return;
    const cx = carried.x + carried.width / 2;
    const cy = carried.y + carried.height / 2;
    const angle = Math.atan2(mouseY + scrollY - cy, mouseX + scrollX - cx);
    let x = cx, y = cy;
    const vx = Math.cos(angle) * 16;
    let vy = Math.sin(angle) * 16;

    ctx.save();
    ctx.fillStyle = "#f6d98f";
    for (let i = 0; i < 40; i++) {
        x += vx;
        vy += carried.gravity;
        y += vy;
        if (i % 3) continue;
        ctx.globalAlpha = 0.7 * (1 - i / 40);
        ctx.beginPath();
        ctx.arc(x - scrollX, y - scrollY, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#f6d98f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mouseX, mouseY, 10, 0, Math.PI * 2);
    ctx.moveTo(mouseX - 16, mouseY);
    ctx.lineTo(mouseX + 16, mouseY);
    ctx.moveTo(mouseX, mouseY - 16);
    ctx.lineTo(mouseX, mouseY + 16);
    ctx.stroke();
    ctx.restore();
}

function updateHud() {
    const show = phase === "real" || phase === "won";
    hud.hidden = !show;
    if (!show) return;
    if (enemies.length !== lastEnemyCount) {
        lastEnemyCount = enemies.length;
        enemyCounter.textContent = enemies.length;
    }
    carryInfo.textContent = carried ? "In hand · Left click: throw" : "Hands free · E: pick up furniture";
}







/* ---------- Jeden Frame ---------- */

function onFrame(dt, ctx) {
    const player = playerRef;
    if (!player) return;
    const now = performance.now();

    if (phase === "cozy") {
        if (now >= nextCrackAt && cracks.length < MAX_CRACKS) {
            spawnCrack();
            nextCrackAt = now + NEXT_CRACK_EVERY;
            showToast("Did something just crack?", [], 4000);
        }

        const near = nearCrack(player, now);
        for (const c of cracks) {
            if (c === near && holdingE) c.repair += dt / REPAIR_TIME;
            else c.repair = Math.max(0, c.repair - dt / 4000);
        }
        for (let i = cracks.length - 1; i >= 0; i--) {
            if (cracks[i].repair >= 1) {
                cracks.splice(i, 1);
                repairs++;
                showToast(`The crack closes. (${repairs}/${REPAIRS_TO_STAY})`, [], 2500);
            }
        }
        if (repairs >= REPAIRS_TO_STAY) endStay();

        hint.hidden = !near || crackScale(near, now) <= 0.9;

        if (!hint.hidden) {
            hint.textContent = "Hold E: repair the crack  ·  W: step through";

            hint.style.left = `${near.cx}px`;
            hint.style.top = `${near.cy - near.h / 2 - 20}px`;
        }
        cracks.forEach((c) => drawCrack(ctx, c, now));
    } else {
        hint.hidden = true;
    }
    updateRealLayer(now);

    furniture.forEach((f) => f.update());
    furniture.forEach((f) => f.draw(ctx));

    for (const item of furniture) {
        if (!item.isThrown) continue;
        for (const enemy of enemies) {
            const hit = item.checkCollision(enemy);
            if (hit) {
                enemy.takeDamage(1, hit.direction);
                item.isThrown = false;
                item.vx = 0;
                item.vy = 0;
                break;
            }
        }
    }

    for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);

    if (carried) {
        carried.x = player.x + player.width / 2 - carried.width / 2;
        carried.y = player.y - carried.height - 10;
        carried.draw(ctx);
    }

    for (const enemy of enemies) {
        enemy.update(dt);
        enemy.draw(ctx);
        if (enemy.animation && enemy.isMoving) enemy.animation.update(dt);
    }

    drawPickupBadges(ctx, player);
    drawAim(ctx);
    updateHud();

    if (phase === "real" && enemiesSpawned && enemies.length === 0) win();
}

/* ---------- Helferplattformen (wie auf den anderen Projektseiten, nur im Spielmodus) ---------- */

function layoutHelpers() {
    extraHelpers.forEach((el) => el.remove());
    extraHelpers.length = 0;

    const infoArea = level().querySelector(".info-area");
    const infos = all(".info-platform");
    const helpers = all(".helper-platform");
    const GAP = 39;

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

        for (const step of steps.slice(1)) {
            const extra = document.createElement("div");
            extra.classList.add("helper-platform");
            extra.style.left = `${left}px`;
            extra.style.top = `${top + infoRect.height * step}px`;
            infoArea.appendChild(extra);
            extraHelpers.push(extra);
        }
    });
}

/* ---------- Spielmodus ---------- */

const game = initGameMode({
    platforms: ".info-platform:not(.real-layer *), .helper-platform:not(.real-layer *), .screenshot-gallery:not(.real-layer *), .screenshot-category:not(.real-layer *)",
    spawnOn: ".project-entry",
    spawnAt: 0,
    spawnFromBottom: true,
    isBlocked: () => lightbox.classList.contains("active"),
    onBeforeActivate() { gameOn = true; layoutHelpers(); },
    onActivate(player) { playerRef = player; startRound(); },
    onDeactivate: stopRound,
    onInteract: handleE,
    onFrame,
});

addEventListener("resize", () => {
    if (!gameOn) return;
    layoutHelpers();
    game.refreshPlatforms();
    buildRealLayer();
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
const screenshots = all(".screenshot-grid img");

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