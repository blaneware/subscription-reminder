(function () {
  var choice = "auto";
  try {
    var saved = localStorage.getItem("trial-alarm-theme");
    if (saved === "light" || saved === "dark" || saved === "auto") choice = saved;
  } catch (e) {}
  var dark = choice === "dark" || (choice !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  var root = document.documentElement;
  root.setAttribute("data-theme", choice);
  root.style.colorScheme = dark ? "dark" : "light";
})();
