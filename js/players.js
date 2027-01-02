import { supabase } from "./supabase.js";

const listEl = document.getElementById("player-list");
const searchEl = document.getElementById("search-input");
const messageEl = document.getElementById("players-message");

let allPlayers = [];

function formatUuid(uuid) {
    if (!uuid) return "";
    const clean = String(uuid).replace(/-/g, "").trim();
    if (clean.length !== 32) return String(uuid);
    return (
        clean.slice(0, 8) + "-" +
        clean.slice(8, 12) + "-" +
        clean.slice(12, 16) + "-" +
        clean.slice(16, 20) + "-" +
        clean.slice(20)
    );
}

function createPlayerCard(player) {
    const card = document.createElement("div");
    card.className = "player";

    const picture = document.createElement("div");
    picture.className = "player-picture";

    const img = document.createElement("img");
    img.className = "head";
    img.alt = player.minecraft_username;
    img.src = `https://minotar.net/avatar/${encodeURIComponent(formatUuid(player.minecraft_uuid))}/80`;
    img.width = 80;
    img.height = 80;
    img.loading = "lazy";
    img.onerror = () => {
        img.onerror = null;
        img.src = "assets/images/default-head.png";
    };

    const userWrap = document.createElement("div");
    userWrap.className = "player-user";

    const user = document.createElement("p");
    user.className = "user";
    user.textContent = player.minecraft_username;

    const viewLink = document.createElement("a");
    viewLink.className = "view-button";
    viewLink.href = `player.html?uuid=${encodeURIComponent(player.minecraft_uuid)}`;
    viewLink.textContent = "View Profile";

    userWrap.appendChild(user);
    picture.appendChild(img);
    picture.appendChild(userWrap);
    card.appendChild(picture);
    card.appendChild(viewLink);

    return card;
}

function render(players) {
    listEl.innerHTML = "";

    if (players.length === 0) {
        messageEl.textContent = "No players match your search.";
        return;
    }

    messageEl.textContent = "";

    for (const player of players) {
        listEl.appendChild(createPlayerCard(player));
    }
}

async function loadPlayers() {
    messageEl.textContent = "Loading players...";

    const { data, error } = await supabase
        .from("profiles")
        .select("minecraft_username, minecraft_uuid, created_at")
        .not("minecraft_verified_at", "is", null)
        .order("minecraft_username", { ascending: true });

    if (error) {
        console.error("Failed to load players:", error);
        messageEl.textContent = "Couldn't load players. Please try again later.";
        return;
    }

    allPlayers = data || [];

    if (allPlayers.length === 0) {
        messageEl.textContent = "No verified players yet.";
        return;
    }

    render(allPlayers);
}

searchEl.addEventListener("input", () => {
    const query = searchEl.value.trim().toLowerCase();
    if (!query) {
        render(allPlayers);
        return;
    }
    const filtered = allPlayers.filter((p) =>
        p.minecraft_username.toLowerCase().includes(query)
    );
    render(filtered);
});

loadPlayers();