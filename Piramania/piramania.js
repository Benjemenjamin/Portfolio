import { initGameMode } from "../CommonClasses/gameMode.js";

/* =========================================================
   SilentComplex: Projektseite ohne eigenes Mini-Spiel.
   Der Spielmodus dient nur zum Navigieren: Spielfigur auf den Info-Boxen, Helferplattformen,
   Tür zurück zur Stadt. Alles Weitere (Figur, Kamera, Türen, Tasten) steckt in CommonClasses/gameMode.js.
   ========================================================= */

const lightbox = document.getElementById("lightbox");

const islandElement = document.querySelector(".info-platform:nth-child(1)");


const islands = [
    {
        element: document.querySelector(".info-platform:nth-child(1)"),
        widthScale: 1,
        heightScale: 1,
        widthOffset: 80,
        heightOffset: 80,
        centerX: 0.55,
        centerY: 0.55,
        shape: [
            [48, 12], [58, 6], [68, 5], [80, 13],
            [84, 22], [81, 37], [84, 50], [92, 62],
            [89, 73], [77, 81], [69, 93], [51, 98],
            [24, 91], [18, 81], [7, 73], [3, 44],
            [8, 18], [18, 8], [28, 7], [38, 13]
        ]
    },
    {
        element: document.querySelector(".info-platform:nth-child(2)"),
        widthScale: 1,
        heightScale: 1,
        widthOffset: 80,
        heightOffset: 80,
        centerX: 0.52,
        centerY: 0.5,
        shape: [
            [66, 0], [88, 7], [93, 23], [86, 35],
            [87, 45], [97, 52], [99, 67], [92, 85],
            [72, 91], [50, 98], [23, 92], [17, 81],
            [5, 73], [2, 43], [10, 27], [23, 17], [35, 3]
        ]
    },
    {
        element: document.querySelector(".info-platform:nth-child(3)"),
        widthScale: 0.8,
        heightScale: 0.8,
        widthOffset: 80,
        heightOffset: 80,
        centerX: 0.5,
        centerY: 0.4,
        shape: [
            [39, 31], [53, 44], [69, 47], [71, 58],
            [65, 76], [51, 85], [10, 82], [0, 68],
            [4, 41], [22, 32]
        ]
    }
];

const islandShape = [
    [48, 12],
    [58, 6],
    [68, 5],
    [80, 13],
    [84, 22],
    [81, 37],
    [84, 50],
    [92, 62],
    [89, 73],
    [77, 81],
    [69, 93],
    [51, 98],
    [24, 91],
    [18, 81],
    [7, 73],
    [3, 44],
    [8, 18],
    [18, 8],
    [28, 7],
    [38, 13]
];

const boatHitbox = [
    [0, -34],
    [11, -20],
    [13, 18],
    [7, 28],
    [-7, 28],
    [-13, 18],
    [-11, -20]
];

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

    velocityX: 0,
    velocityY: 0,

    targetX: 300,
    targetY: 300,
    moving: false,

    acceleration: 100,
    maxSpeed: 160,
    friction: 0.8,
    braking: 180,

    minTurnSpeed: 0.2,
    maxTurnSpeed: 2.5,

    turnVelocity: 0,
    turnAcceleration: 5,
    turnFriction: 2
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

        // drawIslandPoints(ctx);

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

        drawBoat(ctx, boat.x - scrollX, boat.y - scrollY, boat.angle + Math.PI / 2);
        // const colliding = checkIslandCollision();

        // drawBoatHitbox(ctx, colliding);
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
    const delta = dt / 1000;

    const oldAngle = boat.angle;

    const speed = Math.hypot(boat.velocityX, boat.velocityY);
    const speedFactor = Math.min(speed / boat.maxSpeed, 1);

    const minTurnFactor = 0.4;

    const currentTurnSpeed =
        boat.minTurnSpeed +
        speedFactor * (boat.maxTurnSpeed - boat.minTurnSpeed) * (1 - minTurnFactor);

    // Prüfen, ob WASD verwendet wird
    const keyboardActive =
        boatKeys.w || boatKeys.a || boatKeys.s || boatKeys.d;

    // Maussteuerung
    if (!keyboardActive && boat.moving) {
        boat.turnVelocity = 0;
        const dx = boat.targetX - boat.x;
        const dy = boat.targetY - boat.y;
        const distance = Math.hypot(dx, dy);

        if (distance < 15) {
            boat.moving = false;
        } else {
            const targetAngle = Math.atan2(dy, dx);

            let angleDifference = targetAngle - boat.angle;

            // Kürzesten Drehweg bestimmen
            angleDifference = Math.atan2(
                Math.sin(angleDifference),
                Math.cos(angleDifference)
            );
            if (checkIslandCollision()) {
                boat.angle = oldAngle;
            }
            boat.angle += Math.max(
                -currentTurnSpeed * delta,
                Math.min(angleDifference, currentTurnSpeed * delta)
            );

            // Nur beschleunigen, wenn das Boot ungefähr zum Ziel zeigt
            if (Math.abs(angleDifference) < Math.PI / 3) {
                boat.velocityX +=
                    Math.cos(boat.angle) * boat.acceleration * delta;
                boat.velocityY +=
                    Math.sin(boat.angle) * boat.acceleration * delta;
            }
        }
    }

    // WASD-Steuerung
    else {
        if (boatKeys.a) {
            boat.turnVelocity -= boat.turnAcceleration * delta;
        }

        if (boatKeys.d) {
            boat.turnVelocity += boat.turnAcceleration * delta;
        }

        // Maximale Drehgeschwindigkeit begrenzen
        boat.turnVelocity = Math.max(
            -currentTurnSpeed,
            Math.min(boat.turnVelocity, currentTurnSpeed)
        );

        // Drehreibung
        if (!boatKeys.a && !boatKeys.d) {
            boat.turnVelocity *= Math.exp(-boat.turnFriction * delta);
        }

        // Rotation anwenden
        boat.angle += boat.turnVelocity * delta;

        // Prüfen, ob die Drehung eine Kollision verursacht
        if (checkIslandCollision()) {
            boat.angle = oldAngle;
            boat.turnVelocity = 0;
        }

        if (boatKeys.w) {
            boat.velocityX +=
                Math.cos(boat.angle) * boat.acceleration * delta;
            boat.velocityY +=
                Math.sin(boat.angle) * boat.acceleration * delta;
        }
    }

    // Geschwindigkeit begrenzen
    const newSpeed = Math.hypot(boat.velocityX, boat.velocityY);

    if (newSpeed > boat.maxSpeed) {
        boat.velocityX = boat.velocityX / newSpeed * boat.maxSpeed;
        boat.velocityY = boat.velocityY / newSpeed * boat.maxSpeed;
    }

    // Bremsen mit S
    if (boatKeys.s) {
        const speed = Math.hypot(boat.velocityX, boat.velocityY);

        if (speed > 0) {
            const reduction = Math.min(speed, boat.braking * delta);

            boat.velocityX -= boat.velocityX / speed * reduction;
            boat.velocityY -= boat.velocityY / speed * reduction;
        }
    }

    // Natürliche Reibung
    const frictionFactor = Math.exp(-boat.friction * delta);

    boat.velocityX *= frictionFactor;
    boat.velocityY *= frictionFactor;


    // Position aktualisieren
    const oldX = boat.x;
    const oldY = boat.y;

    // Neue Position berechnen
    const nextX = boat.x + boat.velocityX * delta;
    const nextY = boat.y + boat.velocityY * delta;

    // Neue Position testweise übernehmen
    boat.x = nextX;
    boat.y = nextY;

    // Kollision prüfen
    if (checkIslandCollision()) {
        boat.x = oldX;
        boat.y = oldY;

        slideAlongIsland();
    }
}

function spawnBoat() {
    const rect = harborElement.getBoundingClientRect();

    boat.x = rect.left + scrollX + rect.width;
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



// function updateBoat(dt) {
//     let dx = 0;
//     let dy = 0;

//     if (boatKeys.w) dy -= 1;
//     if (boatKeys.s) dy += 1;
//     if (boatKeys.a) dx -= 1;
//     if (boatKeys.d) dx += 1;

//     // WASD-Steuerung
//     if (dx !== 0 || dy !== 0) {
//         const length = Math.sqrt(dx * dx + dy * dy);

//         dx /= length;
//         dy /= length;

//         boat.angle = Math.atan2(dx, -dy);

//         const movement = boat.speed * (dt / 1000);

//         boat.x += dx * movement;
//         boat.y += dy * movement;

//         return;
//     }


//     if (!boat.moving) return;

//     dx = boat.targetX - boat.x;
//     dy = boat.targetY - boat.y;

//     const distance = Math.sqrt(dx * dx + dy * dy);

//     if (distance < 3) {
//         boat.x = boat.targetX;
//         boat.y = boat.targetY;
//         boat.moving = false;
//         return;
//     }

//     boat.angle = Math.atan2(dx, -dy);

//     const movement = boat.speed * (dt / 1000);

//     const step = Math.min(movement, distance);

//     boat.x += (dx / distance) * step;
//     boat.y += (dy / distance) * step;
// }

function getIslandPolygon(island) {

    const rect = island.element.getBoundingClientRect();

    const width =
        (rect.width * island.widthScale) + island.widthOffset;

    const height =
        (rect.height * island.heightScale) + island.heightOffset;

    const centerX = rect.left + rect.width * island.centerX;
    const centerY = rect.top + rect.height * island.centerY;

    const left = centerX - width / 2 + scrollX;
    const top = centerY - height / 2 + scrollY;

    return island.shape.map(([x, y]) => ({
        x: left + width * x / 100,
        y: top + height * y / 100
    }));
}

function getBoatPolygon() {
    const angle = boat.angle + Math.PI / 2;

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    return boatHitbox.map(([px, py]) => ({
        x: boat.x + px * cos - py * sin,
        y: boat.y + px * sin + py * cos
    }));
}

function drawIslandPoints(ctx) {
    for (const island of islands) {


        const points = getIslandPolygon(island);

        ctx.save();

        points.forEach((point, index) => {
            const x = point.x - scrollX;
            const y = point.y - scrollY;

            // Eckpunkt
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fillStyle = "red";
            ctx.fill();

            // Nummer des Punktes
            ctx.fillStyle = "white";
            ctx.font = "12px Arial";
            ctx.fillText(index, x + 8, y - 8);
        });

        ctx.restore();
    }
}
function drawBoatHitbox(ctx, colliding = false) {
    const points = getBoatPolygon();

    ctx.save();
    ctx.beginPath();

    points.forEach((point, index) => {
        const x = point.x - scrollX;
        const y = point.y - scrollY;

        if (index === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });

    ctx.closePath();
    ctx.strokeStyle = colliding ? "orange" : "red";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
}

function pointInPolygon(point, polygon) {
    let inside = false;

    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i];
        const b = polygon[j];

        const intersects =
            (a.y > point.y) !== (b.y > point.y) &&
            point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x;

        if (intersects) {
            inside = !inside;
        }
    }

    return inside;
}

function lineSegmentsIntersect(a, b, c, d) {
    function orientation(p, q, r) {
        return (q.x - p.x) * (r.y - p.y) -
            (q.y - p.y) * (r.x - p.x);
    }

    const o1 = orientation(a, b, c);
    const o2 = orientation(a, b, d);
    const o3 = orientation(c, d, a);
    const o4 = orientation(c, d, b);

    return (
        ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) &&
        ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))
    );
}

function checkIslandCollision() {
    const ship = getBoatPolygon();

    for (const island of islands) {
        const islandPolygon = getIslandPolygon(island);

        // Schiffspunkte innerhalb der Insel?
        for (const point of ship) {
            if (pointInPolygon(point, islandPolygon)) {
                return true;
            }
        }

        // Überschneiden sich Schiffskanten und Inselkanten?
        for (let i = 0; i < ship.length; i++) {
            const a = ship[i];
            const b = ship[(i + 1) % ship.length];

            for (let j = 0; j < islandPolygon.length; j++) {
                const c = islandPolygon[j];
                const d = islandPolygon[(j + 1) % islandPolygon.length];

                if (lineSegmentsIntersect(a, b, c, d)) {
                    return true;
                }
            }
        }
    }

    return false;
}

function getClosestIslandEdge(point, polygon) {
    let closestPoint = null;
    let minDistance = Infinity;

    for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i];
        const b = polygon[(i + 1) % polygon.length];

        const dx = b.x - a.x;
        const dy = b.y - a.y;

        const lengthSquared = dx * dx + dy * dy;

        let t = (
            (point.x - a.x) * dx +
            (point.y - a.y) * dy
        ) / lengthSquared;

        t = Math.max(0, Math.min(1, t));

        const closestX = a.x + t * dx;
        const closestY = a.y + t * dy;

        const distance = Math.hypot(
            point.x - closestX,
            point.y - closestY
        );

        if (distance < minDistance) {
            minDistance = distance;
            closestPoint = {
                x: closestX,
                y: closestY,
                edgeX: dx,
                edgeY: dy
            };
        }
    }

    return closestPoint;
}
function slideAlongIsland() {
    const ship = getBoatPolygon();

    let collisionPoint = null;
    let minDistance = Infinity;

    // Nächstgelegene Küstenkante aller Inseln suchen
    for (const island of islands) {
        const islandPolygon = getIslandPolygon(island);

        for (const point of ship) {
            const closest = getClosestIslandEdge(point, islandPolygon);

            const distance = Math.hypot(
                point.x - closest.x,
                point.y - closest.y
            );

            if (distance < minDistance) {
                minDistance = distance;

                collisionPoint = {
                    ...closest,
                    shipX: point.x,
                    shipY: point.y
                };
            }
        }
    }

    if (!collisionPoint) return;

    const edgeLength = Math.hypot(
        collisionPoint.edgeX,
        collisionPoint.edgeY
    );

    const tangentX = collisionPoint.edgeX / edgeLength;
    const tangentY = collisionPoint.edgeY / edgeLength;

    // Richtung weg von der Küste
    let normalX = collisionPoint.shipX - collisionPoint.x;
    let normalY = collisionPoint.shipY - collisionPoint.y;

    const normalLength = Math.hypot(normalX, normalY);

    if (normalLength === 0) return;

    normalX /= normalLength;
    normalY /= normalLength;

    // Ursprüngliche Aufprallgeschwindigkeit
    const normalSpeed =
        boat.velocityX * normalX +
        boat.velocityY * normalY;

    const impactSpeed = Math.max(0, -normalSpeed);

    // Geschwindigkeit entlang der Küste
    const tangentSpeed =
        boat.velocityX * tangentX +
        boat.velocityY * tangentY;

    boat.velocityX = tangentX * tangentSpeed;
    boat.velocityY = tangentY * tangentSpeed;

    // Rückstoß
    const pushStrength = impactSpeed * 0.5;

    boat.velocityX += normalX * pushStrength;
    boat.velocityY += normalY * pushStrength;
}