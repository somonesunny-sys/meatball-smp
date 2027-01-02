import { supabase } from "./supabase.js";

const form = document.getElementById("register-form");
const status = document.getElementById("status");

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    // Get the values from the form
    const email = document.getElementById("email").value.trim();
    const minecraftUsername = document
        .getElementById("minecraft-username")
        .value.trim();

    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirm-password").value;

    // Check if passwords match
    if (password !== confirmPassword) {
        status.textContent = "Passwords do not match!";
        return;
    }

    status.textContent = "Creating account...";

    // Create the Supabase account
    const { data, error } = await supabase.auth.signUp({
        email: email,
        password: password,

        options: {
            data: {
                minecraft_username: minecraftUsername
            },

            emailRedirectTo: window.location.origin + "/login.html"
        }
    });

    // Show errors if something went wrong
    if (error) {
        status.textContent = error.message;
        return;
    }

    // Registration successful
    status.textContent =
        "Account created! Check your email to confirm your account.";
});