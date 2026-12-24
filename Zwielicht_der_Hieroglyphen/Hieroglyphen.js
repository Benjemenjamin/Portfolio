import { initGameMode } from "../CommonClasses/gameMode.js";

/* =========================================================
   Mini-Zwielicht: Merkspiel nach den Regeln des Brettspiels.
   Ein Feld zeigt seine drei Buchstaben nur, solange eine Figur darauf steht
   (Spieler oder gesetzter Stein). Gewonnen ist, wenn die besetzten Felder
   eines der drei gezogenen Wörter ergeben.
   ========================================================= */

const WORDS = ["SARG", "OSIRIS", "AMUN", "KORN", "ANKH", "GIZA", "FELS", "EISEN", "SAND", "ACKER", "HORUS", "SETH"];
const MAX_PIECES = 4;   // jedes Wort lässt sich mit genau vier Feldern bilden
const REACH_X = 25;     // Aktivierungsbereich um ein Feld (Pixel seitlich), damit es sich dreht, bevor der Spieler davorsteht
const REACH_Y = 25;     // und nach oben/unten

const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};

function initZwielicht({ getPlayer, isActive }) {
    const fields = [...document.querySelectorAll(".field")].map((el) => {
        const letters = [...el.dataset.letters];   // Spread, damit "ß" ein einzelnes Zeichen bleibt
        el.innerHTML =
            `<div class="field-inner">` +
            `<div class="field-face field-front">${el.dataset.glyph ?? ""}</div>` +
            `<div class="field-face field-back">${letters.map((l) => `<span>${l}</span>`).join("")}</div>` +
            `</div>`;
        return { el, letters, piece: false, standing: false };
    });

    const hud = document.querySelector(".zw-hud");
    const wordList = hud.querySelector(".zw-words");
    const pieceBar = hud.querySelector(".zw-pieces");
    const toast = document.querySelector(".zw-toast");

    let targets = [];
    let won = false;
    let hudKey = "";

    function newRound() {
        targets = shuffle(WORDS).slice(0, 3);
        won = false;
        fields.forEach((f) => { f.piece = false; });
        document.body.classList.remove("zw-won");
        toast.hidden = true;
        hudKey = "";
    }

    toast.querySelector("button").addEventListener("click", newRound);

    function renderHud() {
        const open = new Set(fields.filter((f) => f.standing || f.piece).flatMap((f) => f.letters));
        const placed = fields.filter((f) => f.piece).length;
        const key = [...open].sort().join("") + "|" + placed + "|" + targets.join();
        if (key === hudKey) return;
        hudKey = key;

        wordList.innerHTML = targets
            .map((w) => `<li>${[...w].map((c) => `<span class="ch${open.has(c) ? " lit" : ""}">${c}</span>`).join("")}</li>`)
            .join("");
        pieceBar.innerHTML = Array.from({ length: MAX_PIECES }, (_, i) => `<i class="${i < placed ? "used" : ""}"></i>`).join("");
    }

    function checkWin() {
        if (won) return;
        const have = new Set(fields.filter((f) => f.piece).flatMap((f) => f.letters));
        // Buchstaben dürfen in einem Wort mehrfach vorkommen (OSIRIS, EISEN)
        const hit = targets.find((w) => [...w].every((c) => have.has(c)));
        if (!hit) return;

        won = true;
        document.body.classList.add("zw-won");
        toast.querySelector("strong").textContent = hit;
        toast.hidden = false;
    }

    // Jeden Frame im Spielmodus
    function update() {
        const player = isActive() ? getPlayer() : null;

        if (!player) {   // Spielmodus aus: alles zurücksetzen
            if (fields.some((f) => f.piece || f.standing)) {
                fields.forEach((f) => {
                    f.piece = false;
                    f.standing = false;
                    f.el.classList.remove("open", "has-piece", "near");
                });
            }
            return;
        }

        // Aktives Feld: Der Spieler liegt im Aktivierungsbereich (etwas größer als das Feld),
        // bei mehreren zählt das Feld mit dem geringsten Abstand zur Spielermitte
        const px = player.x - window.scrollX;
        const py = player.y - window.scrollY;
        const centerX = px + player.width / 2;
        let standing = null;
        let best = Infinity;
        for (const f of fields) {
            const r = f.el.getBoundingClientRect();
            const inReach =
                px + player.width > r.left - REACH_X && px < r.right + REACH_X &&
                py + player.height > r.top - REACH_Y && py < r.bottom + REACH_Y;
            const dist = Math.abs(centerX - (r.left + r.right) / 2);
            if (inReach && dist < best) {
                best = dist;
                standing = f;
            }
        }

        for (const f of fields) {
            f.standing = f === standing;
            f.el.classList.toggle("open", f.standing || f.piece);
            f.el.classList.toggle("has-piece", f.piece);
            f.el.classList.toggle("near", f.standing);
        }

        renderHud();
        checkWin();
    }

    // Taste E: Stein setzen oder aufnehmen. true = E wurde verbraucht, die Tür öffnet sich dann nicht.
    function interact() {
        if (!isActive()) return false;
        const f = fields.find((x) => x.standing);
        if (!f) return false;

        if (f.piece) {
            f.piece = false;
        } else if (fields.filter((x) => x.piece).length < MAX_PIECES) {
            f.piece = true;
        } else {
            pieceBar.classList.add("shake");
            setTimeout(() => pieceBar.classList.remove("shake"), 400);
        }
        return true;
    }

    newRound();
    return { update, interact };
}

/* =========================================================
   Spielmodus (Schalter, Spielfigur, Kamera, Türen) aus CommonClasses/gameMode.js
   ========================================================= */

/* ---------- Helferplattformen (wie auf der Electryca-Seite, nur im Spielmodus) ---------- */

const extraHelpers = [];
let gameOn = false;

function clearExtraHelpers() {
    extraHelpers.forEach((el) => el.remove());
    extraHelpers.length = 0;
}

function layoutHelpers() {
    clearExtraHelpers();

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

const game = initGameMode({
    platforms: ".hero-platform, .info-platform, .helper-platform, .screenshot-gallery, .bonus, .screenshot-category",
    spawnOn: ".info-platform",
    isBlocked: () => document.getElementById("lightbox").classList.contains("active"),
    onBeforeActivate() {            // Spielelemente sind sichtbar, Helferplattformen lassen sich messen
        gameOn = true;
        layoutHelpers();
    },
    onDeactivate() {
        gameOn = false;
        clearExtraHelpers();
    },
    onInteract: () => zw.interact(),
    onFrame: () => zw.update(),
});

addEventListener("resize", () => {
    if (!gameOn) return;
    layoutHelpers();
    game.refreshPlatforms();
});

const zw = initZwielicht({ getPlayer: game.getPlayer, isActive: game.isActive });

/* =========================================================
   Galerie und Lightbox
   ========================================================= */

document.querySelectorAll(".screenshot-category").forEach((category) => {
    category.querySelector(".screenshot-summary").addEventListener("click", (event) => {
        event.preventDefault();
        category.classList.toggle("open");
    });
});

const lightbox = document.getElementById("lightbox");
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

function previousImage() {
    showImage((currentImageIndex - 1 + screenshots.length) % screenshots.length);
}

function nextImage() {
    showImage((currentImageIndex + 1) % screenshots.length);
}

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