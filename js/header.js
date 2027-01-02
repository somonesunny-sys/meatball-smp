import { supabase } from "./supabase.js";

const SERVER_ADDRESS = "wap-bacterial.tun.ply.gg";

// ---------- 1. Copy .acct from index.html if missing on this page ----------
async function ensureAcctBlock() {
    if (document.getElementById("acct-auth")) return;

    try {
        const res = await fetch("index.html", { cache: "no-store" });
        if (!res.ok) throw new Error("index.html fetch failed");
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        const template = doc.getElementById("acct-template");
        if (!template) return;

        const titleBar = document.querySelector(".title-bar");
        if (!titleBar) return;

        const oldAcct = titleBar.querySelector(".acct");
        if (oldAcct) oldAcct.remove();

        const clone = template.cloneNode(true);
        clone.id = "acct";
        titleBar.appendChild(clone);
    } catch (err) {
        console.error("[header.js] Could not inject .acct block:", err);
    }
}

// ---------- 2. Auth state ----------
const acctAuth = () => document.getElementById("acct-auth");
const acctUser = () => document.getElementById("acct-user");
const acctHead = () => document.getElementById("acct-head");
const acctUsername = () => document.getElementById("acct-username");

async function updateHeader() {
    const authEl = acctAuth();
    const userEl = acctUser();
    if (!authEl || !userEl) return;

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        authEl.hidden = false;
        userEl.hidden = true;
        return;
    }

    authEl.hidden = true;
    userEl.hidden = false;

    const { data: profile } = await supabase
        .from("profiles")
        .select("minecraft_username, minecraft_uuid, minecraft_verified_at")
        .eq("user_id", user.id)
        .maybeSingle();

    const isVerified = Boolean(
        profile?.minecraft_verified_at && profile?.minecraft_uuid
    );

    const username =
        (isVerified && profile.minecraft_username) ||
        user.user_metadata?.minecraft_username ||
        "Player";

    acctUsername().textContent = username;

    acctHead().src = isVerified
        ? `https://minotar.net/avatar/${encodeURIComponent(profile.minecraft_uuid)}/40`
        : "assets/images/default-head.png";
    acctHead().alt = username;
}

// ---------- 3. Server status (via mcstatus.io) ----------
async function updatePlayerCount() {
    const countEl = document.querySelector(".acct-count");
    const dotEl = document.querySelector(".acct .dot");
    if (!countEl) return;

    try {
        const res = await fetch(
            `https://api.mcstatus.io/v2/status/java/${encodeURIComponent(SERVER_ADDRESS)}`
        );
        const data = await res.json();

        if (data.online) {
            const online = data.players?.online ?? 0;
            const max = data.players?.max ?? 0;
            countEl.textContent = `${online}/${max} players online`;
            if (dotEl) dotEl.style.background = "#3c3";
        } else {
            countEl.textContent = "Server offline";
            if (dotEl) dotEl.style.background = "#c33";
        }
    } catch (err) {
        console.error("[header.js] mcstatus error:", err);
        countEl.textContent = "Server status unknown";
        if (dotEl) dotEl.style.background = "#888";
    }
}

// ---------- 4. Burger menu ----------
const menuButton = document.querySelector(".Menu-Button");
const menuItem = document.querySelector(".Menu-Item");
let dropdown = null;

function closeMenu() { if (dropdown) dropdown.hidden = true; }
function openMenu() { if (dropdown) dropdown.hidden = false; }

async function buildMenu() {
    if (!menuButton || !menuItem) return;

    if (dropdown && dropdown.parentNode) dropdown.remove();

    dropdown = document.createElement("div");
    dropdown.className = "menu-dropdown";
    dropdown.hidden = true;

    const { data: { user } } = await supabase.auth.getUser();

    const items = user
        ? [
            { label: "Profile", href: "Profile.html" },
            { label: "Settings", href: "Profile.html" },
            { label: "Log out", action: "logout" },
        ]
        : [
            { label: "Log in", href: "login.html" },
            { label: "Register", href: "register.html" },
        ];

    for (const item of items) {
        const el = document.createElement("a");
        el.className = "menu-entry";
        el.textContent = item.label;

        if (item.href) {
            el.href = item.href;
            el.addEventListener("click", () => closeMenu());
        } else if (item.action === "logout") {
            el.href = "#";
            el.addEventListener("click", async (e) => {
                e.preventDefault();
                closeMenu();
                await supabase.auth.signOut();
                window.location.href = "index.html";
            });
        }
        dropdown.appendChild(el);
    }

    menuItem.appendChild(dropdown);
}

// ---------- 5. Boot ----------
async function start() {
    await ensureAcctBlock();

    if (menuButton) {
        menuButton.addEventListener("click", (e) => {
            e.stopPropagation();
            if (dropdown) dropdown.hidden ? openMenu() : closeMenu();
        });
    }
    document.addEventListener("click", (e) => {
        if (menuItem && !menuItem.contains(e.target)) closeMenu();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeMenu();
    });

    await updateHeader();
    await updatePlayerCount();
    await buildMenu();

    setInterval(updatePlayerCount, 60 * 1000);

    supabase.auth.onAuthStateChange(() => {
        updateHeader();
        buildMenu();
    });
}

start();