import { initGameMode } from "../CommonClasses/gameMode.js";

/* =========================================================
   Rick´n Roll: Stadt mit Club-Gebäude und Aufzug.
   Normalmodus: Infos der Etagen offen sichtbar, kein Aufzug, keine Metro.
   Spielmodus: Spielfigur, Wände öffnen sich beim Betreten einer Etage, Aufzug mit Etagenwahl.
   Spielfigur, Kamera, Türen und Tasten stecken in CommonClasses/gameMode.js.
   ========================================================= */

const elevator = document.getElementById("elevator");
const cabin = document.getElementById("elevator-cabin");
const controls = document.getElementById("elevator-controls");

const ELEVATOR_SPEED = 3;     // Pixel pro Frame bei 60 fps
let elevatorMoving = false;
let elevatorTargetY = 0;

/* ---------- Aufzug ---------- */

function selectElevatorFloor(floorNumber) {
    if (elevatorMoving) return;

    const floorBottom = document.querySelector(`.floor-${floorNumber}`).getBoundingClientRect().bottom;
    const elevatorBottom = elevator.getBoundingClientRect().bottom;

    elevatorTargetY = elevatorBottom - floorBottom;    // Abstand der Kabine vom Schachtboden
    elevatorMoving = true;
}

controls.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-floor]");
    if (button) selectElevatorFloor(button.dataset.floor);
});

// Läuft jeden Frame im Spielmodus (gameMode.js setzt "player-hover" auf der Kabine, wenn der Spieler darauf steht)
function updateElevator(dt) {
    const playerOnCabin = cabin.classList.contains("player-hover");
    controls.style.display = playerOnCabin && !elevatorMoving ? "flex" : "none";

    if (!elevatorMoving) return;

    const currentY = parseFloat(getComputedStyle(cabin).bottom);
    const difference = elevatorTargetY - currentY;
    const movement = ELEVATOR_SPEED * (dt / 16.67);

    if (Math.abs(difference) <= movement) {
        cabin.style.bottom = `${elevatorTargetY}px`;
        elevatorMoving = false;
    } else {
        cabin.style.bottom = `${currentY + Math.sign(difference) * movement}px`;
    }
}

/* ---------- Spielmodus ---------- */

initGameMode({
    platforms: ".ground, .elevator-cabin, .floor",
    spawnOn: ".metro-building .project-entry",      // Start an der Metro-Tür
    spawnAt: 0,
    spawnFromBottom: true,
    onFrame: updateElevator,
    onDeactivate() {                                // Aufzug zurücksetzen
        elevatorMoving = false;
        cabin.style.bottom = "";
        controls.style.display = "none";
    },
});