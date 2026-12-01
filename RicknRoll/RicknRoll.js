import { Player } from "../CommonClasses/player.js";
import { Platform } from "../CommonClasses/platform.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

let lastTime = 0;

let elevatorMoving = false;
let elevatorTargetY = null;
let elevatorSpeed = 3;

let currentDoor = null;

const platforms = [];

document.querySelectorAll(".ground, .elevator-cabin, .floor").forEach((element) => {
    platforms.push(new Platform(element));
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


function checkPlayerVisibility() {

    const playerMoving =
        keys["a"] ||
        keys["d"] ||
        keys["arrowleft"] ||
        keys["arrowright"] ||
        keys[" "] ||
        keys["space"] ||
        keys["s"];

    if (playerMoving) {
        manualScrolling = false;
    }

    if (manualScrolling) return;

    const playerScreenX = player.x - window.scrollX;
    const playerScreenY = player.y - window.scrollY;

    const isOutside =
        playerScreenX + player.width < 0 ||
        playerScreenX > window.innerWidth ||
        playerScreenY + player.height < 0 ||
        playerScreenY > window.innerHeight;

    if (isOutside) {
        const targetX = player.x + player.width / 2 - window.innerWidth / 2;
        const targetY = player.y + player.height / 2 - window.innerHeight / 2;

        window.scrollTo({
            left: Math.max(0, Math.min(targetX, document.documentElement.scrollWidth - window.innerWidth)),
            top: Math.max(0, Math.min(targetY, document.documentElement.scrollHeight - window.innerHeight)),
            behavior: "smooth"
        });
    }
}


function selectElevatorFloor(floorNumber) {
    if (elevatorMoving) return;

    const floor = document.querySelector(`.floor-${floorNumber}`);
    const elevator = document.getElementById("elevator");
    const cabin = document.getElementById("elevator-cabin");

    const floorBottom = floor.getBoundingClientRect().bottom;
    const elevatorBottom = elevator.getBoundingClientRect().bottom;

    elevatorTargetY = elevatorBottom - floorBottom;

    elevatorMoving = true;
}

const keys = {};

document.addEventListener("keydown", (event) => {
    keys[event.key.toLowerCase()] = true;
    switch (event.code) {
        case "Space":
            event.preventDefault();

            if (!keys["spacePressed"]) {
                player.jump();
                keys["spacePressed"] = true;
            }
            break;
        case "KeyS":
            if (!keys["sPressed"]) {
                keys["sPressed"] = true;
            }
            break;
        case "KeyE":
            openDoor(currentDoor);
            break;
    }
    if (event.code === "Space") {

    }
    if (event.code === "KeyS") {




    }

});

document.addEventListener("keyup", (event) => {
    keys[event.key.toLowerCase()] = false;

    if (event.code === "Space") {
        keys["spacePressed"] = false;
    }
    if (event.code === "KeyS") {
        keys["sPressed"] = false;
    }
});


function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;

    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;

    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

resizeCanvas();






const doors = document.querySelectorAll(".project-entry");
let byDoor = false;
function checkDoorCollision() {


    let foundDoor = null;

    for (const door of doors) {

        door.addEventListener("click", () => {
            openDoor(door);
        });


        const image = door.querySelector("img");
        const bounds = image.getBoundingClientRect();
        const doorX = bounds.left + window.scrollX;
        const doorY = bounds.top + window.scrollY;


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

        // Spieler öffnet genau diese Tür
        door.classList.toggle("player-hover", door === currentDoor);

        const newSrc = door === currentDoor
            ? "../Images/TürOffen.png"
            : "../Images/TürZu.png";

        if (image.getAttribute("src") !== newSrc) {
            image.src = newSrc;
            console.log("Changed src");
        }
    }
}
const floor = document.querySelector(".floor-3");
const body = document.body;

document.addEventListener("mousemove", (event) => {
    const element = document.elementFromPoint(event.clientX, event.clientY);

    console.log({
        mouse: [event.clientX, event.clientY],
        element: element,
        floor: element?.closest(".floor")
    });
});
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
        window.location.href = door.dataset.link;
    }
}





const door = document.querySelector(".project-entry");
const image = door.querySelector("img");
const bounds = image.getBoundingClientRect();
const doorX = bounds.left + window.scrollX;
const doorY = bounds.bottom + window.scrollY - 40; // Spieler etwas oberhalb der Tür positionieren
const player = new Player(doorX, doorY, keys, platforms);



const elevatorControls = document.getElementById("elevator-controls");

elevatorControls.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-floor]");

    if (!button || elevatorMoving) return;

    const floorNumber = button.dataset.floor;
    selectElevatorFloor(floorNumber);
});



function animate(timestamp) {
    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;

    ctx.clearRect(
        0,
        0,
        window.innerWidth,
        window.innerHeight
    );
    player.update(deltaTime);
    player.draw(ctx);
    checkPlayerVisibility();


    for (const platform of platforms) {
        platform.getMovement(deltaTime);

        const element = platform.element;
        const isActive = platform === player.activePlatform;

        if (element.classList.contains("floor")) {
            element.classList.toggle("player-hover", isActive);
        }

        if (element.classList.contains("elevator-cabin")) {

            element.classList.toggle("player-hover", isActive);

            const controls = document.getElementById("elevator-controls");
            controls.style.display = isActive ? "flex" : "none";
        }

        if (element.classList.contains("elevator-cabin")) {
            element.classList.toggle("player-hover", isActive);

            const controls = document.getElementById("elevator-controls");
            controls.style.display = isActive && !elevatorMoving ? "flex" : "none";

        }
    }

    if (elevatorMoving) {
        const cabin = document.getElementById("elevator-cabin");
        const currentY = parseFloat(getComputedStyle(cabin).bottom);

        const difference = elevatorTargetY - currentY;
        const movement = elevatorSpeed * (deltaTime / 16.67);

        if (Math.abs(difference) <= movement) {
            cabin.style.bottom = `${elevatorTargetY}px`;
            elevatorMoving = false;
        } else {
            cabin.style.bottom = `${currentY + Math.sign(difference) * movement}px`;
        }
    }

    checkDoorCollision()

    // Nächsten Animationsframe starten
    requestAnimationFrame(animate);
}

// Animation starten
animate();
