const musicFolder = "assets/audio/music/";
const tracks = (typeof musicFiles === "undefined" ? [] : musicFiles)
    .map(name => musicFolder + name);

const audio = new Audio();
audio.volume = 0.3;

function loadSaved() {
    try {
        return JSON.parse(localStorage.getItem("music") || "{}");
    } catch (e) {
        return {};
    }
}

function save() {
    try {
        localStorage.setItem("music", JSON.stringify({ muted }));
    } catch (e) {}
}

const saved = loadSaved();
let muted = saved.muted === true;
let current = -1;
let failures = 0;

function pickTrack() {
    if (tracks.length === 0) {
        return;
    }
    let next;
    do {
        next = Math.floor(Math.random() * tracks.length);
    } while (next === current && tracks.length > 1);
    current = next;
    audio.src = encodeURI(tracks[current]);
}

function play() {
    if (!muted && tracks.length > 0) {
        audio.play().catch(() => {});
    }
}

audio.addEventListener("playing", () => {
    failures = 0;
});

audio.addEventListener("ended", () => {
    pickTrack();
    play();
});

audio.addEventListener("error", () => {
    console.error("Music failed to load:", audio.src);
    failures++;
    if (failures < tracks.length) {
        pickTrack();
        play();
    }
});

const button = document.createElement("button");
button.className = "music-btn";

const icon = document.createElement("img");
icon.alt = "Music";
button.appendChild(icon);
document.body.appendChild(button);

function updateIcon() {
    icon.src = muted
        ? "assets/images/music_off.png"
        : "assets/images/music_on.png";
}

function tryPlay() {
    if (muted || tracks.length === 0) {
        return;
    }
    audio.play().catch(() => {
        document.addEventListener("pointerdown", play, { once: true });
        document.addEventListener("keydown", play, { once: true });
    });
}

button.addEventListener("click", () => {
    muted = !muted;
    updateIcon();
    if (muted) {
        audio.pause();
    } else {
        play();
    }
    save();
});

if (!document.querySelector('a[href="credits.html"]')) {
    const footer = document.createElement("p");
    footer.className = "info";
    footer.innerHTML = '• 2026 Meatball SMP • Not affiliated with Mojang AB - Music by Kevin MacLeod • <a href="credits.html">Music credits</a>';
    document.body.appendChild(footer);
}

pickTrack();
updateIcon();
tryPlay();