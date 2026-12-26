import { initGameMode } from "../CommonClasses/gameMode.js";

/* =========================================================
   SilentComplex: Projektseite ohne eigenes Mini-Spiel.
   Der Spielmodus dient nur zum Navigieren: Spielfigur auf den Info-Boxen, Helferplattformen,
   Tür zurück zur Stadt. Alles Weitere (Figur, Kamera, Türen, Tasten) steckt in CommonClasses/gameMode.js.
   ========================================================= */

const lightbox = document.getElementById("lightbox");

// const harbor = document.querySelector(".project-entry");
const harborElement = document.querySelector(
    ".info-platform:nth-child(1) > .project-entry"
);
const rect = harborElement.getBoundingClientRect();
const coastPoint1 = { x: 81, y: 37 };
const coastPoint2 = { x: 84, y: 50 };

const boat = {
    x: 300,
    y: 300,
    angle: 0,
    targetX: 300,
    targetY: 300,
    speed: 160,
    moving: false
};

const boatKeys = {
    w: false,
    a: false,
    s: false,
    d: false
};
/* ---------- Spielmodus ---------- */

const game = initGameMode({
    platforms: ".info-platform, .screenshot-gallery, .screenshot-category",
    spawnOn: ".project-entry",
    spawnAt: 0,
    spawnFromBottom: true,
    isBlocked: () => lightbox.classList.contains("active"),

    onKeyDown: (e) => {
        const key = e.key.toLowerCase();

        if (!Object.hasOwn(boatKeys, key)) return false;

        boatKeys[key] = true;
        boat.moving = false;
        e.preventDefault();
        return true;
    },

    onKeyUp: (e) => {
        const key = e.key.toLowerCase();

        if (!Object.hasOwn(boatKeys, key)) return false;

        boatKeys[key] = false;
        return true;
    },

    onFrame: (dt, ctx) => {
        updateBoat(dt);

        const rect = harborElement.getBoundingClientRect();

        // Position der Tür in Weltkoordinaten
        const harborX = rect.left + scrollX + rect.width / 2;
        const harborY = rect.top + scrollY + rect.height / 2;
        const dx = coastPoint2.x - coastPoint1.x;
        const dy = coastPoint2.y - coastPoint1.y;

        const harborAngle = Math.atan2(dy, dx);
        drawHarbor(
            ctx,
            harborX - scrollX,
            harborY - scrollY,
            harborAngle
        );

        drawBoat(ctx, boat.x - scrollX, boat.y - scrollY, boat.angle);
    },

    isBoatMoving: () => boat.moving ||
        boatKeys.w || boatKeys.a || boatKeys.s || boatKeys.d,

    getCameraTarget: () => ({
        x: boat.x,
        y: boat.y,
        height: 0
    }),

    usePlayer: false,

    onActivate: () => {
        spawnBoat();
    },

    getDoorCollision: () => ({
        x: boat.x,
        y: boat.y,
        radius: 75
    }),
});




addEventListener("resize", () => {
    if (!game.isActive()) return;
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


function drawBoat(ctx, x, y, angle) {
    ctx.save();

    ctx.translate(x, y);
    ctx.rotate(angle);

    // Schiffsrumpf – symmetrisch
    ctx.fillStyle = "#49301e";
    ctx.beginPath();
    ctx.moveTo(0, -38);
    ctx.lineTo(13, -22);
    ctx.lineTo(15, 20);
    ctx.lineTo(8, 32);
    ctx.lineTo(-8, 32);
    ctx.lineTo(-15, 20);
    ctx.lineTo(-13, -22);
    ctx.closePath();
    ctx.fill();

    // Deck
    ctx.fillStyle = "#bd8950";
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(9, -18);
    ctx.lineTo(11, 18);
    ctx.lineTo(6, 25);
    ctx.lineTo(-6, 25);
    ctx.lineTo(-11, 18);
    ctx.lineTo(-9, -18);
    ctx.closePath();
    ctx.fill();

    // Mast – horizontal und mittig
    ctx.fillStyle = "#49301e";
    ctx.fillRect(-25, 4, 50, 4);

    // Segel
    ctx.fillStyle = "#eee2bd";
    ctx.beginPath();
    ctx.moveTo(-23, 4);
    ctx.lineTo(23, 4);
    ctx.lineTo(18, -7);
    ctx.lineTo(-18, -7);
    ctx.closePath();
    ctx.fill();

    // Mastfuß
    ctx.fillStyle = "#332216";
    ctx.beginPath();
    ctx.arc(0, 6, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}





let lastTime = 0;


let mouseDown = false;
const canvas = document.getElementById("gameCanvas");

window.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;

    // Interaktionen mit HTML-Elementen nicht überschreiben
    if (event.target.closest("button, a, input, textarea, select")) return;

    mouseDown = true;
    boat.moving = true;
    updateBoatTarget(event);
});

window.addEventListener("mousemove", (event) => {
    if (!boat.moving || !mouseDown) return;

    updateBoatTarget(event);
});

window.addEventListener("mouseup", (event) => {
    if (event.button !== 0) return;

    mouseDown = false;
});


function updateBoatTarget(event) {
    const rect = canvas.getBoundingClientRect();

    boat.targetX = event.clientX - rect.left + scrollX;
    boat.targetY = event.clientY - rect.top + scrollY;
}

function updateBoat(dt) {
    let dx = 0;
    let dy = 0;

    if (boatKeys.w) dy -= 1;
    if (boatKeys.s) dy += 1;
    if (boatKeys.a) dx -= 1;
    if (boatKeys.d) dx += 1;

    // WASD-Steuerung
    if (dx !== 0 || dy !== 0) {
        const length = Math.sqrt(dx * dx + dy * dy);

        dx /= length;
        dy /= length;

        boat.angle = Math.atan2(dx, -dy);

        const movement = boat.speed * (dt / 1000);

        boat.x += dx * movement;
        boat.y += dy * movement;

        return;
    }


    if (!boat.moving) return;

    dx = boat.targetX - boat.x;
    dy = boat.targetY - boat.y;

    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < 3) {
        boat.x = boat.targetX;
        boat.y = boat.targetY;
        boat.moving = false;
        return;
    }

    boat.angle = Math.atan2(dx, -dy);

    const movement = boat.speed * (dt / 1000);

    const step = Math.min(movement, distance);

    boat.x += (dx / distance) * step;
    boat.y += (dy / distance) * step;
}



function spawnBoat() {
    const rect = harborElement.getBoundingClientRect();

    boat.x = rect.left + scrollX + rect.width / 2;
    boat.y = rect.top + scrollY + rect.height / 2;

    boat.targetX = boat.x;
    boat.targetY = boat.y;
    boat.angle = 0;
    boat.moving = false;
}

function drawHarbor(ctx, x, y, angle) {
    ctx.save();

    ctx.translate(x, y);
    ctx.rotate(angle);

    // Steg
    ctx.fillStyle = "#79512f";
    ctx.beginPath();
    ctx.moveTo(-12.5, -50);
    ctx.lineTo(12.5, -50);
    ctx.lineTo(12.5, 50);
    ctx.lineTo(-12.5, 50);
    ctx.closePath();
    ctx.fill();

    // Sichtbarer Halbkreis Richtung Wasser
    ctx.beginPath();
    ctx.arc(0, 0, 75, Math.PI, Math.PI * 2);

    ctx.strokeStyle = "#aec1ff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
}