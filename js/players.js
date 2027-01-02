import { supabase } from "./supabase.js";

const listEl = document.getElementById("player-list");
const searchEl = document.getElementById("search-input");
const messageEl = document.getElementById("players-message");

const DEFAULT_HEAD = "https://minotar.net/avatar/296d434fe7814d449b66469eab9d9bfe/80";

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

function headFor(p) {
    if (p.minecraft_verified_at && p.minecraft_uuid) {
        return `https://minotar.net/avatar/${encodeURIComponent(formatUuid(p.minecraft_uuid))}/80`;
    }
    if (p.minecraft_username) {
        return `https://minotar.net/avatar/${encodeURIComponent(p.minecraft_username)}/80`;
    }
    return DEFAULT_HEAD;
}

function createPlayerCard(player) {
    const card = document.createElement("div");
    card.className = "player";

    const picture = document.createElement("div");
    picture.className = "player-picture";

    const img = document.createElement("img");
    img.className = "head";
    img.alt = player.minecraft_username || "Unknown";
    img.src = headFor(player);
    img.width = 80;
    img.height = 80;
    img.loading = "lazy";
    img.onerror = () => {
        img.onerror = null;
        img.src = DEFAULT_HEAD;
    };

    const userWrap = document.createElement("div");
    userWrap.className = "player-user";

    const user = document.createElement("p");
    user.className = "user";
    user.textContent = player.minecraft_username || "Unknown";

    userWrap.appendChild(user);
    picture.appendChild(img);
    picture.appendChild(userWrap);

    // Verified badge or not
    const badge = document.createElement("span");
    if (player.minecraft_verified_at && player.minecraft_uuid) {
        badge.className = "player-badge verified";
        badge.textContent = "✔ Verified";
    } else {
        badge.className = "player-badge not-verified";
        badge.textContent = "Unverified";
    }
    userWrap.appendChild(badge);

    const viewLink = document.createElement("a");
    viewLink.className = "view-button";
    // Link to profile page using UUID if verified, otherwise user_id
    const param = player.minecraft_verified_at && player.minecraft_uuid
        ? `uuid=${encodeURIComponent(player.minecraft_uuid)}`
        : `user=${encodeURIComponent(player.user_id)}`;
    viewLink.href = `player.html?${param}`;
    viewLink.textContent = "View Profile";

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
        .select("user_id, minecraft_username, minecraft_uuid, minecraft_verified_at, created_at")
        .order("minecraft_username", { ascending: true });

    if (error) {
        console.error("Failed to load players:", error);
        messageEl.textContent = "Couldn't load players. Please try again later.";
        return;
    }

    allPlayers = data || [];

    if (allPlayers.length === 0) {
        messageEl.textContent = "No players yet.";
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
        (p.minecraft_username || "").toLowerCase().includes(query)
    );
    render(filtered);
});

loadPlayers();