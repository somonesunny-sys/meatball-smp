import { supabase } from "./supabase.js";

const headEl = document.getElementById("player-head");
const nameEl = document.getElementById("player-name");
const badgeEl = document.getElementById("player-badge");
const usernameEl = document.getElementById("player-username");
const joinedEl = document.getElementById("player-joined");
const messageEl = document.getElementById("player-message");

const DEFAULT_HEAD = "https://minotar.net/avatar/296d434fe7814d449b66469eab9d9bfe/80";

let targetUserId = null;
let currentUser = null;
let currentRole = "member";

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

function showNotFound(text) {
    nameEl.textContent = "Player not found";
    usernameEl.textContent = "—";
    joinedEl.textContent = "—";
    badgeEl.textContent = "";
    headEl.src = DEFAULT_HEAD;
    messageEl.textContent = text;
}

function isAdmin() { return currentRole === "admin"; }

async function loadCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    currentUser = user;

    if (user) {
        const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("user_id", user.id)
            .maybeSingle();
        currentRole = profile?.role || "member";
    }
}

async function loadPlayer() {
    const params = new URLSearchParams(window.location.search);
    const uuid = params.get("uuid");
    const user = params.get("user");

    if (!uuid && !user) {
        showNotFound("No player was specified. Open this page from the Players list.");
        return;
    }

    messageEl.textContent = "Loading player...";

    let query = supabase
        .from("profiles")
        .select("user_id, minecraft_username, minecraft_uuid, minecraft_verified_at, created_at, role");

    if (uuid) {
        const cleanUuid = uuid.replace(/-/g, "").trim();
        query = query.or(`minecraft_uuid.eq.${cleanUuid},minecraft_uuid.eq.${formatUuid(cleanUuid)}`);
    } else {
        query = query.eq("user_id", user);
    }

    const { data, error } = await query.maybeSingle();

    if (error) {
        console.error("Failed to load player:", error);
        messageEl.textContent = "Couldn't load player. Please try again later.";
        return;
    }

    if (!data) {
        showNotFound("This player isn't in the list.");
        return;
    }

    targetUserId = data.user_id;

    const isVerified = Boolean(data.minecraft_verified_at && data.minecraft_uuid);

    nameEl.textContent = data.minecraft_username || "Unknown";
    usernameEl.textContent = data.minecraft_username || "Unknown";

    if (isVerified) {
        badgeEl.textContent = "✔ Verified";
        badgeEl.classList.add("verified");
    } else {
        badgeEl.textContent = "Unverified";
    }

    headEl.alt = data.minecraft_username || "Unknown";
    if (isVerified) {
        headEl.src = `https://minotar.net/avatar/${encodeURIComponent(formatUuid(data.minecraft_uuid))}/80`;
    } else if (data.minecraft_username) {
        headEl.src = `https://minotar.net/avatar/${encodeURIComponent(data.minecraft_username)}/80`;
    } else {
        headEl.src = DEFAULT_HEAD;
    }

    if (data.created_at) {
        const d = new Date(data.created_at);
        joinedEl.textContent = d.toLocaleDateString(undefined, {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    } else {
        joinedEl.textContent = "—";
    }

    messageEl.textContent = "";

    await showModerationStatus();
    if (isAdmin()) buildAdminControls();
}

async function showModerationStatus() {
    if (!targetUserId) return;

    const { data: mutes } = await supabase
        .from("user_moderation")
        .select("reason, expires_at, created_at")
        .eq("user_id", targetUserId)
        .eq("action", "mute")
        .order("created_at", { ascending: false })
        .limit(5);

    let activeMute = null;
    const now = Date.now();
    for (const m of mutes || []) {
        if (m.expires_at === null || new Date(m.expires_at).getTime() > now) {
            activeMute = m;
            break;
        }
    }

    const { data: bans } = await supabase
        .from("user_bans")
        .select("reason, banned_at")
        .eq("user_id", targetUserId)
        .eq("active", true)
        .limit(1);

    const activeBan = bans && bans.length > 0 ? bans[0] : null;

    let statusBox = document.getElementById("moderation-status");
    if (!statusBox) {
        const content = document.querySelector(".profile-content");
        statusBox = document.createElement("div");
        statusBox.id = "moderation-status";
        statusBox.className = "moderation-status";
        content.appendChild(statusBox);
    }
    statusBox.innerHTML = "";

    if (activeBan) {
        const banner = document.createElement("div");
        banner.className = "mod-banner mod-banner-ban";
        banner.textContent = `⛔ BANNED — ${activeBan.reason} (${new Date(activeBan.banned_at).toLocaleDateString()})`;
        statusBox.appendChild(banner);
    }

    if (activeMute) {
        const banner = document.createElement("div");
        banner.className = "mod-banner mod-banner-mute";
        const until = activeMute.expires_at
            ? new Date(activeMute.expires_at).toLocaleString()
            : "permanent";
        banner.textContent = `🔇 MUTED — ${activeMute.reason} (until ${until})`;
        statusBox.appendChild(banner);
    }
}

function buildAdminControls() {
    if (!targetUserId || !isAdmin()) return;

    const content = document.querySelector(".profile-content");
    if (!content) return;

    let box = document.getElementById("admin-ban-box");
    if (!box) {
        box = document.createElement("div");
        box.id = "admin-ban-box";
        box.className = "admin-ban-box";
        content.appendChild(box);
    }
    box.innerHTML = "";

    (async () => {
        const { data: existingBan } = await supabase
            .from("user_bans")
            .select("id, reason")
            .eq("user_id", targetUserId)
            .eq("active", true)
            .maybeSingle();

        if (existingBan) {
            const info = document.createElement("p");
            info.className = "tip";
            info.textContent = `Currently banned: ${existingBan.reason}`;

            const unbanBtn = document.createElement("button");
            unbanBtn.className = "mod-action";
            unbanBtn.textContent = "Unban this player";
            unbanBtn.addEventListener("click", async () => {
                if (!confirm("Unban this user?")) return;
                const { error } = await supabase
                    .from("user_bans")
                    .update({ active: false })
                    .eq("id", existingBan.id);
                if (error) { alert("Couldn't unban: " + error.message); return; }
                alert("User unbanned.");
                location.reload();
            });

            box.appendChild(info);
            box.appendChild(unbanBtn);
        } else {
            const banBtn = document.createElement("button");
            banBtn.className = "mod-action mod-ban-btn";
            banBtn.textContent = "Ban this player";
            banBtn.addEventListener("click", async () => {
                const reason = prompt("Ban reason:");
                if (!reason) return;
                const { error } = await supabase.from("user_bans").insert({
                    user_id: targetUserId,
                    reason,
                    banned_by: currentUser.id,
                    active: true,
                });
                if (error) { alert("Couldn't ban: " + error.message); return; }
                alert("User banned.");
                location.reload();
            });
            box.appendChild(banBtn);
        }
    })();
}

async function start() {
    await loadCurrentUser();
    await loadPlayer();
}

start();