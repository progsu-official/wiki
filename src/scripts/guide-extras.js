document.addEventListener("click", (e) => {
  const b = e.target.closest("button.lv");
  if (!b) return;
  document.querySelectorAll("button.lv").forEach((x) => x.classList.toggle("cur", x === b));
  document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.dataset.lv !== b.dataset.lv));
});
document.querySelectorAll("input[data-k]").forEach((i) => {
  try {
    i.checked = localStorage.getItem(i.dataset.k) === "1";
  } catch (e) {}
  i.addEventListener("change", () => {
    try {
      localStorage.setItem(i.dataset.k, i.checked ? "1" : "0");
    } catch (e) {}
  });
});
function reveal() {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  const box = target && target.closest("details.vault");
  if (box && !box.open) {
    box.open = true;
    target.scrollIntoView();
  }
}
addEventListener("hashchange", reveal);
reveal();
