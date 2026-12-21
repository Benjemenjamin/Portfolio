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
    taxiReset();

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
    taxiReset();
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
    if (handleTaxiKey(event)) return;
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
    if (taxiLocked()) return;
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
    if (stepTaxi(now)) return;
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
    if (taxiLocked()) { e.preventDefault(); return; }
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





/* =========================================================
   TAXI: in test.js einfügen, NACH den world-Listenern (mouseover/mouseleave), also dort,
   wo "const world = ..." schon existiert. Nutzt player, keys, gameActive, scrollMode, currentScrollX,
   targetScrollX, cancelGlide, maxScrollX und updateParallax aus test.js.

   Ablauf: An jeder Haltestelle steht ein Schild. Das Taxi parkt an der zuletzt benutzten Haltestelle.
   E am Schild: steht das Taxi woanders, fährt es her; steht es da, steigt man ein, wählt ein Ziel
   (W/S und Leertaste, Taste 1 bis 5 oder Klick) und wird hingefahren. Im Taxi ist der Spieler unsichtbar.
   ========================================================= */

const TAXI_FACES_RIGHT = false;     // schaut Taxi.png nach rechts? Sonst false
const TAXI_SPEED = 600;           // Pixel pro Sekunde bei der Fahrt mit Fahrgast
const CALL_SPEED = 900;            // Pixel pro Sekunde bei der Anfahrt

// Haltestellen. Die Reihenfolge ergibt die Tasten 1 bis 5.
// side "before": Schild kurz vor der Sektion, "after": Schild hinter der Sektion
const STOPS = [
    { id: "home", label: "Start", section: "#home", side: "after" },
    { id: "university", label: "University", section: "#university-projects", side: "before" },
    { id: "personal", label: "Personal", section: "#personal-projects", side: "before" },
    { id: "about", label: "About Me", section: "#about", side: "before" },
    { id: "contact", label: "Contact", section: "#contact", side: "before" },
];

const taxiEl = document.querySelector(".taxi");
const taxi = { x: 0, stop: "home", target: null, state: "parked", faceRight: true };   // parked | arriving | inside | riding
let taxiMove = null;
let nearStop = null;

const taxiMenu = document.createElement("div");
taxiMenu.className = "taxi-menu";
taxiMenu.hidden = true;
document.body.appendChild(taxiMenu);

const taxiHint = document.createElement("div");
taxiHint.className = "taxi-hint";
taxiHint.hidden = true;
document.body.appendChild(taxiHint);

for (const s of STOPS) {
    s.el = document.createElement("div");
    s.el.className = "taxi-stop";
    s.el.innerHTML = `<span>${s.label}</span>`;
    world.appendChild(s.el);
}

const taxiWidth = () => taxiEl.offsetWidth || 250;
const taxiLocked = () => taxi.state === "inside" || taxi.state === "riding";

const easeInOut = (t) => {
    const acceleration = 0.15;
    const deceleration = 0.15;

    const cruise = 1 - acceleration / 2 - deceleration / 2;

    if (t < acceleration) {
        const x = t / acceleration;
        return 0.5 * acceleration * x * x;
    }

    if (t > 1 - deceleration) {
        const x = (1 - t) / deceleration;
        return 1 - 0.5 * deceleration * x * x;
    }

    return acceleration / 2 + (t - acceleration) *
        (cruise / (1 - acceleration - deceleration));
};

const stopById = (id) => STOPS.find((s) => s.id === id);
const groundTop = () => document.querySelector(".ground").getBoundingClientRect().top + window.scrollY;

function placeTaxi() {
    taxiEl.style.transform = `translate3d(${taxi.x}px, 0, 0)`;
    taxiEl.classList.toggle("flip", TAXI_FACES_RIGHT ? !taxi.faceRight : taxi.faceRight);
}

// Positionen der Haltestellen aus den Sektionen berechnen
function layoutStops() {
    const w = taxiWidth();
    for (const s of STOPS) {
        const r = document.querySelector(s.section).getBoundingClientRect();
        if (s.side === "after") {
            s.taxiX = r.right + window.scrollX + 80;
            s.signX = s.taxiX + w + 16;
        } else {
            s.signX = r.left + window.scrollX - 40;
            s.taxiX = s.signX - w - 16;
        }
        s.el.style.left = `${s.signX}px`;
    }
    if (taxi.state === "parked") {
        taxi.x = stopById(taxi.stop).taxiX;
        placeTaxi();
    }
}

// Zurück in den Ausgangszustand (beim Ein- und Ausschalten des Spielmodus)
function taxiReset() {
    taxiMove = null;
    taxi.state = "parked";
    taxi.stop = "home";
    taxi.faceRight = true;
    layoutStops();
    taxi.x = stopById("home").taxiX;
    placeTaxi();
    taxiMenu.hidden = true;
    taxiHint.hidden = true;
    window.navScrolling = false;
}

/* ---------- Menü ---------- */

let taxiSel = 0;      // Auswahl im Menü: 0 bis STOPS.length - 1 = Ziele, STOPS.length = "Get out"

function markTaxiSelection() {
    [...taxiMenu.querySelectorAll("button")].forEach((b, i) => b.classList.toggle("selected", i === taxiSel));
}

// W/S (oder Pfeiltasten): nächsten Eintrag wählen, die aktuelle Haltestelle wird übersprungen
function moveTaxiSelection(dir) {
    const n = STOPS.length + 1;
    let i = taxiSel;
    do { i = (i + dir + n) % n; } while (i < STOPS.length && STOPS[i].id === taxi.stop);
    taxiSel = i;
    markTaxiSelection();
}

function confirmTaxiSelection() {
    if (taxiSel < STOPS.length) startRide(STOPS[taxiSel]);
    else exitTaxi();
}

function openTaxiMenu() {
    taxiMenu.innerHTML =
        `<h3>Where to?</h3>` +
        STOPS.map((s, i) =>
            `<button type="button" data-stop="${s.id}"${s.id === taxi.stop ? " disabled" : ""}><kbd>${i + 1}</kbd> ${s.label}</button>`
        ).join("") +
        `<button type="button" data-exit>Get out <kbd>Esc</kbd></button>` +
        `<p class="taxi-keys">W / S: select &nbsp;·&nbsp; Space: go</p>`;
    taxiMenu.hidden = false;

    taxiSel = STOPS.findIndex((st) => st.id !== taxi.stop);   // zuerst das erste mögliche Ziel
    markTaxiSelection();
}

taxiMenu.addEventListener("mouseover", (e) => {
    const button = e.target.closest("button:not(:disabled)");
    if (!button || taxi.state !== "inside") return;
    taxiSel = [...taxiMenu.querySelectorAll("button")].indexOf(button);
    markTaxiSelection();
});

taxiMenu.addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (!button || taxi.state !== "inside") return;
    if (button.dataset.stop) startRide(stopById(button.dataset.stop));
    else exitTaxi();
});

/* ---------- Aktionen ---------- */

function callTaxi(stop) {
    const dist = Math.abs(stop.taxiX - taxi.x);
    taxi.state = "arriving";
    taxi.target = stop.id;
    taxi.faceRight = stop.taxiX >= taxi.x;
    taxiMove = {
        from: taxi.x,
        to: stop.taxiX,
        start: performance.now(),
        duration: Math.min(4500, Math.max(1200, (dist / CALL_SPEED) * 1000)),
        ride: false,
        onDone() { taxi.state = "parked"; taxi.stop = stop.id; },
    };
}

function boardTaxi() {
    taxi.state = "inside";
    for (const k in keys) keys[k] = false;
    cancelGlide();
    openTaxiMenu();
}

function exitTaxi() {
    taxiMenu.hidden = true;
    taxi.state = "parked";
}

function startRide(dest) {
    taxiMenu.hidden = true;
    taxi.state = "riding";
    taxi.faceRight = dest.taxiX >= taxi.x;
    cancelGlide();
    scrollMode = null;
    window.navScrolling = true;

    const dist = Math.abs(dest.taxiX - taxi.x);
    taxiMove = {
        from: taxi.x,
        to: dest.taxiX,
        start: performance.now(),
        duration: Math.min(4500, Math.max(1800, (dist / TAXI_SPEED) * 1000)),
        ride: true,
        camFrom: window.scrollX,
        camTo: Math.max(0, Math.min(dest.taxiX + taxiWidth() / 2 - window.innerWidth / 2, maxScrollX())),
        onDone() { arriveAt(dest); },
    };
}

function arriveAt(dest) {
    taxi.stop = dest.id;
    taxi.state = "parked";
    window.navScrolling = false;
    scrollMode = null;
    currentScrollX = targetScrollX = window.scrollX;

    if (player) {                                   // Spieler steigt am Taxi aus
        player.x = dest.taxiX + taxiWidth() / 2 - player.width / 2;
        player.y = groundTop() - player.height - 2;
        player.vx = 0;
        player.vy = 0;
    }
}

/* ---------- Jeden Frame ---------- */

// Bewegt das Taxi; bei einer Fahrt mit Fahrgast steuert es auch die Kamera. true = Kamera ist belegt.
function stepTaxi(now) {
    if (!taxiMove) return false;
    const m = taxiMove;
    const t = Math.min(1, (now - m.start) / m.duration);
    const e = easeInOut(t);

    taxi.x = m.from + (m.to - m.from) * e;
    placeTaxi();

    if (m.ride) {                                   // Taxi und Kamera laufen mit derselben Kurve
        currentScrollX = m.camFrom + (m.camTo - m.camFrom) * e;
        window.scrollTo({ left: currentScrollX, behavior: "instant" });
        updateParallax();
    }

    if (t >= 1) {
        taxiMove = null;
        m.onDone();
    }
    return m.ride;
}

function updateTaxiHint() {
    nearStop = null;
    if (player && !taxiLocked() && player.y + player.height > groundTop() - 160) {
        nearStop = STOPS.find((s) => player.x + player.width > s.taxiX - 40 && player.x < s.signX + 50) ?? null;
    }

    let text = "";
    if (taxi.state === "arriving") text = "The taxi is on its way…";
    else if (nearStop) text = taxi.state === "parked" && taxi.stop === nearStop.id ? "E: get in the taxi" : "E: call a taxi";

    taxiHint.hidden = !text;
    if (!text) return;

    const anchor = taxi.state === "arriving" ? stopById(taxi.target).el : nearStop.el;
    const r = anchor.getBoundingClientRect();
    taxiHint.textContent = text;
    taxiHint.style.left = `${r.left + r.width / 2}px`;
    taxiHint.style.top = `${r.top - 10}px`;
}

/* ---------- Tasten ---------- */

// Von keydown aufrufen. true = Taste wurde vom Taxi verbraucht.
function handleTaxiKey(e) {
    if (taxiLocked()) {                             // im Taxi gehört die Tastatur dem Menü
        if (e.code === "Space") e.preventDefault();
        if (e.repeat || taxi.state !== "inside") return true;

        const key = e.key.toLowerCase();
        const dest = STOPS[Number(e.key) - 1];

        if (key === "w" || key === "arrowup") moveTaxiSelection(-1);
        else if (key === "s" || key === "arrowdown") moveTaxiSelection(1);
        else if (e.code === "Space" || key === "enter") confirmTaxiSelection();
        else if (dest && dest.id !== taxi.stop) startRide(dest);      // Zifferntasten wie bisher
        else if (key === "escape" || e.code === "KeyE") exitTaxi();
        return true;
    }

    if (e.code === "KeyE" && !e.repeat && nearStop && taxi.state === "parked") {
        if (taxi.stop === nearStop.id) boardTaxi();
        else callTaxi(nearStop);
        return true;
    }
    return false;
}

addEventListener("resize", layoutStops);
layoutStops();
taxiReset();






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


let activeElevator = null;
let lastElevator = null;

const elevatorMenu = document.createElement("div");
elevatorMenu.className = "elevator-menu";
elevatorMenu.hidden = true;

elevatorMenu.innerHTML = `
    <button type="button" data-floor="1">
         ▲
    </button>
    <button type="button" data-floor="0">
        ▼
    </button>
`;

document.body.appendChild(elevatorMenu);


function updateElevatorMenu(elevator) {
    const floor = Number(elevator.dataset.floor || 0);

    const upButton = elevatorMenu.querySelector('[data-floor="1"]');
    const downButton = elevatorMenu.querySelector('[data-floor="0"]');

    upButton.disabled = floor === 1;
    downButton.disabled = floor === 0;

    // Farben des jeweiligen Distrikts übernehmen
    const styles = getComputedStyle(elevator);

    elevatorMenu.style.setProperty(
        "--project-accent",
        styles.getPropertyValue("--project-accent")
    );

    elevatorMenu.style.setProperty(
        "--project-glow",
        styles.getPropertyValue("--project-glow")
    );

    // Position berechnen
    const rect = elevator.getBoundingClientRect();

    elevatorMenu.style.left = `${rect.right + 12}px`;
    elevatorMenu.style.top = `${rect.top + rect.height / 2}px`;
    elevatorMenu.style.transform = "translateY(-50%)";
}

let elevator
function moveElevator(floor) {
    if (!activeElevator) return;

    elevator = activeElevator;

    const currentFloor = Number(elevator.dataset.floor || 0);
    if (floor === currentFloor) return;

    elevator.dataset.moving = "true";
    elevator.dataset.floor = floor;

    elevator.classList.toggle("elevator-move", floor === 1);
    updateElevatorMenu(elevator);
}



elevatorMenu.addEventListener("click", e => {
    const button = e.target.closest("button");

    console.log("Menu clicked:", button);

    if (!button || button.disabled) return;

    moveElevator(Number(button.dataset.floor));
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

        let currentActiveElevator = null;
        let isActive
        for (const platform of platforms) {
            platform.getMovement(deltaTime);

            const elevator = platform.element;
            isActive = platform === player.activePlatform;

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

                // Leuchten, wenn der Spieler im Elevator steht
                elevator.classList.toggle("player-hover", isActive);

                // Aktuell benutzten Elevator ermitteln
                if (isActive) {
                    currentActiveElevator = elevator;
                }

            } else {
                elevator.classList.toggle("player-hover", isActive);
            }
        }


        // Menü öffnen oder schließen
        activeElevator = currentActiveElevator;
        elevator = activeElevator;

        if (elevator) {

            if (elevator.dataset.moving === "true") {
                elevatorMenu.hidden = true;
            }
            else {
                elevatorMenu.hidden = false;
                updateElevatorMenu(elevator);
            }
        }
        else {
            elevatorMenu.hidden = true;
        }






        // Wenn der Spieler einen Elevator betritt
        if (activeElevator) {
            lastElevator = activeElevator;
            updateElevatorMenu(activeElevator);
        }


        // Wenn der Spieler auf einer anderen Plattform landet
        const activePlatform = player.activePlatform;

        const onGround =
            activePlatform &&
            (
                activePlatform.element.classList.contains("ground") ||
                activePlatform.element.classList.contains("project-card") &&

                !activePlatform.element.classList.contains("upper")
            );

        if (onGround && lastElevator) {
            lastElevator.dataset.floor = 0;
            lastElevator.classList.remove("elevator-move");

            lastElevator = null;
        }




        if (!taxiLocked()) {
            player.update(deltaTime);
            player.draw(ctx);
            checkPlayerVisibility();
            checkDoorCollision();
        }
        updateTaxiHint();
    }

    requestAnimationFrame(animate);
}
if (sessionStorage.getItem("gameMode") === "on") activateGame(true);
syncGameUi();
// Animation starten
animate();
document.querySelectorAll(".elevator").forEach(elevator => {
    elevator.addEventListener("transitionend", function (event) {
        if (event.propertyName === "transform") {
            this.dataset.moving = "false";
        }
    });
});