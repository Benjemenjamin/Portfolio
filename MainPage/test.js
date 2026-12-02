import { Player } from "../CommonClasses/player.js";
import { Platform } from "../CommonClasses/platform.js";
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");





// PARALLAX-STADT
const sky = document.querySelector(".sky");
const parallaxLayers = document.querySelectorAll(".parallax-layer");

function updateParallax() {
    const scrollX = window.scrollX;

    // Ebenen über die gesamte Weltbreite erstrecken
    const worldWidth = document.documentElement.scrollWidth;

    parallaxLayers.forEach(layer => {
        layer.style.width = `${worldWidth}px`;

        const ratio = parseFloat(
            getComputedStyle(layer).getPropertyValue("--ratio")
        );

        layer.style.transform =
            `translate3d(${-scrollX / ratio}px, 0, 0)`;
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
// const player = new Player(300, 200, keys, platforms);

const tutorialPlatform = document.querySelector(".TutorialPlatform");
const bounds = tutorialPlatform.getBoundingClientRect();

const spawnX = bounds.left + window.scrollX + bounds.width / 2 - 15;
const spawnY = bounds.top + window.scrollY - 40;

const navigation = performance.getEntriesByType("navigation")[0];
const isReload = navigation.type === "reload";

let playerX = spawnX;
let playerY = spawnY;

if (!isReload) {
    const savedX = sessionStorage.getItem("playerX");
    const savedY = sessionStorage.getItem("playerY");

    if (savedX !== null && savedY !== null) {
        playerX = Number(savedX);
        playerY = Number(savedY);
    }
}
else {
    sessionStorage.removeItem("playerX");
    sessionStorage.removeItem("playerY");
}

const player = new Player(
    playerX,
    playerY,
    keys,
    platforms
);

window.scrollTo({
    left: Math.max(0, Math.min(
        player.x + player.width / 2 - window.innerWidth / 2,
        document.documentElement.scrollWidth - window.innerWidth
    )),
    top: Math.max(0, Math.min(
        player.y + player.height / 2 - window.innerHeight / 2,
        document.documentElement.scrollHeight - window.innerHeight
    )),
    behavior: "instant"
});

document.querySelectorAll(".project-card, .ladder-block, .TutorialPlatform, .elevator, .ground").forEach((element) => {
    platforms.push(new Platform(element));
});
platforms.forEach((platform) => {
    console.log(platform.getBounds());
});

document.addEventListener("keydown", (event) => {
    keys[event.key.toLowerCase()] = true;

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

window.addEventListener("wheel", () => {
    manualScrolling = true;
});

window.addEventListener("touchmove", () => {
    manualScrolling = true;
});

window.addEventListener("keydown", (event) => {
    const scrollKeys = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "];

    if (scrollKeys.includes(event.key)) {
        manualScrolling = true;
    }
});

let targetScrollX = window.scrollX;
let currentScrollX = window.scrollX;
let scrolling = false;
let scrollAnimation = null;
window.addEventListener("wheel", e => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();

        // Manuelle Steuerung übernehmen
        manualScrolling = true;

        if (!scrolling) {
            // Eventuell laufende native Scrollanimation abbrechen
            window.scrollTo({
                left: window.scrollX,
                behavior: "instant"
            });

            currentScrollX = window.scrollX;
            targetScrollX = currentScrollX;
        }

        targetScrollX += e.deltaY;

        const maxScroll = document.documentElement.scrollWidth - window.innerWidth;
        targetScrollX = Math.max(0, Math.min(targetScrollX, maxScroll));

        if (!scrolling) {
            scrolling = true;
            scrollAnimation = requestAnimationFrame(smoothScroll);
        }
    }
}, { passive: false });

function smoothScroll() {

    if (!manualScrolling) {
        scrolling = false;
        scrollAnimation = null;
        return;
    }

    const difference = targetScrollX - currentScrollX;

    currentScrollX += difference * 0.08;

    window.scrollTo({
        left: currentScrollX,
        behavior: "instant"
    });

    if (Math.abs(difference) > 0.5) {
        scrollAnimation = requestAnimationFrame(smoothScroll);
    } else {
        currentScrollX = targetScrollX;

        window.scrollTo({
            left: targetScrollX,
            behavior: "instant"
        });

        scrolling = false;
        scrollAnimation = null;
    }
}



function checkPlayerVisibility() {

    const playerMoving =
        keys["a"] ||
        keys["d"] ||
        keys["arrowleft"] ||
        keys["arrowright"] ||
        keys[" "] ||
        keys["space"] ||
        keys["s"];

    const playerScreenX = player.x - window.scrollX;
    const playerScreenY = player.y - window.scrollY;

    const playerVisible =
        playerScreenX + player.width > 0 &&
        playerScreenX < window.innerWidth &&
        playerScreenY + player.height > 0 &&
        playerScreenY < window.innerHeight;

    // Spieler ist sichtbar: normale Randverfolgung
    if (playerVisible && playerMoving) {

        const margin = window.innerWidth * 0.3;
        const right = playerScreenX + player.width;

        if (playerScreenX < margin) {
            console.log("Damn");

            window.scrollBy({
                left: playerScreenX - margin,
                behavior: "smooth"
            });
        } else if (right > window.innerWidth - margin) {
            console.log("Damn2");
            window.scrollBy({
                left: right - (window.innerWidth - margin),
                behavior: "smooth"
            });
        }

        return;
    }

    // Spieler ist unsichtbar und bewegt sich nicht: nichts tun
    if (!playerMoving) return;

    // Manuelles Scrollen beenden
    manualScrolling = false;

    if (scrollAnimation !== null) {
        cancelAnimationFrame(scrollAnimation);
        scrollAnimation = null;
    }

    scrolling = false;

    currentScrollX = window.scrollX;
    targetScrollX = window.scrollX;

    // Spieler wieder ins Sichtfeld holen
    const margin = window.innerWidth * 0.3;
    const right = playerScreenX + player.width;

    if (playerScreenX < margin) {
        console.log("Fuck");

        window.scrollBy({
            left: playerScreenX - margin,
            behavior: "smooth"
        });
    } else if (right > window.innerWidth - margin) {
        console.log("Fuck2");

        window.scrollBy({
            left: right - (window.innerWidth - margin),
            behavior: "smooth"
        });
    }
}


let byDoor = false;
function checkDoorCollision() {
    const doors = document.querySelectorAll(".project-entry");

    let foundDoor = null;

    for (const door of doors) {

        door.addEventListener("click", () => {
            openDoor(door);
        });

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
    }
}

let openedDoor = false;

window.addEventListener("pageshow", () => {
    openedDoor = false;
});
function openDoor(door) {
    // if (!byDoor) return;
    if (!door) return;


    if (door.dataset.tutorial === "true") {
        completeTutorialTask("doorCheck");
    }
    else if (!openedDoor) {
        openedDoor = true;
        sessionStorage.setItem("playerX", player.x);
        sessionStorage.setItem("playerY", player.y);
        window.location.href = door.dataset.link;
    }
}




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


    requestAnimationFrame(animate);
}

// Animation starten
animate();
