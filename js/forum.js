import { supabase } from "./supabase.js";

const listEl = document.getElementById("forum-list");
const messageEl = document.getElementById("forum-message");
const countEl = document.getElementById("forum-count");
const newPostBtn = document.getElementById("new-post-button");
const newPostPanel = document.getElementById("new-post-panel");
const newPostForm = document.getElementById("new-post-form");
const postErrorEl = document.getElementById("post-error");
const cancelNewBtn = document.getElementById("cancel-new-post");

const DEFAULT_HEAD = "https://minotar.net/avatar/296d434fe7814d449b66469eab9d9bfe/80";

let currentUser = null;
let currentRole = "member";
let currentMuted = false;
let currentBanned = false;

function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function isMod() { return currentRole === "mod" || currentRole === "admin"; }

async function fetchAuthors(authorIds) {
    const unique = [...new Set(authorIds)];
    if (unique.length === 0) return {};
    const { data, error } = await supabase
        .from("profiles")
        .select("user_id, minecraft_username, minecraft_uuid, minecraft_verified_at, role")
        .in("user_id", unique);
    if (error) { console.error("Author fetch error:", error); return {}; }
    const map = {};
    for (const p of data || []) map[p.user_id] = p;
    return map;
}

function authorDisplay(authorMap, userId) {
    const p = authorMap[userId];
    const verified = Boolean(p?.minecraft_verified_at && p?.minecraft_uuid);
    const name = p?.minecraft_username || "Unknown";

    // Verified → UUID. Unverified → username. No name → default fallback.
    let head;
    if (verified) {
        head = `https://minotar.net/avatar/${encodeURIComponent(p.minecraft_uuid)}/40`;
    } else if (p?.minecraft_username) {
        head = `https://minotar.net/avatar/${encodeURIComponent(p.minecraft_username)}/40`;
    } else {
        head = DEFAULT_HEAD;
    }

    return {
        name,
        head,
        role: p?.role || "member",
    };
}

const ROLE_ICONS = {
    member: "assets/images/roles/member.png",
    vip: "assets/images/roles/vip.png",
    mod: "assets/images/roles/mod.png",
    admin: "assets/images/roles/admin.png",
};

function roleIcon(role) {
    const img = document.createElement("img");
    img.className = "role-icon";
    img.src = ROLE_ICONS[role] || ROLE_ICONS.member;
    img.alt = role;
    img.title = role.charAt(0).toUpperCase() + role.slice(1);
    return img;
}

async function loadPosts() {
    messageEl.textContent = "Loading posts...";
    listEl.innerHTML = "";

    const { data, error } = await supabase
        .from("forum_posts")
        .select("id, author_id, title, created_at")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Posts fetch error:", error);
        messageEl.textContent = "Couldn't load posts.";
        return;
    }

    if (!data || data.length === 0) {
        messageEl.textContent = "No posts yet. Be the first to post!";
        countEl.textContent = "";
        return;
    }

    messageEl.textContent = "";
    countEl.textContent = `${data.length} post${data.length === 1 ? "" : "s"}`;

    const authorMap = await fetchAuthors(data.map(p => p.author_id));

    for (const post of data) {
        const author = authorDisplay(authorMap, post.author_id);

        const card = document.createElement("div");
        card.className = "forum-post-card";

        const link = document.createElement("a");
        link.className = "forum-post-link";
        link.href = `forum-post.html?id=${post.id}`;

        const head = document.createElement("img");
        head.className = "forum-author-head";
        head.src = author.head;
        head.alt = author.name;

        const body = document.createElement("div");
        body.className = "forum-post-body";

        const titleRow = document.createElement("div");
        titleRow.className = "forum-title-row";

        const title = document.createElement("h3");
        title.className = "forum-post-title";
        title.textContent = post.title;

        titleRow.appendChild(title);
        titleRow.appendChild(roleIcon(author.role));

        const meta = document.createElement("p");
        meta.className = "forum-post-meta";
        meta.textContent = `by ${author.name} • ${formatDate(post.created_at)}`;

        body.appendChild(titleRow);
        body.appendChild(meta);
        link.appendChild(head);
        link.appendChild(body);
        card.appendChild(link);

        const canDelete = (currentUser && currentUser.id === post.author_id) || isMod();
        if (canDelete) {
            const actions = document.createElement("div");
            actions.className = "forum-post-actions";

            const delBtn = document.createElement("button");
            delBtn.className = "forum-action-delete";
            delBtn.textContent = "Delete";
            delBtn.addEventListener("click", async (e) => {
                e.preventDefault();
                if (!confirm("Delete this post and all its replies?")) return;
                const { error } = await supabase.from("forum_posts").delete().eq("id", post.id);
                if (error) { alert("Couldn't delete: " + error.message); return; }
                await loadPosts();
            });

            actions.appendChild(delBtn);
            card.appendChild(actions);
        }

        listEl.appendChild(card);
    }
}

async function setupNewPost() {
    const { data: { user } } = await supabase.auth.getUser();
    currentUser = user;

    if (user) {
        const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("user_id", user.id)
            .maybeSingle();
        currentRole = profile?.role || "member";

        const { data: muted } = await supabase.rpc("is_user_muted", { uid: user.id });
        currentMuted = Boolean(muted);

        const { data: banned } = await supabase.rpc("is_user_banned", { uid: user.id });
        currentBanned = Boolean(banned);
    }

    if (!user) {
        newPostBtn.disabled = true;
        newPostBtn.textContent = "Log in to post";
        newPostBtn.title = "You need to be logged in to create a post.";
        return;
    }

    if (currentBanned) {
        newPostBtn.disabled = true;
        newPostBtn.textContent = "You are banned";
        newPostBtn.title = "You cannot post while banned.";
        return;
    }

    if (currentMuted) {
        newPostBtn.disabled = true;
        newPostBtn.textContent = "You are muted";
        newPostBtn.title = "You cannot post while muted.";
        return;
    }

    newPostBtn.disabled = false;

    newPostBtn.addEventListener("click", () => {
        newPostPanel.hidden = false;
        document.getElementById("post-title").focus();
    });

    cancelNewBtn.addEventListener("click", () => {
        newPostPanel.hidden = true;
        newPostForm.reset();
        postErrorEl.textContent = "";
    });

    newPostForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        postErrorEl.textContent = "";
        const title = document.getElementById("post-title").value.trim();
        const body = document.getElementById("post-body").value.trim();

        if (title.length < 3) { postErrorEl.textContent = "Title must be at least 3 characters."; return; }
        if (body.length < 1) { postErrorEl.textContent = "Body cannot be empty."; return; }

        const { data, error } = await supabase
            .from("forum_posts")
            .insert({ author_id: user.id, title, body })
            .select("id")
            .single();

        if (error) {
            console.error("Create post error:", error);
            postErrorEl.textContent = "Couldn't create post: " + error.message;
            return;
        }
        window.location.href = `forum-post.html?id=${data.id}`;
    });
}

async function start() {
    await setupNewPost();
    await loadPosts();
}

start();