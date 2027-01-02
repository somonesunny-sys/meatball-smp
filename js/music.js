const musicFolder = "assets/audio/music/";
const tracks = (typeof musicFiles === "undefined" ? [] : musicFiles)
    .map(name => musicFolder + name);

const audio = new Audio();

function loadSaved() {
    try {
        return JSON.parse(localStorage.getItem("music") || "{}") || {};
    } catch (e) {
        return {};
    }
}

const saved = loadSaved();
let volume = typeof saved.volume === "number" ? saved.volume : 0.3;
let previous = saved.previous > 0 ? saved.previous : 0.3;
let muted = saved.muted === true;
let current = -1;
let failures = 0;

function save() {
    try {
        localStorage.setItem("music", JSON.stringify({ muted, volume, previous }));
    } catch (e) {}
}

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

const control = document.createElement("div");
control.className = "music-control";

const toggle = document.createElement("button");
toggle.type = "button";
toggle.className = "music-icon";
toggle.setAttribute("aria-label", "Mute or unmute music");

const icon = document.createElement("img");
icon.alt = "";
toggle.appendChild(icon);

const slider = document.createElement("input");
slider.type = "range";
slider.min = "0";
slider.max = "100";
slider.className = "music-slider";
slider.setAttribute("aria-label", "Music volume");

control.append(toggle, slider);
document.body.appendChild(control);

function update() {
    const level = muted ? 0 : volume;
    audio.volume = level;
    slider.value = Math.round(level * 100);
    let image = "volume_high";
    if (level === 0) {
        image = "volume_off";
    } else if (level <= 0.33) {
        image = "volume_low";
    } else if (level <= 0.66) {
        image = "volume_mid";
    }
    icon.src = "assets/images/" + image + ".png";
}

toggle.addEventListener("click", () => {
    if (muted || volume === 0) {
        muted = false;
        volume = previous;
        play();
    } else {
        previous = volume;
        muted = true;
        audio.pause();
    }
    update();
    save();
});

slider.addEventListener("input", () => {
    volume = slider.value / 100;
    muted = volume === 0;
    update();
    if (muted) {
        audio.pause();
    } else if (audio.paused) {
        play();
    }
    save();
});

slider.addEventListener("change", () => {
    if (volume > 0) {
        previous = volume;
        save();
    }
});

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

if (!document.querySelector('a[href="credits.html"]')) {
    const footer = document.createElement("p");
    footer.className = "info";
    footer.innerHTML = '• 2026 Meatball SMP • Not affiliated with Mojang AB • Music by Kevin MacLeod • <a href="credits.html">Music credits</a> •';
    document.body.appendChild(footer);
}

pickTrack();
update();

if (!muted && tracks.length > 0) {
    audio.play().catch(() => {
        document.addEventListener("pointerdown", play, { once: true });
        document.addEventListener("keydown", play, { once: true });
    });
}