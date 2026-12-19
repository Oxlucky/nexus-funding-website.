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
