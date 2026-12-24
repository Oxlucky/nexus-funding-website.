const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".main-nav");
if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const isOpen = navigation.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.textContent = isOpen ? "✕" : "☰";
  });
  navigation.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    navigation.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.textContent = "☰";
  }));
}
document.querySelectorAll(".faq-list details").forEach(item => {
  item.addEventListener("toggle", () => {
    const symbol = item.querySelector("summary span");
    if (symbol) symbol.textContent = item.open ? "−" : "+";
  });
});
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();


// Show the Admin Portal link only when the owner Gmail is signed in.
// The Admin Portal independently enforces the database admin-role check.
(async function setupOwnerAdminLink() {
  const nav = document.querySelector(".main-nav");
  if (!nav || !window.supabase) return;

  const SUPABASE_URL = "https://envtjllyrktyuhqazqmo.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WUPyeknbVARFOtlrql4TMA_mMaGmlMU";
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const OWNER_EMAIL = "odoyolucky03@gmail.com";

  async function updateAdminLink() {
    const { data, error } = await client.auth.getSession();
    const signedInOwner = !error && data.session &&
      (data.session.user.email || "").toLowerCase() === OWNER_EMAIL;

    let link = document.getElementById("ownerAdminLink");
    if (!signedInOwner) {
      if (link) link.remove();
      return;
    }

    if (!link) {
      link = document.createElement("a");
      link.id = "ownerAdminLink";
      link.href = "admin.html";
      link.textContent = "Admin";
      link.setAttribute("aria-label", "Open NEXUS FUNDING Admin Portal");
      nav.appendChild(link);
    }
  }

  await updateAdminLink();
  client.auth.onAuthStateChange(() => {
    // Defer the session read until after Supabase finishes its auth callback.
    Promise.resolve().then(updateAdminLink);
  });
})();
