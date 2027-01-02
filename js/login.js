import { supabase } from "./supabase.js";

const form = document.getElementById("login-form");
const status = document.getElementById("status");

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    status.textContent = "Logging in...";

    const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        status.textContent = error.message;
        return;
    }

    status.textContent = "Successfully logged in!";

    window.location.href = "Profile.html";
});
