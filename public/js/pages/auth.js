import { login, signup } from "../api.js";
import { saveSession } from "../session.js";
import { el } from "../ui.js";

const form = document.querySelector("#auth-form");
const loginTab = document.querySelector("#login-tab");
const signupTab = document.querySelector("#signup-tab");
const nameField = document.querySelector("#name-field");
const nameInput = document.querySelector("#name");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const submitButton = document.querySelector("#submit-button");
const message = document.querySelector("#auth-message");

let currentMode = "login";

const params = new URLSearchParams(window.location.search);
const redirectTo = params.get("redirect") || "index.html";

function setMode(mode) {
  currentMode = mode;

  const isSignup = mode === "signup";

  nameField.hidden = !isSignup;
  nameInput.required = isSignup;

  passwordInput.autocomplete = isSignup ? "new-password" : "current-password";

  submitButton.textContent = isSignup ? "Create Account" : "Login";

  loginTab.disabled = !isSignup;
  signupTab.disabled = isSignup;

  loginTab.classList.toggle("active", !isSignup);
  signupTab.classList.toggle("active", isSignup);

  message.textContent = "";
}

loginTab.addEventListener("click", () => setMode("login"));
signupTab.addEventListener("click", () => setMode("signup"));

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  submitButton.disabled = true;
  message.textContent = "Please wait...";

  try {
    const credentials = {
      email: emailInput.value.trim(),
      password: passwordInput.value,
    };

    const result =
      currentMode === "signup"
        ? await signup({
            name: nameInput.value.trim(),
            ...credentials,
          })
        : await login(credentials);

    saveSession(result);

    message.textContent = "Authentication successful!";

    window.location.href = redirectTo;
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
});

setMode("login");
