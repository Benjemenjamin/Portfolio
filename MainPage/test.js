import { Player } from "../CommonClasses/player.js";
import { Platform } from "../CommonClasses/platform.js";
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");





// PARALLAX-STADT
const sky = document.querySelector(".sky");
const parallaxLayers = document.querySelectorAll(".parallax-layer");
const layerRatios = [...parallaxLayers].map(
    (layer) => parseFloat(getComputedStyle(layer).getPropertyValue("--ratio"))
);

function updateParallax() {
    const scrollX = window.scrollX;

    parallaxLayers.forEach((layer, i) => {
        layer.style.setProperty("--px", `${-scrollX / layerRatios[i]}px`);
    });

    // Farbwechsel zwischen University und Personal
    const university = document.querySelector("#university-projects");
    const personal = document.querySelector("#personal-projects");

    if (university && personal) {
        const universityCenter =
            university.getBoundingClientRect().left +
            scrollX +
            university.offsetWidth / 2;

        const personalCenter =
            personal.getBoundingClientRect().left +
            scrollX +
            personal.offsetWidth / 2;

        const viewportCenter = scrollX + window.innerWidth / 2;

        const progress = Math.max(0, Math.min(
            1,
            (viewportCenter - universityCenter) /
            (personalCenter - universityCenter)
        ));

        sky.style.setProperty("--p", progress);
    }
}

// Aktualisieren, wenn sich die Scrollposition verändert
window.addEventListener("scroll", updateParallax, { passive: true });
window.addEventListener("resize", updateParallax);

// Initialisierung
updateParallax();








// Einstellungen
const MIN_DRAG_DISTANCE = 15;
const PROJECTILE_RADIUS = 7;
const SPEED_PER_PIXEL = 0.18;
const MAX_PROJECTILE_SPEED = 18;
let lastTime = 0;
const maxEnemies = 20;
let currentEnemies = 0;

let points = 0;

// Mausbewegung
let dragging = false;
let startX = 0;
let startY = 0;
let currentDoor = null;


let pressedA = false
let pressedB = false
const keys = {};


document.addEventListener("keyup", (event) => {
    keys[event.key.toLowerCase()] = false;

    if (event.code === "Space") {
        keys["spacePressed"] = false;
    }
    if (event.code === "KeyS") {
        keys["sPressed"] = false;
    }
});


const platforms = [];
let player = null;
let gameActive = false;

const tutorialPlatform = document.querySelector(".TutorialPlatform");
const gameToggle = document.getElementById("gameToggle");
const navigation = performance.getEntriesByType("navigation")[0];
const isReload = navigation.type === "reload";
if (isReload) {
    sessionStorage.removeItem("playerX");
    sessionStorage.removeItem("playerY");
}

function syncGameUi() {
    document.body.classList.toggle("game-on", gameActive);
    if (gameToggle) {
        gameToggle.textContent = gameActive ? "Game mode: on" : "Game mode: off";
        gameToggle.setAttribute("aria-pressed", String(gameActive));
    }
}

function activateGame(resume = false) {
    if (gameActive) return;
    gameActive = true;
    sessionStorage.setItem("gameMode", "on");
    syncGameUi();                       // zeigt das Tutorial, erst danach lässt sich der Spawn berechnen

    const b = tutorialPlatform.getBoundingClientRect();
    let x = b.left + window.scrollX + b.width / 2 - 15;
    let y = b.top + window.scrollY - 40;

    if (resume) {                       // Rückkehr von einer Projektseite
        const sx = sessionStorage.getItem("playerX");
        const sy = sessionStorage.getItem("playerY");
        if (sx !== null && sy !== null) { x = Number(sx); y = Number(sy); }
    }

    platforms.length = 0;
    document.querySelectorAll(".project-card, .ladder-block, .TutorialPlatform, .elevator, .ground")
        .forEach((el) => platforms.push(new Platform(el)));
    player = new Player(x, y, keys, platforms);

    const left = Math.max(0, Math.min(x - window.innerWidth / 2, maxScrollX()));
    if (resume) {
        window.scrollTo({ left, behavior: "instant" });
        currentScrollX = targetScrollX = left;
    } else {
        easeTo(left, 0.08);             // weich zur Spielfigur
    }
}

function deactivateGame() {
    if (!gameActive) return;
    gameActive = false;
    player = null;
    platforms.length = 0;
    sessionStorage.removeItem("gameMode");
    sessionStorage.removeItem("playerX");
    sessionStorage.removeItem("playerY");
    for (const k in keys) keys[k] = false;
    document.querySelectorAll(".player-hover, .project-card.near, .tutorial-door.near")
        .forEach((el) => el.classList.remove("player-hover", "near"));
    document.querySelectorAll(".project-entry img").forEach((img) => { img.src = "Images/TürZu.png"; });
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    syncGameUi();
}

document.getElementById("startGame")?.addEventListener("click", () => activateGame());
gameToggle?.addEventListener("click", () => (gameActive ? deactivateGame() : activateGame()));



document.addEventListener("keydown", (event) => {
    if (!gameActive) return;
    keys[event.key.toLowerCase()] = true;
    if (!event.repeat && ["a", "d", "s", " ", "arrowleft", "arrowright"].includes(event.key.toLowerCase())) {
        manualScrollUntil = 0;
        cameraDriven = true;   // Kamera darf sofort wieder übernehmen
        cancelGlide();         // eine laufende Fahrt über die Leiste wird beendet
    }
    switch (event.code) {
        case "Space":
            event.preventDefault();

            if (!keys["spacePressed"]) {
                player.jump();
                completeTutorialTask("jumpCheck");
                keys["spacePressed"] = true;

            }
            break;

        case "KeyS":
            console.log("s");
            if (!keys["sPressed"]) {
                keys["sPressed"] = true;
                completeTutorialTask("downCheck");

            }
            break;

        case "KeyA":
            console.log("a");
            pressedA = true

            if (pressedA && pressedB) {
                completeTutorialTask("moveCheck");
            }
            break;

        case "KeyD":
            console.log("d");
            pressedB = true

            if (pressedA && pressedB) {
                completeTutorialTask("moveCheck");
            }
            break;

        case "KeyE":
            if (!byDoor) return;
            openDoor(currentDoor);
            break;
    }
});


let manualScrolling = false;



window.addEventListener("touchmove", () => {
    manualScrolling = true;
    manualScrollUntil = performance.now() + 700;
    cancelGlide();
});

window.addEventListener("keydown", (event) => {
    const scrollKeys = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "];

    if (scrollKeys.includes(event.key)) {
        manualScrolling = true;
        cancelGlide();
    }
});
let manualScrollUntil = 0;    // bis dahin hält die Kamera still (Spieler schaut sich um)
let cameraDriven = false;     // true, wenn die laufende Ease-Animation von der Kamera stammt
let targetScrollX = window.scrollX;
let currentScrollX = window.scrollX;
let scrollMode = null;      // "ease" (Mausrad, Kamera) | "timed" (Navigationsleiste) | null
let scrollEase = 0.08;
let glide = null;

function easeTo(x, ease, byCamera = false) {
    scrollMode = "ease";
    scrollEase = ease;
    cameraDriven = byCamera;
    targetScrollX = Math.max(0, Math.min(x, maxScrollX()));
}

function maxScrollX() {
    return document.documentElement.scrollWidth - window.innerWidth;
}

function cancelGlide() {
    if (scrollMode === "timed") scrollMode = null;
    glide = null;
    window.navScrolling = false;
}

// Fahrt mit fester Dauer, wird von der Navigationsleiste aufgerufen
window.glideTo = function (x, duration) {
    glide = {
        from: window.scrollX,
        to: Math.max(0, Math.min(x, maxScrollX())),
        start: performance.now(),
        duration
    };
    scrollMode = "timed";
    window.navScrolling = true;
};

// Läuft in animate() VOR dem Zeichnen: Canvas und HTML sehen im selben Frame dieselbe Position
function stepScroll(now) {
    if (scrollMode === "ease") {
        const diff = targetScrollX - currentScrollX;
        if (Math.abs(diff) < 0.5) {
            currentScrollX = targetScrollX;
            scrollMode = null;
        } else {
            currentScrollX += diff * scrollEase;
        }
    } else if (scrollMode === "timed" && glide) {
        const t = Math.min(1, (now - glide.start) / glide.duration);
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        currentScrollX = glide.from + (glide.to - glide.from) * eased;
        if (t >= 1) cancelGlide();
    } else {
        currentScrollX = window.scrollX;   // Position übernehmen, falls extern verändert
        return;
    }

    window.scrollTo({ left: currentScrollX, behavior: "instant" });
    updateParallax();
}

window.addEventListener("wheel", e => {
    manualScrolling = true;
    manualScrollUntil = performance.now() + 700;   // Kamera hält still, solange du scrollst

    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();                        // Seite würde vertikal nicht scrollen, wir übernehmen
        cancelGlide();
        const base = scrollMode === "ease" ? targetScrollX : window.scrollX;
        easeTo(base + e.deltaY, 0.08);
    }
}, { passive: false });                            // nötig, damit preventDefault wirkt


function checkPlayerVisibility() {
    if (window.navScrolling) return;                          // Fahrt über die Leiste läuft
    if (performance.now() < manualScrollUntil) return;        // du scrollst gerade selbst
    if (scrollMode === "ease" && !cameraDriven) return;       // Mausrad-Animation läuft noch aus

    const playerMoving =
        keys["a"] || keys["d"] || keys["arrowleft"] || keys["arrowright"] ||
        keys[" "] || keys["space"] || keys["s"];
    if (!playerMoving) return;

    const margin = window.innerWidth * 0.3;
    const screenX = player.x - window.scrollX;
    const right = screenX + player.width;

    let delta = 0;
    if (screenX < margin) delta = screenX - margin;
    else if (right > window.innerWidth - margin) delta = right - (window.innerWidth - margin);

    if (delta !== 0) easeTo(window.scrollX + delta, 0.12, true);   // true = von der Kamera
}


let byDoor = false;
function checkDoorCollision() {
    const doors = document.querySelectorAll(".project-entry");

    let foundDoor = null;

    for (const door of doors) {



        const bounds = door.getBoundingClientRect();

        const doorX = bounds.left + window.scrollX;
        const doorY = bounds.top + window.scrollY;

        const image = door.querySelector("img");

        if (
            player.x + player.width > doorX &&
            player.x < doorX + bounds.width &&
            player.y + player.height > doorY &&
            player.y < doorY + bounds.height
        ) {
            foundDoor = door;
        }
    }

    // Erst nach der Schleife den Zustand aktualisieren
    currentDoor = foundDoor;
    byDoor = currentDoor !== null;

    for (const door of doors) {
        const image = door.querySelector("img");

        const isOpen = door === currentDoor || door.matches(":hover");
        const newSrc = isOpen ? "Images/TürOffen.png" : "Images/TürZu.png";

        // Nur ändern, wenn sich das Bild tatsächlich ändern muss
        if (image.getAttribute("src") !== newSrc) {
            image.src = newSrc;
            console.log("Changed src");
        }
    }
    for (const door of doors) {
        door.closest(".project-card")?.classList.toggle("near", door === currentDoor);
        if (door.dataset.tutorial === "true") door.classList.toggle("near", door === currentDoor);
    }
}

let openedDoor = false;

window.addEventListener("pageshow", () => {
    openedDoor = false;
});
function openDoor(door) {
    if (!door) return;

    if (door.dataset.tutorial === "true") {
        completeTutorialTask("doorCheck");
        door.classList.add("used");
        return;
    }

    if (!openedDoor) {
        openedDoor = true;
        if (player) {
            sessionStorage.setItem("playerX", player.x);
            sessionStorage.setItem("playerY", player.y);
        }
        window.location.href = door.dataset.link;
    }
}

// Klick auf Tür oder (im Normalmodus) auf das ganze Gebäude öffnet das Projekt
document.querySelectorAll(".project-entry").forEach((door) => {
    door.addEventListener("click", (e) => { e.stopPropagation(); openDoor(door); });
});

const world = document.querySelector(".world");
const setDoor = (door, open) => {
    const img = door.querySelector("img");
    const src = open ? "Images/TürOffen.png" : "Images/TürZu.png";
    if (img.getAttribute("src") !== src) img.src = src;
};

world.addEventListener("click", (e) => {
    if (gameActive) return;
    const door = e.target.closest(".project-card")?.querySelector(":scope > .project-entry");
    if (door) openDoor(door);
});

world.addEventListener("mouseover", (e) => {            // Normalmodus: Tür öffnet sich beim Überfahren des Hauses
    if (gameActive) return;
    const card = e.target.closest(".project-card");
    document.querySelectorAll(".project-entry").forEach((d) => setDoor(d, !!card && d.parentElement === card));
});
world.addEventListener("mouseleave", () => {
    if (!gameActive) document.querySelectorAll(".project-entry").forEach((d) => setDoor(d, false));
});


let mouseX = 0;
let mouseY = 0;

document.addEventListener("mousemove", (event) => {
    mouseX = event.clientX;
    mouseY = event.clientY;
});

function completeTutorialTask(taskId) {
    const checkbox = document.getElementById(taskId);
    checkbox.classList.add("completed");
}




// Canvas an die Fenstergröße anpassen
function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;

    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;

    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

// Interaktive Elemente der Website erkennen
function isInteractiveElement(element) {
    return Boolean(
        element.closest(
            "a, button, input, textarea, select, label, " +
            "[contenteditable='true'], summary"
        )
    );
}

// Maustaste drücken: Abschusspunkt festlegen
document.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    if (isInteractiveElement(event.target)) return;

    dragging = true;

    startX = event.clientX;
    startY = event.clientY;
});






// Projektile bewegen und zeichnen
function animate(timestamp) {
    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;
    ctx.clearRect(
        0,
        0,
        window.innerWidth,
        window.innerHeight
    );

    stepScroll(timestamp);
    if (gameActive && player) {
        for (const platform of platforms) {
            platform.getMovement(deltaTime);
            const elevator = platform.element;
            const isActive = platform === player.activePlatform;

            if (elevator.classList.contains("elevator")) {

                if (!elevator.dataset.distanceCalculated) {

                    const previous = elevator.previousElementSibling;
                    const next = elevator.nextElementSibling;

                    let targetCard = null;

                    if (previous?.classList.contains("project-card")) {
                        targetCard = previous;
                    } else if (next?.classList.contains("project-card")) {
                        targetCard = next;
                    }

                    const cardTop = targetCard.getBoundingClientRect().top;
                    const elevatorBottom = elevator.getBoundingClientRect().bottom;

                    const distance = elevatorBottom - cardTop;

                    elevator.style.setProperty("--elevator-distance", `${distance}`);

                    elevator.dataset.distanceCalculated = "true";
                }

                elevator.classList.toggle("player-hover", isActive);

            } else {

                elevator.classList.toggle("player-hover", isActive);

            }
        }
        player.update(deltaTime);
        player.draw(ctx);
        checkPlayerVisibility();
        checkDoorCollision()
    }

    requestAnimationFrame(animate);
}
if (sessionStorage.getItem("gameMode") === "on") activateGame(true);
syncGameUi();
// Animation starten
animate();
