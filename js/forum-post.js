import { supabase } from "./supabase.js";

const postContainer = document.getElementById("post-container");
const repliesContainer = document.getElementById("replies-container");
const replyPanel = document.getElementById("reply-panel");
const replyForm = document.getElementById("reply-form");
const replyBody = document.getElementById("reply-body");
const replyError = document.getElementById("reply-error");
const postMessage = document.getElementById("post-message");

const DEFAULT_HEAD = "https://minotar.net/avatar/296d434fe7814d449b66469eab9d9bfe/80";

const params = new URLSearchParams(window.location.search);
const postId = params.get("id");

let currentUser = null;
let currentRole = "member";
let currentMuted = false;
let currentBanned = false;
let postAuthorId = null;
let postAuthorName = "Unknown";
let modPanel = null;
let modToggle = null;

function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
        year: "numeric", month: "short", day: "numeric",
        hour: "2-digit", minute: "2-digit",
    });
}

function isMod() { return currentRole === "mod" || currentRole === "admin"; }
function isAdmin() { return currentRole === "admin"; }

async function fetchAuthors(authorIds) {
    const unique = [...new Set(authorIds)];
    if (unique.length === 0) return {};
    const { data, error } = await supabase
        .from("profiles")
        .select("user_id, minecraft_username, minecraft_uuid, minecraft_verified_at, role")
        .in("user_id", unique);
    if (error) return {};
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

async function loadPost() {
    if (!postId) {
        postContainer.innerHTML = '<p class="tip">No post specified.</p>';
        return;
    }

    const { data, error } = await supabase
        .from("forum_posts")
        .select("id, author_id, title, body, created_at")
        .eq("id", postId)
        .maybeSingle();

    if (error || !data) {
        postContainer.innerHTML = '<p class="tip">Post not found.</p>';
        return;
    }

    postAuthorId = data.author_id;

    const authorMap = await fetchAuthors([data.author_id]);
    const author = authorDisplay(authorMap, data.author_id);
    postAuthorName = author.name;

    postContainer.innerHTML = "";

    const card = document.createElement("div");
    card.className = "forum-post-view";

    const head = document.createElement("img");
    head.className = "forum-author-head";
    head.src = author.head;
    head.alt = author.name;

    const body = document.createElement("div");
    body.className = "forum-post-body";

    const titleRow = document.createElement("div");
    titleRow.className = "forum-title-row";

    const title = document.createElement("h2");
    title.className = "forum-post-title-big";
    title.textContent = data.title;

    titleRow.appendChild(title);
    titleRow.appendChild(roleIcon(author.role));

    const meta = document.createElement("p");
    meta.className = "forum-post-meta";
    meta.textContent = `by ${author.name} • ${formatDate(data.created_at)}`;

    const content = document.createElement("p");
    content.className = "forum-post-content";
    content.textContent = data.body;
    content.style.whiteSpace = "pre-wrap";

    body.appendChild(titleRow);
    body.appendChild(meta);
    body.appendChild(content);

    const canEdit = (currentUser && currentUser.id === data.author_id) || isMod();
    const canDelete = (currentUser && currentUser.id === data.author_id) || isMod();

    if (canEdit || canDelete) {
        const actions = document.createElement("div");
        actions.className = "forum-post-actions";

        if (canEdit) {
            const editBtn = document.createElement("button");
            editBtn.className = "forum-action-edit";
            editBtn.textContent = "Edit";
            editBtn.addEventListener("click", () => startEditPost(data, body, content));
            actions.appendChild(editBtn);
        }

        if (canDelete) {
            const delBtn = document.createElement("button");
            delBtn.className = "forum-action-delete";
            delBtn.textContent = "Delete";
            delBtn.addEventListener("click", async () => {
                if (!confirm("Delete this post and all its replies?")) return;
                const { error } = await supabase.from("forum_posts").delete().eq("id", data.id);
                if (error) { alert("Couldn't delete: " + error.message); return; }
                window.location.href = "forum.html";
            });
            actions.appendChild(delBtn);
        }

        body.appendChild(actions);
    }

    card.appendChild(head);
    card.appendChild(body);
    postContainer.appendChild(card);

    refreshModPanel();
}

function startEditPost(post, bodyContainer, contentEl) {
    const existingActions = bodyContainer.querySelector(".forum-post-actions");
    if (existingActions) existingActions.remove();
    contentEl.style.display = "none";

    const form = document.createElement("form");
    form.className = "forum-edit-form";

    const textarea = document.createElement("textarea");
    textarea.value = post.body;
    textarea.rows = 6;
    textarea.maxLength = 10000;

    const actions = document.createElement("div");
    actions.className = "forum-form-actions";

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "submit";
    saveBtn.textContent = "Save";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "view-button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => {
        form.remove();
        contentEl.style.display = "";
    });

    actions.appendChild(saveBtn);
    actions.appendChild(cancelBtn);
    form.appendChild(textarea);
    form.appendChild(actions);

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const newBody = textarea.value.trim();
        if (newBody.length < 1) { alert("Body cannot be empty."); return; }

        const { error } = await supabase
            .from("forum_posts")
            .update({ body: newBody, updated_at: new Date().toISOString() })
            .eq("id", post.id);

        if (error) { alert("Couldn't save: " + error.message); return; }

        post.body = newBody;
        contentEl.textContent = newBody;
        contentEl.style.display = "";
        form.remove();
        await loadPost();
    });

    bodyContainer.appendChild(form);
}

async function loadReplies() {
    const { data, error } = await supabase
        .from("forum_replies")
        .select("id, author_id, body, created_at")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });

    if (error) { console.error("Replies fetch error:", error); return; }

    repliesContainer.innerHTML = "";

    if (!data || data.length === 0) {
        const empty = document.createElement("p");
        empty.className = "tip";
        empty.textContent = "No replies yet.";
        repliesContainer.appendChild(empty);
        return;
    }

    const authorMap = await fetchAuthors(data.map(r => r.author_id));

    const list = document.createElement("div");
    list.className = "forum-replies-list";

    for (const reply of data) {
        const author = authorDisplay(authorMap, reply.author_id);

        const row = document.createElement("div");
        row.className = "forum-reply";

        const head = document.createElement("img");
        head.className = "forum-author-head";
        head.src = author.head;
        head.alt = author.name;

        const body = document.createElement("div");
        body.className = "forum-post-body";

        const metaRow = document.createElement("div");
        metaRow.className = "forum-title-row";

        const meta = document.createElement("p");
        meta.className = "forum-post-meta";
        meta.textContent = `${author.name} • ${formatDate(reply.created_at)}`;

        metaRow.appendChild(meta);
        metaRow.appendChild(roleIcon(author.role));

        const text = document.createElement("p");
        text.className = "forum-reply-content";
        text.textContent = reply.body;
        text.style.whiteSpace = "pre-wrap";

        body.appendChild(metaRow);
        body.appendChild(text);

        const canDelete = (currentUser && currentUser.id === reply.author_id) || isMod();
        const canEdit = (currentUser && currentUser.id === reply.author_id) || isMod();

        if (canEdit || canDelete) {
            const actions = document.createElement("div");
            actions.className = "forum-post-actions";

            if (canEdit) {
                const editBtn = document.createElement("button");
                editBtn.className = "forum-action-edit";
                editBtn.textContent = "Edit";
                editBtn.addEventListener("click", () => startEditReply(reply, body, text));
                actions.appendChild(editBtn);
            }

            if (canDelete) {
                const delBtn = document.createElement("button");
                delBtn.className = "forum-action-delete";
                delBtn.textContent = "Delete";
                delBtn.addEventListener("click", async () => {
                    if (!confirm("Delete this reply?")) return;
                    const { error } = await supabase.from("forum_replies").delete().eq("id", reply.id);
                    if (error) { alert("Couldn't delete: " + error.message); return; }
                    await loadReplies();
                });
                actions.appendChild(delBtn);
            }

            body.appendChild(actions);
        }

        row.appendChild(head);
        row.appendChild(body);
        list.appendChild(row);
    }

    repliesContainer.appendChild(list);
}

function startEditReply(reply, bodyContainer, textEl) {
    const actions = bodyContainer.querySelector(".forum-post-actions");
    if (actions) actions.remove();
    textEl.style.display = "none";

    const form = document.createElement("form");
    form.className = "forum-edit-form";

    const textarea = document.createElement("textarea");
    textarea.value = reply.body;
    textarea.rows = 4;
    textarea.maxLength = 5000;

    const actionsRow = document.createElement("div");
    actionsRow.className = "forum-form-actions";

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "submit";
    saveBtn.textContent = "Save";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "view-button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => {
        form.remove();
        textEl.style.display = "";
        loadReplies();
    });

    actionsRow.appendChild(saveBtn);
    actionsRow.appendChild(cancelBtn);
    form.appendChild(textarea);
    form.appendChild(actionsRow);

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const newBody = textarea.value.trim();
        if (newBody.length < 1) { alert("Reply cannot be empty."); return; }

        const { error } = await supabase
            .from("forum_replies")
            .update({ body: newBody })
            .eq("id", reply.id);

        if (error) { alert("Couldn't save: " + error.message); return; }

        await loadReplies();
    });

    bodyContainer.appendChild(form);
}

async function setupReplyForm() {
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
        replyPanel.hidden = true;
        postMessage.textContent = "Log in to reply to this post.";
        return;
    }

    if (currentBanned) {
        replyPanel.hidden = true;
        postMessage.textContent = "You are banned — you cannot reply.";
        return;
    }

    if (currentMuted) {
        replyPanel.hidden = true;
        postMessage.textContent = "You are muted — you cannot reply right now.";
        return;
    }

    replyPanel.hidden = false;

    replyForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        replyError.textContent = "";

        const body = replyBody.value.trim();
        if (body.length < 1) { replyError.textContent = "Reply cannot be empty."; return; }

        const { error } = await supabase
            .from("forum_replies")
            .insert({ post_id: Number(postId), author_id: user.id, body });

        if (error) {
            console.error("Create reply error:", error);
            replyError.textContent = "Couldn't post reply: " + error.message;
            return;
        }
        replyBody.value = "";
        await loadReplies();
    });
}

// ---------- MOD MENU (toggle button) ----------

function buildModToggle() {
    if (!isMod()) return;

    modToggle = document.createElement("button");
    modToggle.type = "button";
    modToggle.className = "mod-toggle";
    modToggle.title = "Mod Menu";

    const icon = document.createElement("img");
    icon.src = ROLE_ICONS[currentRole] || ROLE_ICONS.mod;
    icon.alt = "Mod Menu";
    icon.className = "mod-toggle-icon";
    modToggle.appendChild(icon);

    document.body.appendChild(modToggle);

    modToggle.addEventListener("click", () => {
        if (modPanel) {
            modPanel.remove();
            modPanel = null;
        } else {
            openModPanel();
        }
    });
}

function openModPanel() {
    modPanel = document.createElement("div");
    modPanel.className = "mod-panel";

    modPanel.innerHTML = `
        <div class="mod-panel-header">
            <div class="mod-panel-title">Mod Menu</div>
            <button class="mod-panel-close" title="Close">✕</button>
        </div>
        <div class="mod-panel-role">Signed in as <b>${currentRole}</b></div>
        <button class="mod-action" id="mod-delete-post">Delete this post</button>
        <button class="mod-action" id="mod-delete-replies">Delete all replies</button>
        <hr class="mod-divider" />
        <div class="mod-panel-subtitle">Moderate post author</div>
        <button class="mod-action mod-mute-btn" id="mod-mute-author">Mute author</button>
        ${isAdmin() ? '<button class="mod-action mod-ban-btn" id="mod-ban-author">Ban author</button>' : ''}
    `;

    document.body.appendChild(modPanel);

    modPanel.querySelector(".mod-panel-close").addEventListener("click", () => {
        modPanel.remove();
        modPanel = null;
    });

    modPanel.querySelector("#mod-delete-post").addEventListener("click", async () => {
        if (!confirm("Delete this post AND all its replies? This cannot be undone.")) return;
        const { error } = await supabase.from("forum_posts").delete().eq("id", postId);
        if (error) { alert("Couldn't delete: " + error.message); return; }
        window.location.href = "forum.html";
    });

    modPanel.querySelector("#mod-delete-replies").addEventListener("click", async () => {
        if (!confirm("Delete ALL replies on this post?")) return;
        const { error } = await supabase.from("forum_replies").delete().eq("post_id", postId);
        if (error) { alert("Couldn't delete replies: " + error.message); return; }
        await loadReplies();
    });

    modPanel.querySelector("#mod-mute-author").addEventListener("click", () => openMuteDialog(postAuthorId));

    const banBtn = modPanel.querySelector("#mod-ban-author");
    if (banBtn) {
        banBtn.addEventListener("click", () => openBanDialog(postAuthorId));
    }
}

function refreshModPanel() {
    if (!modPanel) return;
    modPanel.remove();
    modPanel = null;
    openModPanel();
}

function openMuteDialog(targetUserId) {
    if (!targetUserId) return;
    const reason = prompt(`Mute ${postAuthorName} — reason:`);
    if (!reason) return;

    const durationStr = prompt(
        "Duration in hours (empty or 0 = permanent):",
        "24"
    );
    if (durationStr === null) return;

    let expires_at = null;
    const hours = Number(durationStr);
    if (hours > 0) {
        expires_at = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    }

    (async () => {
        const { error } = await supabase.from("user_moderation").insert({
            user_id: targetUserId,
            action: "mute",
            reason,
            moderator_id: currentUser.id,
            expires_at,
        });
        if (error) { alert("Couldn't mute: " + error.message); return; }
        alert(expires_at
            ? `Muted until ${new Date(expires_at).toLocaleString()}.`
            : "Muted permanently.");
    })();
}

function openBanDialog(targetUserId) {
    if (!targetUserId || !isAdmin()) return;
    const reason = prompt(`Ban ${postAuthorName} — reason:`);
    if (!reason) return;

    (async () => {
        const { data: existing } = await supabase
            .from("user_bans")
            .select("id")
            .eq("user_id", targetUserId)
            .eq("active", true)
            .maybeSingle();

        if (existing) { alert("User is already banned."); return; }

        const { error } = await supabase.from("user_bans").insert({
            user_id: targetUserId,
            reason,
            banned_by: currentUser.id,
            active: true,
        });
        if (error) { alert("Couldn't ban: " + error.message); return; }
        alert("User banned.");
    })();
}

async function start() {
    await setupReplyForm();
    await loadPost();
    await loadReplies();
    buildModToggle();
}

start();