const SUPABASE_URL = "https://envtjllyrktyuhqazqmo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WUPyeknbVARFOtlrql4TMA_mMaGmlMU";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const byId = (id) => document.getElementById(id);
const loginPanel = byId("loginPanel");
const adminPanel = byId("adminPanel");
const messageBox = byId("message");
const loginForm = byId("adminLoginForm");
const loginButton = byId("loginButton");

function showMessage(text, isError = false) {
  messageBox.textContent = text;
  messageBox.className = isError ? "message error" : "message";
  messageBox.hidden = false;
}

function showLogin() {
  adminPanel.hidden = true;
  loginPanel.hidden = false;
}

function showAdmin(role, user) {
  loginPanel.hidden = true;
  adminPanel.hidden = false;
  byId("adminEmail").textContent = user.email || "Authenticated administrator";
  byId("adminRole").textContent = role;
}

async function verifyAdmin() {
  const { data: { session }, error: sessionError } = await supabaseClient.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session) {
    showLogin();
    return;
  }

  const { data: role, error } = await supabaseClient.rpc("nexus_current_admin_role_v1");
  if (error) {
    await supabaseClient.auth.signOut();
    showLogin();
    throw new Error("Administrator verification is unavailable. Please try again or contact the system owner.");
  }

  if (!role) {
    await supabaseClient.auth.signOut();
    showLogin();
    showMessage("This account does not have active NEXUS FUNDING administrator access.", true);
    return;
  }

  showAdmin(role, session.user);
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  messageBox.hidden = true;
  loginButton.disabled = true;
  loginButton.textContent = "Verifying access…";
  try {
    const email = byId("email").value.trim();
    const password = byId("password").value;
    const { error: loginError } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (loginError) throw loginError;
    await verifyAdmin();
  } catch (error) {
    showLogin();
    showMessage(error.message || "We couldn't verify administrator access.", true);
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Access admin portal";
  }
});

byId("logoutButton").addEventListener("click", async () => {
  const button = byId("logoutButton");
  button.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    showLogin();
    loginForm.reset();
    showMessage("You have been securely signed out.");
  } catch (error) {
    showMessage(error.message || "Sign out failed. Please try again.", true);
  } finally {
    button.disabled = false;
  }
});

supabaseClient.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") showLogin();
});

verifyAdmin().catch((error) => {
  showLogin();
  showMessage(error.message || "Administrator verification failed.", true);
});
