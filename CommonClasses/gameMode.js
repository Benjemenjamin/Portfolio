// Gemeinsamer Spielmodus für Projektseiten (liegt in CommonClasses/, neben player.js und platform.js).Player 
// Schalter, Spielerstart, weiche vertikale Kamera und Türen. Der Modus wird mit der Hauptseite geteilt
// (sessionStorage "gameMode"): Wer dort das Spiel eingeschaltet hat, spielt auch hier.

import { Player } from "./player.js";
import { Platform } from "./platform.js";

/**
 * @param {object} o
 * @param {string} o.platforms        CSS-Selektor der Elemente, auf denen der Spieler stehen kann
 * @param {string} o.spawnOn          CSS-Selektor des Elements, auf dem der Spieler startet
 * @param {number} [o.spawnAt=0.12]   horizontale Startposition (0 bis 1) auf diesem Element
 * @param {string} [o.doors=".project-entry"]
 * @param {string} [o.doorClosed]     Bild geschlossene Tür
 * @param {string} [o.doorOpen]       Bild offene Tür
 * @param {() => boolean} [o.isBlocked]  true = Tastatur gehört gerade einer Lightbox o. Ä.
 * @param {() => boolean} [o.onInteract] Taste E; true = verbraucht (Tür wird dann nicht geöffnet)
 * @param {() => void} [o.onFrame]       läuft jeden Frame im Spielmodus
 */
export function initGameMode(o) {
    const doorClosed = o.doorClosed ?? "../Images/TürZu.png";
    const doorOpen = o.doorOpen ?? "../Images/TürOffen.png";
    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");
    const toggle = document.getElementById("gameToggle");
    const doors = [...document.querySelectorAll(o.doors ?? ".project-entry")];

    const keys = {};
    const platforms = [];
    let player = null;
    let active = false;
    let last = 0;
    let currentDoor = null;
    let manualUntil = 0;
    let cameraState = "idle";   // Kamera ist unterwegs zum Spieler und fährt den ganzen Weg, auch wenn er stehen bleibt

    function resize() {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = innerWidth * dpr;
        canvas.height = innerHeight * dpr;
        canvas.style.width = `${innerWidth}px`;
        canvas.style.height = `${innerHeight}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    addEventListener("resize", resize);

    function syncUi() {
        document.body.classList.toggle("game-on", active);
        if (toggle) {
            toggle.textContent = active ? "Game mode: on" : "Game mode: off";
            toggle.setAttribute("aria-pressed", String(active));
        }
    }

    function spawnPoint() {
        const r = document.querySelector(o.spawnOn).getBoundingClientRect();

        return {
            x: r.left + scrollX + r.width * (o.spawnAt ?? 0.12),
            y: (o.spawnFromBottom ? r.bottom : r.top) + scrollY - 40
        };
    }

    function centerCamera() {
        scrollTo({ top: Math.max(0, player.y - innerHeight / 2), behavior: "instant" });
    }

    function activate() {
        if (active) return;
        active = true;
        sessionStorage.setItem("gameMode", "on");
        syncUi();                                   // Spielelemente sichtbar machen, dann messen
        o.onBeforeActivate?.();
        platforms.length = 0;
        document.querySelectorAll(o.platforms).forEach((el) => platforms.push(new Platform(el)));
        if (o.usePlayer !== false) {
            const s = spawnPoint();
            player = new Player(s.x, s.y, keys, platforms);
            centerCamera();
        }

        o.onActivate?.(player);
    }

    function deactivate() {
        if (!active) return;
        active = false;
        player = null;
        platforms.length = 0;
        sessionStorage.removeItem("gameMode");
        for (const k in keys) keys[k] = false;
        cameraState = "idle";
        document.querySelectorAll(".player-hover, .near").forEach((el) => el.classList.remove("player-hover", "near"));
        doors.forEach((d) => { const i = d.querySelector("img"); if (i) i.src = doorClosed; });
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        syncUi();
        o.onDeactivate?.();
    }

    function refreshPlatforms() {                // z. B. nach einer Größenänderung
        if (!active) return;
        if (!o.usePlayer) return;

        platforms.length = 0;
        document.querySelectorAll(o.platforms).forEach((el) => platforms.push(new Platform(el)));
        player.platforms = platforms;
    }

    toggle?.addEventListener("click", () => (active ? deactivate() : activate()));

    function openDoor(door) {
        if (door.dataset.link === "#top") {          // "Zurück nach oben": Spieler zum Start setzen
            const s = spawnPoint();
            player.x = s.x; player.y = s.y; player.vx = 0; player.vy = 0;
            centerCamera();
        } else if (door.dataset.link) {
            location.href = door.dataset.link;
        }
    }
    doors.forEach((d) => d.addEventListener("click", () => openDoor(d)));

    const MOVE_KEYS = ["a", "d", "s", " ", "arrowleft", "arrowright"];

    document.addEventListener("keydown", (e) => {
        if (!active || o.isBlocked?.()) return;
        if (o.onKeyDown?.(e)) return;
        const key = e.key.toLowerCase();
        keys[key] = true;
        // if (MOVE_KEYS.includes(key) && !e.repeat) manualUntil = 0;   // Kamera darf wieder übernehmen

        if (e.code === "Space") {
            e.preventDefault();
            if (!keys.spacePressed) { player.jump(); keys.spacePressed = true; }
        } else if (e.code === "KeyS") {
            keys.sPressed = true;
        } else if (e.code === "KeyE" && !e.repeat) {
            if (o.onInteract?.()) return;
            if (currentDoor) openDoor(currentDoor);
        }
    });

    document.addEventListener("keyup", (e) => {
        if (o.onKeyUp?.(e)) return;
        keys[e.key.toLowerCase()] = false;
        if (e.code === "Space") keys.spacePressed = false;
        if (e.code === "KeyS") keys.sPressed = false;
    });

    // Eigenes Scrollen hat Vorrang: Kamera hält kurz still
    const pause = () => { manualUntil = performance.now() + 900; };
    addEventListener("wheel", pause, { passive: true });
    addEventListener("touchmove", pause, { passive: true });

    // Die Kamera verfolgt den Spieler nur, solange er sich bewegt (Taste gedrückt oder in der Luft)
    function playerIsMoving() {
        // Eigene Bewegungsabfrage für das Boot
        if (o.isBoatMoving) {
            return o.isBoatMoving();
        }

        // Normale Bewegungsabfrage für den Spieler
        if (!player) return false;

        return keys.a || keys.d || keys.s || keys[" "] ||
            keys.arrowleft || keys.arrowright || !player.onGround;
    }

    // Abstand des Spielers zum Rand des Komfortbereichs (m = Anteil der Fensterhöhe), 0 = im Bereich
    function edgeDistance(m) {
        const target = o.getCameraTarget?.() ?? player;

        const margin = innerHeight * m;
        const top = target.y - scrollY;
        const height = target.height ?? 0;
        const bottom = top + height;

        if (top < margin) return top - margin;
        if (bottom > innerHeight - margin) return bottom - (innerHeight - margin);

        return 0;
    }

    function updateCamera() {

        // Manuelles Scrollen hat Vorrang
        if (performance.now() < manualUntil) {
            cameraState = "idle";
            return;
        }

        // Spieler befindet sich außerhalb des Komfortbereichs
        if (cameraState === "idle") {
            if (!playerIsMoving()) return;

            const followDistance = edgeDistance(0.4);
            const centerDistance = edgeDistance(0.05);

            if (centerDistance !== 0) {
                cameraState = "centering";
            } else if (followDistance === 0) {
                cameraState = "following";
            } else {
                return;
            }
        }

        // Spieler zunächst in die Bildschirmmitte bewegen
        if (cameraState === "centering") {

            const target = o.getCameraTarget?.() ?? player;
            const targetCenter = target.y + (target.height ?? 0) / 2;
            const screenCenter = scrollY + innerHeight / 2;
            const delta = targetCenter - screenCenter;

            if (Math.abs(delta) < 1) {
                cameraState = "following";
                return;
            }

            const before = scrollY;

            scrollTo({
                top: scrollY + delta * 0.12,
                behavior: "instant"
            });

            if (scrollY === before) cameraState = "idle";

            return;
        }

        // Anschließend den Spieler normal verfolgen
        if (cameraState === "following") {

            const delta = edgeDistance(0.4);

            if (Math.abs(delta) < 1) return;

            const before = scrollY;

            scrollTo({
                top: scrollY + delta * 0.12,
                behavior: "instant"
            });

            if (scrollY === before) cameraState = "idle";
        }
    }

    function updateDoors() {
        currentDoor = null;

        const hitbox = o.getDoorCollision?.() ?? (player ? {
            x: player.x,
            y: player.y,
            width: player.width,
            height: player.height
        } : null);

        if (hitbox) {
            for (const d of doors) {
                const r = d.getBoundingClientRect();

                const doorX = r.left + scrollX;
                const doorY = r.top + scrollY;

                let collision = false;

                // Kreisförmige Hitbox (z. B. Boot)
                if (hitbox.radius !== undefined) {
                    const closestX = Math.max(
                        doorX,
                        Math.min(hitbox.x, doorX + r.width)
                    );

                    const closestY = Math.max(
                        doorY,
                        Math.min(hitbox.y, doorY + r.height)
                    );

                    const dx = hitbox.x - closestX;
                    const dy = hitbox.y - closestY;

                    collision = dx * dx + dy * dy <= hitbox.radius ** 2;
                }

                // Rechteckige Hitbox (normaler Player)
                else {
                    collision =
                        hitbox.x + hitbox.width > doorX &&
                        hitbox.x < doorX + r.width &&
                        hitbox.y + hitbox.height > doorY &&
                        hitbox.y < doorY + r.height;
                }

                if (collision) {
                    currentDoor = d;
                    break;
                }
            }
        }

        for (const d of doors) {
            const img = d.querySelector("img");

            const src = d === currentDoor || d.matches(":hover")
                ? doorOpen
                : doorClosed;

            if (img && img.getAttribute("src") !== src) img.src = src;

            d.classList.toggle("near", d === currentDoor);
        }
    }

    function frame(ts) {
        const dt = ts - last;
        last = ts;
        ctx.clearRect(0, 0, innerWidth, innerHeight);

        if (active) {
            if (player) {
                for (const p of platforms) {
                    p.getMovement(dt);
                    p.element.classList.toggle(
                        "player-hover",
                        p === player.activePlatform
                    );
                }

                player.update(dt);
                player.draw(ctx);
                updateCamera();
            } else {
                if (o.getCameraTarget) {
                    updateCamera();
                }
            }

            o.onFrame?.(dt, ctx);

            // Türen auch ohne normalen Spieler prüfen
            updateDoors();
        }

        requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);

    syncUi();
    if (sessionStorage.getItem("gameMode") === "on") activate();

    return {
        getPlayer: () => player,
        isActive: () => active,
        activate,
        deactivate,
        refreshPlatforms
    };
}