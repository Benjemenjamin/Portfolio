import { initGameMode } from "../CommonClasses/gameMode.js";

/* =========================================================
   SilentComplex: Projektseite ohne eigenes Mini-Spiel.
   Der Spielmodus dient nur zum Navigieren: Spielfigur auf den Info-Boxen, Helferplattformen,
   Tür zurück zur Stadt. Alles Weitere (Figur, Kamera, Türen, Tasten) steckt in CommonClasses/gameMode.js.
   ========================================================= */

const lightbox = document.getElementById("lightbox");
const extraHelpers = [];

/* ---------- Helferplattformen (nur im Spielmodus) ---------- */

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

/* ---------- Spielmodus ---------- */

const game = initGameMode({
    platforms: ".info-platform, .helper-platform, .screenshot-gallery, .screenshot-category",
    spawnOn: ".project-entry",             // Start an der Tür oberhalb der ersten Info-Box
    spawnAt: 0,
    spawnFromBottom: true,
    isBlocked: () => lightbox.classList.contains("active"),
    onBeforeActivate: layoutHelpers,       // Spielelemente sind sichtbar, Helferplattformen lassen sich messen
    onDeactivate: clearExtraHelpers,
});

addEventListener("resize", () => {
    if (!game.isActive()) return;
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