// Runs before the first paint, so dark mode never flashes white (ROADMAP.md §16 phase 7-B41).
try {
  var s = (JSON.parse(localStorage.getItem("grapplive-settings")) || {}).state || {};
  var d = document.documentElement;
  var t = s.theme || "dark";
  if (t === "system") t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  d.dataset.theme = t;
  d.dataset.text = s.textSize || "normal";
} catch {
  document.documentElement.dataset.theme = "dark";
}
