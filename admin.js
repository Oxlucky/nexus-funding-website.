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


function setOverviewMessage(text, isError = false) {
  const el = byId("overviewMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

function addMetric(container, label, value) {
  const card = document.createElement("div");
  card.className = "metric";
  const name = document.createElement("span");
  name.textContent = label;
  const number = document.createElement("strong");
  number.textContent = Number(value || 0).toLocaleString();
  card.append(name, number);
  container.append(card);
}

function renderBreakdown(containerId, rows, amountFields = []) {
  const container = byId(containerId);
  container.replaceChildren();
  if (!Array.isArray(rows) || rows.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No records yet.";
    container.append(empty);
    return;
  }
  rows.forEach((row) => {
    const line = document.createElement("div");
    line.className = "breakdown-row";
    const label = document.createElement("span");
    label.textContent = [row.currency, row.status].filter(Boolean).join(" · ") || "Unspecified";
    const detail = document.createElement("strong");
    const parts = [Number(row.count || 0).toLocaleString() + " records"];
    amountFields.forEach((field) => {
      if (row[field] !== null && row[field] !== undefined) {
        const amount = Number(row[field] || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
        const amountLabel = field === "amount" ? "Amount" :
          field === "requested_amount" ? "Requested" : "Approved";
        parts.push(amountLabel + ": " + amount);
      }
    });
    detail.textContent = parts.join(" · ");
    line.append(label, detail);
    container.append(line);
  });
}

async function loadAdminOverview() {
  setOverviewMessage("Loading secure overview…");
  const { data, error } = await supabaseClient.rpc("nexus_admin_overview_v1");
  if (error) {
    setOverviewMessage("The admin overview could not be loaded. Check the database function permissions and try refreshing.", true);
    console.error("Admin overview error:", error);
    return;
  }
  if (!data || typeof data !== "object") {
    setOverviewMessage("The overview returned no usable data.", true);
    return;
  }

  const cards = byId("overviewCards");
  cards.replaceChildren();
  addMetric(cards, "Registered traders", data.registered_traders);
  addMetric(cards, "Total challenges", data.challenges?.total);
  addMetric(cards, "Payment records", data.payments?.total);
  addMetric(cards, "Payout requests", data.payouts?.total);
  cards.hidden = false;

  renderBreakdown("challengeStatuses", data.challenges?.by_challenge_status);
  renderBreakdown("challengePaymentStatuses", data.challenges?.by_payment_status);
  renderBreakdown("paymentStatuses", data.payments?.by_currency_and_status, ["amount"]);
  renderBreakdown("payoutStatuses", data.payouts?.by_currency_and_status, ["requested_amount", "approved_amount"]);
  byId("overviewBreakdowns").hidden = false;
  byId("overviewMessage").hidden = true;
}

function showAdmin(role, user) {
  loginPanel.hidden = true;
  adminPanel.hidden = false;
  byId("adminEmail").textContent = user.email || "Authenticated administrator";
  byId("adminRole").textContent = role;
  loadAdminOverview();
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
