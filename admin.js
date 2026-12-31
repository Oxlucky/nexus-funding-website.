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
    detail.style.color = "#20b86a";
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


function setTraderListMessage(text, isError = false) {
  const el = byId("traderListMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

function safeDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

async function loadTraders() {
  const search = byId("traderSearch").value.trim();
  const button = byId("traderSearchButton");
  button.disabled = true;
  byId("traderTable").hidden = true;
  setTraderListMessage("Loading trader records…");
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_traders_v1", {
      p_search: search
    });
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    const body = byId("traderTableBody");
    body.replaceChildren();
    if (!rows.length) {
      setTraderListMessage("No traders matched your search.");
      return;
    }
    rows.forEach((trader) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        trader.display_name || "Unnamed trader",
        trader.email || "Email unavailable",
        Number(trader.challenge_count || 0).toLocaleString(),
        safeDate(trader.created_at)
      ];
      values.forEach((value) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = "#dcebe1";
        tr.append(td);
      });
      const actionCell = document.createElement("td");
      actionCell.style.padding = "12px 8px";
      const viewButton = document.createElement("button");
      viewButton.type = "button";
      viewButton.textContent = "View";
      viewButton.style.padding = "8px 12px";
      viewButton.addEventListener("click", () => loadTraderDetail(trader.id));
      actionCell.append(viewButton);
      tr.append(actionCell);
      body.append(tr);
    });
    byId("traderTable").hidden = false;
    setTraderListMessage(rows.length === 100
      ? "Showing up to 100 matching traders."
      : rows.length + " trader record(s) found.");
  } catch (error) {
    console.error("Trader directory error:", error);
    setTraderListMessage("The trader directory could not be loaded. Check the database function and permissions.", true);
  } finally {
    button.disabled = false;
  }
}

async function loadTraderDetail(traderId) {
  const panel = byId("traderDetail");
  panel.hidden = false;
  byId("traderProfileInfo").textContent = "Loading trader profile…";
  byId("traderChallengeHistory").replaceChildren();
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_trader_detail_v1", {
      p_trader_id: traderId
    });
    if (error) throw error;
    if (!data) throw new Error("No trader profile was returned.");

    const info = byId("traderProfileInfo");
    info.replaceChildren();
    [
      ["Name", data.display_name || "Unnamed trader"],
      ["Email", data.email || "Email unavailable"],
      ["Registered", safeDate(data.created_at)]
    ].forEach(([label, value]) => {
      const line = document.createElement("p");
      line.textContent = label + ": " + value;
      info.append(line);
    });

    const history = byId("traderChallengeHistory");
    const challenges = Array.isArray(data.challenges) ? data.challenges : [];
    if (!challenges.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "This trader has no challenge records yet.";
      history.append(empty);
    } else {
      challenges.forEach((challenge, index) => {
        const card = document.createElement("div");
        card.className = "breakdown-row";
        card.style.display = "block";
        const heading = document.createElement("strong");
        heading.textContent = "Challenge " + (index + 1) + " · " +
          Number(challenge.account_size || 0).toLocaleString() + " " +
          (challenge.currency || "USD");
        const detail = document.createElement("div");
        detail.style.color = "#b7c4bc";
        detail.style.marginTop = "5px";
        detail.textContent =
          "Status: " + (challenge.challenge_status || "—") +
          " · Payment: " + (challenge.payment_status || "—") +
          " · Price: " + Number(challenge.purchase_price || 0).toLocaleString() +
          " " + (challenge.currency || "USD") +
          " · Purchased: " + safeDate(challenge.purchased_at);
        card.append(heading, detail);
        history.append(card);
      });
    }
  } catch (error) {
    console.error("Trader profile error:", error);
    byId("traderProfileInfo").textContent =
      "Could not load this trader's profile. Please try again.";
  }
}

byId("traderSearchButton").addEventListener("click", loadTraders);
byId("traderSearch").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    loadTraders();
  }
});
byId("closeTraderDetail").addEventListener("click", () => {
  byId("traderDetail").hidden = true;
});


function setChallengeListMessage(text, isError = false) {
  const el = byId("challengeListMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function activateChallenge(challengeId, actionButton) {
  if (!challengeId || !window.confirm("Activate this paid pending challenge? This will start the challenge and record the administrator action.")) return;
  actionButton.disabled = true;
  actionButton.textContent = "Activating…";
  try {
    const { error } = await supabaseClient.rpc("nexus_admin_activate_challenge_v1", {
      p_challenge_id: challengeId
    });
    if (error) throw error;
    setChallengeListMessage("Challenge activated successfully.");
    await Promise.all([loadChallenges(), loadAdminOverview(), loadAuditLogs()]);
  } catch (error) {
    console.error("Challenge activation error:", error);
    setChallengeListMessage(error.message || "Challenge activation failed. No change was confirmed.", true);
    actionButton.disabled = false;
    actionButton.textContent = "Activate";
  }
}

async function loadChallenges() {
  const search = byId("challengeSearch").value.trim();
  const status = byId("challengeStatusFilter").value;
  const button = byId("challengeSearchButton");
  button.disabled = true;
  byId("challengeTable").hidden = true;
  setChallengeListMessage("Loading challenge records…");
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_challenges_v1", {
      p_search: search,
      p_status: status
    });
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    const body = byId("challengeTableBody");
    body.replaceChildren();
    if (!rows.length) {
      setChallengeListMessage("No challenge records matched your search.");
      return;
    }
    rows.forEach((challenge) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        (challenge.display_name || "Unnamed trader") + " · " + (challenge.email || "Email unavailable"),
        Number(challenge.account_size || 0).toLocaleString() + " " + (challenge.currency || "USD"),
        Number(challenge.purchase_price || 0).toLocaleString() + " " + (challenge.currency || "USD"),
        challenge.challenge_status || "—",
        challenge.payment_status || "—",
        safeDate(challenge.purchased_at),
        safeDate(challenge.activated_at)
      ];
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = (index === 1 || index === 3 || index === 5 || index === 6) ? "#20b86a" : "#dcebe1";
        if (index === 2 || index === 4) {
          td.style.color = "#ffffff";
          td.style.fontWeight = "700";
        }
        tr.append(td);
      });
      const actionCell = document.createElement("td");
      actionCell.style.padding = "12px 8px";
      const challengeId = challenge.id || challenge.challenge_id;
      if (challenge.challenge_status === "pending" && challenge.payment_status === "paid" && challengeId) {
        const activateButton = document.createElement("button");
        activateButton.type = "button";
        activateButton.textContent = "Activate";
        activateButton.addEventListener("click", () => activateChallenge(challengeId, activateButton));
        actionCell.append(activateButton);
      } else {
        const unavailable = document.createElement("span");
        unavailable.textContent = "—";
        unavailable.style.color = "#91a79a";
        actionCell.append(unavailable);
      }
      tr.append(actionCell);
      body.append(tr);
    });
    byId("challengeTable").hidden = false;
    setChallengeListMessage(rows.length === 200
      ? "Showing up to 200 matching challenge records."
      : rows.length + " challenge record(s) found.");
  } catch (error) {
    console.error("Challenge register error:", error);
    setChallengeListMessage("The challenge register could not be loaded. Check the database function and permissions.", true);
  } finally {
    button.disabled = false;
  }
}

byId("challengeSearchButton").addEventListener("click", loadChallenges);
byId("challengeSearch").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    loadChallenges();
  }
});
byId("challengeStatusFilter").addEventListener("change", loadChallenges);

function setPaymentListMessage(text, isError = false) {
  const el = byId("paymentListMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function loadPayments() {
  const search = byId("paymentSearch").value.trim();
  const status = byId("paymentStatusFilter").value;
  const button = byId("paymentSearchButton");
  button.disabled = true;
  byId("paymentTable").hidden = true;
  setPaymentListMessage("Loading payment records…");
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_payments_v1", {
      p_search: search,
      p_status: status
    });
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    const body = byId("paymentTableBody");
    body.replaceChildren();
    if (!rows.length) {
      setPaymentListMessage("No payment records matched your search.");
      return;
    }
    rows.forEach((payment) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        (payment.display_name || "Unnamed trader") + " · " + (payment.email || "Email unavailable"),
        payment.account_size == null ? "—" : Number(payment.account_size).toLocaleString() + " USD",
        Number(payment.amount || 0).toLocaleString() + " " + (payment.currency || "USD"),
        payment.payment_provider || "—",
        payment.provider_reference || "—",
        payment.payment_status || "—",
        safeDate(payment.paid_at),
        safeDate(payment.created_at)
      ];
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = (index === 1) ? "#20b86a" : "#dcebe1";
        if (index === 2 || index === 5) {
          td.style.color = "#ffffff";
          td.style.fontWeight = "700";
        }
        if (index === 4) {
          td.style.maxWidth = "190px";
          td.style.overflowWrap = "anywhere";
        }
        tr.append(td);
      });
      body.append(tr);
    });
    byId("paymentTable").hidden = false;
    setPaymentListMessage(rows.length === 200
      ? "Showing up to 200 matching payment records."
      : rows.length + " payment record(s) found.");
  } catch (error) {
    console.error("Payment register error:", error);
    setPaymentListMessage("The payment register could not be loaded. Check the database function and permissions.", true);
  } finally {
    button.disabled = false;
  }
}

byId("paymentSearchButton").addEventListener("click", loadPayments);
byId("paymentSearch").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    loadPayments();
  }
});
byId("paymentStatusFilter").addEventListener("change", loadPayments);



function setPayoutListMessage(text, isError = false) {
  const el = byId("payoutListMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

let selectedPayoutForAction = null;

function setPayoutActionMessage(text, isError = false) {
  const el = byId("payoutActionMessage");
  if (!el) return;
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

function selectPayoutForAction(payout) {
  selectedPayoutForAction = payout;
  byId("selectedPayoutId").value = payout.id || payout.payout_id || "";
  byId("payoutApprovedAmount").value = "";
  byId("payoutPaymentReference").value = payout.payment_reference || "";
  byId("payoutAdminNotes").value = payout.admin_notes || "";
  const amount = Number(payout.requested_amount || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
  setPayoutActionMessage(
    "Selected " + (payout.display_name || payout.email || "trader") +
    " · Requested: " + amount + " " + (payout.currency || "USD") +
    " · Current status: " + (payout.payout_status || "unknown") +
    ". The server will verify challenge and payment eligibility before any approval."
  );
  const restoreButton = byId("restoreTestPayoutButton");
  if (restoreButton) {
    restoreButton.hidden = !(
      payout.id === "a386cf74-9bab-4b92-b130-de6b2b0eeace" &&
      payout.payout_status === "rejected"
    );
  }
  byId("payoutActionPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function processSelectedPayout(action) {
  const payoutId = byId("selectedPayoutId").value;
  if (!payoutId || !selectedPayoutForAction) {
    setPayoutActionMessage("Select a payout from the register first.", true);
    return;
  }

  const currentStatus = selectedPayoutForAction.payout_status;
  const allowed = {
    approve: ["pending", "under_review"],
    reject: ["pending", "under_review"],
    processing: ["approved"],
    paid: ["processing"]
  };
  if (!allowed[action]?.includes(currentStatus)) {
    setPayoutActionMessage("This action is not available for the payout's current status (" + (currentStatus || "unknown") + "). Refresh the register before continuing.", true);
    return;
  }

  const requestedAmount = Number(selectedPayoutForAction.requested_amount || 0);
  const approvedAmountInput = byId("payoutApprovedAmount").value.trim();
  const approvedAmount = approvedAmountInput === "" ? null : Number(approvedAmountInput);
  const paymentReference = byId("payoutPaymentReference").value.trim();
  const adminNotes = byId("payoutAdminNotes").value.trim();

  if (action === "approve") {
    if (!Number.isFinite(approvedAmount) || approvedAmount <= 0) {
      setPayoutActionMessage("Enter a valid approved amount greater than zero.", true);
      return;
    }
    if (approvedAmount > requestedAmount) {
      setPayoutActionMessage("The approved amount cannot exceed the requested amount.", true);
      return;
    }
  }
  if (action === "paid" && !paymentReference) {
    setPayoutActionMessage("Enter the external payment reference before marking this payout as paid.", true);
    return;
  }

  const confirmations = {
    approve: "Approve this payout amount? The backend will also verify that the challenge has passed and its payment is paid.",
    reject: "Reject this payout request? This action will be recorded in the audit log.",
    processing: "Mark this approved payout as processing?",
    paid: "Confirm that the transfer has already been completed outside NEXUS Funding? Only then should it be marked as paid."
  };
  if (!window.confirm(confirmations[action])) return;

  const buttonIds = {
    approve: "payoutApproveButton",
    reject: "payoutRejectButton",
    processing: "payoutProcessingButton",
    paid: "payoutPaidButton"
  };
  const button = byId(buttonIds[action]);
  button.disabled = true;
  setPayoutActionMessage("Submitting the " + action + " action securely…");

  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_process_payout_v1", {
      p_payout_id: payoutId,
      p_action: action,
      p_approved_amount: action === "approve" ? approvedAmount : null,
      p_payment_reference: action === "paid" ? paymentReference : null,
      p_admin_notes: adminNotes || null
    });
    if (error) throw error;
    if (!data || data.success !== true) {
      throw new Error(data?.message || "The database did not confirm the payout action.");
    }

    selectedPayoutForAction = null;
    byId("selectedPayoutId").value = "";
    byId("payoutApprovedAmount").value = "";
    byId("payoutPaymentReference").value = "";
    byId("payoutAdminNotes").value = "";
    setPayoutActionMessage("Payout action recorded successfully: " + action + ". Refreshing the register and audit history…");
    await Promise.all([loadPayouts(), loadAdminOverview(), loadAuditLogs()]);
    setPayoutActionMessage("Payout action recorded successfully: " + action + ". The payout register and audit history have been refreshed.");
  } catch (error) {
    console.error("Payout action error:", error);
    setPayoutActionMessage(error.message || "The payout action failed. No successful change was confirmed.", true);
  } finally {
    button.disabled = false;
  }
}

async function restoreAccidentalTestPayout() {
  const targetId = "a386cf74-9bab-4b92-b130-de6b2b0eeace";
  if (
    !selectedPayoutForAction ||
    (selectedPayoutForAction.id || selectedPayoutForAction.payout_id) !== targetId ||
    selectedPayoutForAction.payout_status !== "rejected"
  ) {
    setPayoutActionMessage("Select the specific rejected test payout before restoring it.", true);
    return;
  }

  if (!window.confirm("Restore this specific accidentally rejected $100 test payout to pending? This does not approve or pay it. The original rejection will remain in the audit history and a restoration entry will be added.")) return;

  const button = byId("restoreTestPayoutButton");
  button.disabled = true;
  setPayoutActionMessage("Restoring the specific test payout securely…");
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_restore_test_payout_v1");
    if (error) throw error;
    if (data?.success !== true) {
      throw new Error(data?.message || "The server did not confirm restoration.");
    }
    selectedPayoutForAction = null;
    byId("selectedPayoutId").value = "";
    button.hidden = true;
    setPayoutActionMessage("Specific test payout restored to pending. Refreshing register and audit history…");
    await Promise.all([loadPayouts(), loadAdminOverview(), loadAuditLogs()]);
    setPayoutActionMessage("Restoration confirmed. The $100 payout is pending again; no approval or payment was made.");
  } catch (error) {
    console.error("Test payout restoration error:", error);
    setPayoutActionMessage(error.message || "Restoration failed; no successful change was confirmed.", true);
  } finally {
    button.disabled = false;
  }
}

byId("restoreTestPayoutButton").addEventListener("click", restoreAccidentalTestPayout);

byId("payoutApproveButton").addEventListener("click", () => processSelectedPayout("approve"));
byId("payoutRejectButton").addEventListener("click", () => processSelectedPayout("reject"));
byId("payoutProcessingButton").addEventListener("click", () => processSelectedPayout("processing"));
byId("payoutPaidButton").addEventListener("click", () => processSelectedPayout("paid"));


async function loadPayouts() {
  const search = byId("payoutSearch").value.trim();
  const status = byId("payoutStatusFilter").value;
  const button = byId("payoutSearchButton");
  button.disabled = true;
  byId("payoutTable").hidden = true;
  setPayoutListMessage("Loading payout requests…");
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_payouts_v1", {
      p_search: search,
      p_status: status
    });
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    const body = byId("payoutTableBody");
    body.replaceChildren();
    if (!rows.length) {
      setPayoutListMessage("No payout requests matched your search.");
      return;
    }
    rows.forEach((payout) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        (payout.display_name || "Unnamed trader") + " · " + (payout.email || "Email unavailable"),
        payout.account_size == null ? "—" : Number(payout.account_size).toLocaleString() + " USD",
        Number(payout.requested_amount || 0).toLocaleString() + " " + (payout.currency || "USD"),
        payout.approved_amount == null ? "—" : Number(payout.approved_amount).toLocaleString() + " " + (payout.currency || "USD"),
        payout.payout_status || "—",
        payout.payment_reference || "—",
        safeDate(payout.requested_at),
        safeDate(payout.processed_at)
      ];
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = (index === 1 || index === 3) ? "#20b86a" : "#dcebe1";
        if (index === 2 || index === 4) {
          td.style.color = "#ffffff";
          td.style.fontWeight = "700";
        }
        if (index === 5) {
          td.style.maxWidth = "190px";
          td.style.overflowWrap = "anywhere";
        }
        tr.append(td);
      });

      const actionCell = document.createElement("td");
      actionCell.style.padding = "12px 8px";
      const selectButton = document.createElement("button");
      selectButton.type = "button";
      selectButton.textContent = "Select";
      selectButton.addEventListener("click", () => selectPayoutForAction(payout));
      actionCell.append(selectButton);
      tr.append(actionCell);
      body.append(tr);
    });
    byId("payoutTable").hidden = false;
    setPayoutListMessage(rows.length === 200
      ? "Showing up to 200 matching payout requests."
      : rows.length + " payout request(s) found.");
  } catch (error) {
    console.error("Payout register error:", error);
    setPayoutListMessage("The payout register could not be loaded. Check the database function and permissions.", true);
  } finally {
    button.disabled = false;
  }
}

byId("payoutSearchButton").addEventListener("click", loadPayouts);
byId("payoutSearch").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    loadPayouts();
  }
});
byId("payoutStatusFilter").addEventListener("change", loadPayouts);


function setRiskListMessage(text, isError = false) {
  const el = byId("riskListMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function loadRiskMonitoring() {
  const search = byId("riskSearch").value.trim();
  const button = byId("riskSearchButton");
  button.disabled = true;
  byId("riskTable").hidden = true;
  byId("riskDetailsList").replaceChildren();
  setRiskListMessage("Loading risk records…");
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_risk_monitoring_v1", {
      p_search: search
    });
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    const body = byId("riskTableBody");
    body.replaceChildren();
    if (!rows.length) {
      setRiskListMessage("No trading accounts matched your search.");
      return;
    }
    rows.forEach((account) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        (account.display_name || "Unnamed trader") + " · " + (account.email || "Email unavailable"),
        account.external_account_id || "Not assigned",
        account.account_status || "—",
        account.current_balance == null ? "—" : Number(account.current_balance).toLocaleString(),
        account.current_equity == null ? "—" : Number(account.current_equity).toLocaleString(),
        account.daily_profit_loss == null ? "—" : Number(account.daily_profit_loss).toLocaleString(),
        account.daily_loss_limit_used_pct == null ? "—" : Number(account.daily_loss_limit_used_pct).toFixed(2) + "%",
        account.max_loss_limit_used_pct == null ? "—" : Number(account.max_loss_limit_used_pct).toFixed(2) + "%",
        Number(account.total_trades || 0).toLocaleString(),
        Number(account.net_trading_result || 0).toLocaleString(),
        Number(account.rule_event_count || 0).toLocaleString(),
        safeDate(account.last_sync_at)
      ];
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = (index === 3 || index === 4 || index === 5 || index === 9) ? "#20b86a" : "#dcebe1";
        if (index === 2 || index === 10) {
          td.style.color = "#ffffff";
          td.style.fontWeight = "700";
        }
        tr.append(td);
      });
      body.append(tr);

      const detail = document.createElement("article");
      detail.className = "tile";
      detail.style.marginTop = "12px";
      const heading = document.createElement("h2");
      heading.textContent = (account.display_name || "Unnamed trader") + " — Risk details";
      const summary = document.createElement("p");
      summary.textContent =
        "Platform: " + (account.platform || "—") +
        " · Broker: " + (account.broker || "—") +
        " · Daily loss limit: " + (account.daily_loss_limit == null ? "Not configured" : account.daily_loss_limit + "%") +
        " · Maximum loss limit: " + (account.max_loss_limit == null ? "Not configured" : account.max_loss_limit + "%") +
        " · Snapshot: " + safeDate(account.snapshot_recorded_at);
      const eventsTitle = document.createElement("p");
      eventsTitle.style.fontWeight = "700";
      eventsTitle.textContent = "Recent rule events";
      const events = document.createElement("div");
      events.className = "breakdown-list";
      const recent = Array.isArray(account.recent_events) ? account.recent_events : [];
      if (!recent.length) {
        const empty = document.createElement("p");
        empty.textContent = "No recorded rule events.";
        events.append(empty);
      } else {
        recent.forEach((event) => {
          const item = document.createElement("p");
          item.textContent = (event.rule_type || "Rule event") + " · " +
            (event.event_status || "—") + " · " +
            (event.description || "No description") + " · " +
            safeDate(event.recorded_at);
          events.append(item);
        });
      }
      detail.append(heading, summary, eventsTitle, events);
      byId("riskDetailsList").append(detail);
    });
    byId("riskTable").hidden = false;
    setRiskListMessage(rows.length === 200
      ? "Showing up to 200 trading accounts."
      : rows.length + " trading account(s) found.");
  } catch (error) {
    console.error("Risk monitoring error:", error);
    setRiskListMessage("Risk monitoring could not be loaded. Check the database function and permissions.", true);
  } finally {
    button.disabled = false;
  }
}

byId("riskSearchButton").addEventListener("click", loadRiskMonitoring);
byId("riskSearch").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    loadRiskMonitoring();
  }
});


function setAuditLogsMessage(text, isError = false) {
  const el = byId("auditLogsMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function loadAuditLogs() {
  const table = byId("auditLogsTable");
  const body = byId("auditLogsTableBody");
  table.hidden = true;
  body.replaceChildren();
  setAuditLogsMessage("Loading audit records…");
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_audit_logs_v1");
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    if (!rows.length) {
      setAuditLogsMessage("No administrator actions have been recorded yet.");
      return;
    }
    rows.forEach((log) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        log.admin_user_id || "—",
        log.action || "—",
        log.entity_type || "—",
        log.entity_id || "—",
        log.details == null ? "—" : JSON.stringify(log.details),
        safeDate(log.created_at)
      ];
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = index === 1 ? "#20b86a" : "#dcebe1";
        td.style.overflowWrap = "anywhere";
        tr.append(td);
      });
      body.append(tr);
    });
    table.hidden = false;
    setAuditLogsMessage(rows.length + " audit record(s) found.");
  } catch (error) {
    console.error("Audit logs error:", error);
    setAuditLogsMessage("Audit logs could not be loaded. Check the database function and permissions.", true);
  }
}

function setProviderResearchHistoryMessage(text, isError = false) {
  const el = byId("providerResearchHistoryMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

function setProviderResearchFormMessage(text, isError = false) {
  const el = byId("providerResearchFormMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function loadProviderResearch() {
  const button = byId("providerResearchRefresh");
  const table = byId("providerResearchTable");
  const body = byId("providerResearchTableBody");
  button.disabled = true;
  table.hidden = true;
  body.replaceChildren();
  setProviderResearchHistoryMessage("Loading provider research…");

  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_provider_research_list_v1");
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];

    if (!rows.length) {
      setProviderResearchHistoryMessage("No provider research has been recorded yet. Add a finding above when reliable source material is available.");
      return;
    }

    const statusLabels = {
      unverified: "Unverified",
      under_review: "Under review",
      verified: "Verified against evidence",
      needs_follow_up: "Needs follow-up"
    };

    rows.forEach((record) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        safeDate(record.created_at),
        record.provider_code || "—",
        record.research_topic || "—",
        record.findings || "—",
        record.evidence_reference || "—",
        record.outstanding_questions || "—",
        statusLabels[record.verification_status] || record.verification_status || "—",
        record.recorded_by || "—"
      ];
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = String(value);
        td.style.padding = "12px 8px";
        td.style.color = index === 6 ? "#20b86a" : "#dcebe1";
        td.style.verticalAlign = "top";
        td.style.whiteSpace = "pre-wrap";
        td.style.overflowWrap = "anywhere";
        if (index === 6) td.style.fontWeight = "700";
        tr.append(td);
      });
      body.append(tr);
    });

    table.hidden = false;
    setProviderResearchHistoryMessage(rows.length + " provider research record(s) loaded.");
  } catch (error) {
    console.error("Provider research history error:", error);
    setProviderResearchHistoryMessage(
      error.message || "Provider research could not be loaded. Check the owner session and database function.",
      true
    );
  } finally {
    button.disabled = false;
  }
}

byId("providerResearchRefresh").addEventListener("click", loadProviderResearch);

byId("providerResearchTestCleanup").addEventListener("click", async () => {
  const button = byId("providerResearchTestCleanup");
  const confirmed = window.confirm(
    "Remove only the NEXUS workspace validation test record? Genuine provider research entries will not be affected."
  );
  if (!confirmed) return;

  button.disabled = true;
  setProviderResearchHistoryMessage("Checking owner permissions and removing the exact validation test entry…");
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_remove_research_test_v1");
    if (error) throw error;
    if (data !== true) throw new Error("The database did not confirm removal of the validation test entry.");
    await loadProviderResearch();
    setProviderResearchHistoryMessage("The exact workspace validation test entry was removed successfully.");
  } catch (error) {
    console.error("Provider research test cleanup error:", error);
    setProviderResearchHistoryMessage(
      error.message || "The validation test entry could not be removed. No deletion was confirmed.",
      true
    );
  } finally {
    button.disabled = false;
  }
});


byId("providerResearchForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = byId("providerResearchSubmit");
  button.disabled = true;
  setProviderResearchFormMessage("Checking owner permissions and saving research…");

  try {
    const providerCode = byId("providerResearchProvider").value;
    const topic = byId("providerResearchTopic").value.trim();
    const findings = byId("providerResearchFindings").value.trim();
    const evidence = byId("providerResearchEvidence").value.trim();
    const questions = byId("providerResearchQuestions").value.trim();
    const status = byId("providerResearchStatus").value;

    if (topic.length < 2 || topic.length > 150) {
      throw new Error("Research topic must be between 2 and 150 characters.");
    }
    if (findings.length < 2 || findings.length > 10000) {
      throw new Error("Findings must be between 2 and 10000 characters.");
    }

    const { data, error } = await supabaseClient.rpc(
      "nexus_admin_provider_research_record_v1",
      {
        p_provider_code: providerCode,
        p_research_topic: topic,
        p_findings: findings,
        p_evidence_reference: evidence || null,
        p_outstanding_questions: questions || null,
        p_verification_status: status
      }
    );

    if (error) throw error;
    if (typeof data !== "string" || !data) {
      throw new Error("The database did not confirm the saved research record.");
    }

    byId("providerResearchTopic").value = "";
    byId("providerResearchFindings").value = "";
    byId("providerResearchEvidence").value = "";
    byId("providerResearchQuestions").value = "";
    byId("providerResearchStatus").value = "unverified";

    setProviderResearchFormMessage("Research finding saved successfully. Refreshing research history…");
    await loadProviderResearch();
    setProviderResearchFormMessage("Research finding saved. Record ID: " + data);
  } catch (error) {
    console.error("Provider research recording error:", error);
    setProviderResearchFormMessage(
      error.message || "Research could not be saved. Check active owner access and the database function.",
      true
    );
  } finally {
    button.disabled = false;
  }
});

function setProviderMilestoneHistoryMessage(text, isError = false) {
  const el = byId("providerMilestoneHistoryMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function loadProviderMilestoneHistory() {
  const table = byId("providerMilestoneHistoryTable");
  const body = byId("providerMilestoneHistoryTableBody");
  table.hidden = true;
  body.replaceChildren();
  setProviderMilestoneHistoryMessage("Loading verified provider milestones…");
  try {
    const { data, error } = await supabaseClient.rpc("nexus_admin_provider_milestone_history_v1");
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    if (!rows.length) {
      setProviderMilestoneHistoryMessage("No provider milestones have been verified and recorded yet. This is expected until genuine evidence is available.");
      return;
    }
    rows.forEach((log) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const details = log.details && typeof log.details === "object" ? log.details : {};
      const values = [
        safeDate(log.created_at),
        log.entity_id || "—",
        details.milestone || "—",
        details.evidence_reference || "—",
        details.notes || "—",
        log.admin_user_id || "—"
      ];
      values.forEach((value) => {
        const td = document.createElement("td");
        td.textContent = String(value);
        td.style.padding = "12px 8px";
        td.style.color = "#dcebe1";
        td.style.overflowWrap = "anywhere";
        tr.append(td);
      });
      body.append(tr);
    });
    table.hidden = false;
    setProviderMilestoneHistoryMessage(rows.length + " verified provider milestone record(s) found.");
  } catch (error) {
    console.error("Provider milestone history error:", error);
    setProviderMilestoneHistoryMessage("Provider milestone history could not be loaded. Check the owner session and database function.", true);
  }
}

byId("providerMilestoneHistoryRefresh").addEventListener("click", loadProviderMilestoneHistory);



function setBrokerAccountsMessage(text, isError = false) {
  const el = byId("brokerAccountsMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function loadBrokerAccounts() {
  const button = byId("brokerAccountsRefresh");
  const table = byId("brokerAccountsTable");
  const body = byId("brokerAccountsTableBody");
  button.disabled = true;
  table.hidden = true;
  body.replaceChildren();
  setBrokerAccountsMessage("Loading eligible trading accounts…");
  try {
    const { data, error } = await supabaseClient.functions.invoke("nexus-broker-account-list", {
      body: {}
    });
    if (error) throw error;
    const accounts = Array.isArray(data?.accounts) ? data.accounts : [];
    if (!accounts.length) {
      setBrokerAccountsMessage("No eligible paid, active trading accounts were found.");
      return;
    }
    accounts.forEach((account) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        account.account_size == null ? "—" : "$" + Number(account.account_size).toLocaleString(),
        account.platform || "—",
        account.account_status || "—",
        account.initial_balance == null ? "—" : Number(account.initial_balance).toLocaleString(),
        account.current_balance == null ? "—" : Number(account.current_balance).toLocaleString(),
        account.current_equity == null ? "—" : Number(account.current_equity).toLocaleString(),
        safeDate(account.created_at)
      ];
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = index === 0 ? "#20b86a" : "#dcebe1";
        if (index === 2) {
          td.style.color = "#ffffff";
          td.style.fontWeight = "700";
        }
        tr.append(td);
      });
      body.append(tr);
    });
    table.hidden = false;
    setBrokerAccountsMessage(accounts.length + " eligible trading account(s) found.");
  } catch (error) {
    console.error("Broker account list error:", error);
    setBrokerAccountsMessage("Could not load broker accounts. Check the function deployment and administrator session, then refresh.", true);
  } finally {
    button.disabled = false;
  }
}

byId("brokerAccountsRefresh").addEventListener("click", loadBrokerAccounts);



function setProviderReadinessMessage(text, isError = false) {
  const el = byId("providerReadinessMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function loadBrokerProviderReadiness() {
  const button = byId("providerReadinessRefresh");
  const table = byId("providerReadinessTable");
  const body = byId("providerReadinessTableBody");
  button.disabled = true;
  table.hidden = true;
  body.replaceChildren();
  setProviderReadinessMessage("Loading MT5 provider readiness…");

  try {
    const { data: { session }, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session?.access_token) throw new Error("Administrator session is required.");

    const response = await fetch(SUPABASE_URL + "/functions/v1/nexus-broker-provider-readiness", {
      method: "GET",
      headers: {
        "Authorization": "Bearer " + session.access_token,
        "apikey": SUPABASE_PUBLISHABLE_KEY
      }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || "Provider readiness request was rejected (HTTP " + response.status + ").");
    }
    if (result.success !== true || !Array.isArray(result.providers)) {
      throw new Error("The provider readiness function returned an unexpected response.");
    }

    if (!result.providers.length) {
      setProviderReadinessMessage("No MT5 providers are registered yet.");
      return;
    }

    const milestones = [
      ["research_completed", "Research"],
      ["provider_contacted", "Contacted"],
      ["permission_confirmed", "Permitted use"],
      ["api_access_confirmed", "API access"],
      ["credentials_configured", "Credentials"],
      ["connection_tested", "Connection test"],
      ["genuine_mt5_data_verified", "Genuine MT5 data"]
    ];

    result.providers.forEach((provider) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const progress = Number(provider.readiness_percentage || 0);
      const completed = milestones
        .filter(([key]) => provider[key] === true)
        .map(([, label]) => label);
      const milestoneText = milestones.map(([key, label]) =>
        (provider[key] === true ? "✓ " : "○ ") + label
      ).join(" · ");
      const values = [
        (provider.provider_name || provider.provider_code || "—") + " (" + (provider.provider_code || "—") + ")",
        (Number(provider.completed_milestones || 0)) + "/7 · " + progress.toFixed(1) + "%",
        provider.readiness_stage || "—",
        provider.approval_status || "—",
        provider.connection_status || "—",
        milestoneText,
        provider.readiness_notes || "—"
      ];

      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = index === 1 ? "#20b86a" : "#dcebe1";
        td.style.verticalAlign = "top";
        td.style.overflowWrap = "anywhere";
        if (index === 1 || index === 3 || index === 4) td.style.fontWeight = "700";
        if (index === 5) td.style.minWidth = "310px";
        tr.append(td);
      });
      body.append(tr);
    });

    table.hidden = false;
    setProviderReadinessMessage(
      result.providers.length + " provider record(s) loaded. " +
      "Completed milestone evidence is shown; no provider is treated as connected unless its checks are verified."
    );
  } catch (error) {
    console.error("Broker provider readiness error:", error);
    setProviderReadinessMessage(
      error.message || "Provider readiness could not be loaded. Check the function deployment and administrator session.",
      true
    );
  } finally {
    button.disabled = false;
  }
}

byId("providerReadinessRefresh").addEventListener("click", loadBrokerProviderReadiness);


function setProviderMilestoneMessage(text, isError = false) {
  const el = byId("providerMilestoneMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

byId("providerMilestoneForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = byId("providerMilestoneSubmit");
  button.disabled = true;
  setProviderMilestoneMessage("Checking permissions and recording milestone…");

  try {
    const providerCode = byId("providerMilestoneProvider").value;
    const milestone = byId("providerMilestoneName").value;
    const evidence = byId("providerMilestoneEvidence").value.trim();
    const notes = byId("providerMilestoneNotes").value.trim();

    if (!evidence) throw new Error("An evidence reference is required.");

    const { data, error } = await supabaseClient.rpc(
      "nexus_admin_record_provider_milestone_v1",
      {
        p_provider_code: providerCode,
        p_milestone: milestone,
        p_evidence_reference: evidence,
        p_notes: notes || null
      }
    );

    if (error) throw error;
    if (data?.success !== true) {
      throw new Error("The database did not confirm the milestone update.");
    }

    byId("providerMilestoneEvidence").value = "";
    byId("providerMilestoneNotes").value = "";
    setProviderMilestoneMessage(
      "Milestone recorded for " + data.provider_code + ": " + data.milestone + ". Refreshing readiness…"
    );
    await loadBrokerProviderReadiness();
    await loadProviderMilestoneHistory();
    setProviderMilestoneMessage(
      "Milestone successfully recorded for " + data.provider_code + ": " + data.milestone + "."
    );
  } catch (error) {
    console.error("Provider milestone recording error:", error);
    setProviderMilestoneMessage(
      error.message || "Milestone could not be recorded. Check owner access and evidence, then try again.",
      true
    );
  } finally {
    button.disabled = false;
  }
});


function setBrokerAuditMessage(text, isError = false) {
  const el = byId("brokerAuditMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function loadBrokerAuditEvents() {
  const button = byId("brokerAuditRefresh");
  const table = byId("brokerAuditTable");
  const body = byId("brokerAuditTableBody");
  button.disabled = true;
  table.hidden = true;
  body.replaceChildren();
  setBrokerAuditMessage("Loading broker connection events…");
  try {
    const { data: { session }, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session?.access_token) throw new Error("Administrator session is required.");

    const response = await fetch(SUPABASE_URL + "/functions/v1/nexus-broker-audit-list", {
      method: "GET",
      headers: {
        "Authorization": "Bearer " + session.access_token,
        "apikey": SUPABASE_PUBLISHABLE_KEY
      }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || "The broker audit request was rejected (HTTP " + response.status + ").");
    }
    if (result.success !== true || !Array.isArray(result.events)) {
      throw new Error("The broker audit function returned an unexpected response.");
    }

    if (!result.events.length) {
      setBrokerAuditMessage("No broker gateway events have been recorded yet. This is expected until an authenticated test request reaches the gateway.");
      return;
    }

    result.events.forEach((event) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        safeDate(event.created_at),
        event.trading_account_id || "—",
        event.provider || "—",
        event.event_type || "—",
        event.event_status || "—",
        event.external_account_id || "—",
        event.error_code || "—",
        event.event_details == null ? "—" : JSON.stringify(event.event_details)
      ];
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = index === 4 ? "#ffffff" : "#dcebe1";
        if (index === 4) td.style.fontWeight = "700";
        td.style.overflowWrap = "anywhere";
        tr.append(td);
      });
      body.append(tr);
    });
    table.hidden = false;
    setBrokerAuditMessage(result.count + " broker gateway event(s) returned (maximum " + result.limit + ").");
  } catch (error) {
    console.error("Broker gateway audit error:", error);
    setBrokerAuditMessage(error.message || "Broker gateway audit events could not be loaded.", true);
  } finally {
    button.disabled = false;
  }
}

byId("brokerAuditRefresh").addEventListener("click", loadBrokerAuditEvents);

function setBrokerSecurityAuditMessage(text, isError = false) {
  const el = byId("brokerSecurityAuditMessage");
  el.textContent = text;
  el.className = isError ? "notice message error" : "notice";
  el.hidden = false;
}

async function loadBrokerSecurityAuditEvents() {
  const button = byId("brokerSecurityAuditRefresh");
  const table = byId("brokerSecurityAuditTable");
  const body = byId("brokerSecurityAuditTableBody");
  button.disabled = true;
  table.hidden = true;
  body.replaceChildren();
  setBrokerSecurityAuditMessage("Loading gateway security events…");
  try {
    const { data: { session }, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session?.access_token) throw new Error("Administrator session is required.");

    const response = await fetch(SUPABASE_URL + "/functions/v1/nexus-broker-security-audit-list", {
      method: "GET",
      headers: {
        "Authorization": "Bearer " + session.access_token,
        "apikey": SUPABASE_PUBLISHABLE_KEY
      }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || "The security audit request was rejected (HTTP " + response.status + ").");
    }
    if (result.success !== true || !Array.isArray(result.events)) {
      throw new Error("The security audit function returned an unexpected response.");
    }

    if (!result.events.length) {
      setBrokerSecurityAuditMessage("No rejected gateway requests have been recorded yet.");
      return;
    }

    result.events.forEach((event) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--line)";
      const values = [
        safeDate(event.created_at),
        event.event_type || "—",
        event.event_status || "—",
        event.error_code || "—",
        event.event_details == null ? "—" : JSON.stringify(event.event_details)
      ];
      values.forEach((value, index) => {
        const td = document.createElement("td");
        td.textContent = value;
        td.style.padding = "12px 8px";
        td.style.color = index === 2 ? "#ffffff" : "#dcebe1";
        if (index === 2) td.style.fontWeight = "700";
        td.style.overflowWrap = "anywhere";
        tr.append(td);
      });
      body.append(tr);
    });
    table.hidden = false;
    setBrokerSecurityAuditMessage(result.count + " security event(s) returned (maximum " + result.limit + ").");
  } catch (error) {
    console.error("Broker security audit error:", error);
    setBrokerSecurityAuditMessage(error.message || "Gateway security events could not be loaded.", true);
  } finally {
    button.disabled = false;
  }
}

byId("brokerSecurityAuditRefresh").addEventListener("click", loadBrokerSecurityAuditEvents);

function showAdmin(role, user) {
  loginPanel.hidden = true;
  adminPanel.hidden = false;
  byId("adminEmail").textContent = user.email || "Authenticated administrator";
  byId("adminRole").textContent = role;
  loadAdminOverview();
  loadTraders();
  loadChallenges();
  loadPayments();
  loadPayouts();
  loadRiskMonitoring();
  loadBrokerAccounts();
  loadBrokerProviderReadiness();
  loadProviderResearch();
  loadProviderMilestoneHistory();
  loadBrokerAuditEvents();
  loadBrokerSecurityAuditEvents();
  loadAuditLogs();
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
