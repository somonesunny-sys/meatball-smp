
import { supabase } from "./supabase.js";

// Profile elements
const emailElement = document.getElementById("email");
const usernameElement = document.getElementById("minecraft-username");
const nameElement = document.getElementById("minecraft-name");
const verificationElement = document.getElementById("verification-status");
const headElement = document.getElementById("minecraft-head");
const logoutButton = document.getElementById("logout-button");

// Verification elements
const generateButton = document.getElementById("generate-code-button");
const codeBox = document.getElementById("verification-code-box");
const codeElement = document.getElementById("verification-code");
const expiryElement = document.getElementById("verification-expiry");
const messageElement = document.getElementById("verification-message");

// Load the user's profile
async function loadProfile() {
    const {
        data: { user },
        error
    } = await supabase.auth.getUser();

    if (error || !user) {
        window.location.href = "login.html";
        return;
    }

    emailElement.textContent = user.email || "Unknown";

    const metadataUsername =
        user.user_metadata?.minecraft_username || "Not provided";

    // Read the verified Minecraft account from the database
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("minecraft_username, minecraft_uuid, minecraft_verified_at")
        .eq("user_id", user.id)
        .maybeSingle();

    if (profileError) {
        console.error("Profile loading error:", profileError);
        verificationElement.textContent = "Could not load status";
        return;
    }

    const isVerified = Boolean(
        profile?.minecraft_verified_at &&
        profile?.minecraft_uuid
    );

    const minecraftUsername = isVerified
        ? profile.minecraft_username
        : metadataUsername;

    usernameElement.textContent = minecraftUsername;
    nameElement.textContent = minecraftUsername;

    if (minecraftUsername !== "Not provided") {
        headElement.src =
            `https://minotar.net/avatar/${encodeURIComponent(minecraftUsername)}/100`;
    }

    if (isVerified) {
        verificationElement.textContent = "Verified";
        verificationElement.classList.remove("not-verified");
        verificationElement.classList.add("verified");

        generateButton.disabled = true;
        generateButton.textContent = "Account already verified";

        messageElement.textContent =
            "Your Minecraft account is successfully connected!";
    } else {
        verificationElement.textContent = "Not verified";
        verificationElement.classList.remove("verified");
        verificationElement.classList.add("not-verified");
    }
}

// Generate a verification code
generateButton.addEventListener("click", async () => {
    generateButton.disabled = true;
    generateButton.textContent = "Generating...";
    messageElement.textContent = "";
    codeBox.hidden = true;

    try {
        const { data, error } = await supabase.functions.invoke(
            "create-verification-code"
        );

        if (error) throw error;

        if (!data || !data.code) {
            throw new Error("No verification code received.");
        }

        codeElement.textContent = data.code;

        const expiryDate = new Date(data.expires_at);

        expiryElement.textContent =
            "Expires at: " + expiryDate.toLocaleTimeString();

        codeBox.hidden = false;

        messageElement.textContent =
            "Your verification code was created!";

        generateButton.textContent = "Generate new code";

    } catch (error) {
        console.error("Verification error:", error);

        messageElement.textContent =
            error.message || "Could not generate verification code.";

        generateButton.textContent = "Try again";

    } finally {
        generateButton.disabled = false;
    }
});

// Logout
logoutButton.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();

    if (!error) {
        window.location.href = "login.html";
    } else {
        console.error("Logout error:", error);
    }
});

// Start
loadProfile();
