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


// Show the Admin Portal link only for the verified owner account.
(async function setupOwnerAdminLink() {
  const nav = document.querySelector(".main-nav");
  if (!nav || !window.supabase) return;

  const SUPABASE_URL = "https://envtjllyrktyuhqazqmo.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WUPyeknbVARFOtlrql4TMA_mMaGmlMU";
  const publicClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

  async function updateAdminLink() {
    const existing = document.getElementById("ownerAdminLink");
    if (existing) existing.remove();

    const { data: { session }, error: sessionError } = await publicClient.auth.getSession();
    if (sessionError || !session || (session.user.email || "").toLowerCase() !== "odoyolucky03@gmail.com") return;

    const { data: role, error: roleError } = await publicClient.rpc("nexus_current_admin_role_v1");
    if (roleError || !role) return;

    const link = document.createElement("a");
    link.id = "ownerAdminLink";
    link.href = "admin.html";
    link.textContent = "Admin";
    link.setAttribute("aria-label", "Open NEXUS FUNDING Admin Portal");
    nav.appendChild(link);
  }

  await updateAdminLink();
  publicClient.auth.onAuthStateChange(() => {
    updateAdminLink();
  });
})();
