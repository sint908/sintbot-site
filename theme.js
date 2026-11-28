/* Light and dark. A line in each page's head has already set data-theme on <html> before the first paint; this file keeps it in step with the
   system while the reader has made no choice, and draws the three-position switch in the foot: automatic, light, dark.
   The choice stays in this browser (localStorage "sintbot-theme"); nothing is sent anywhere. */
(() => {
  "use strict";
  const KEY = "sintbot-theme", root = document.documentElement;
  const system = window.matchMedia("(prefers-color-scheme: dark)"), reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const choice = () => { try { const value = localStorage.getItem(KEY); return value === "dark" || value === "light" ? value : "auto"; } catch (error) { return "auto"; } };
  const glyphs = {
    auto: '<circle cx="8" cy="8" r="5.25"/><path d="M8 2.75a5.25 5.25 0 0 1 0 10.5z" fill="currentColor" stroke="none"/>',
    light: '<circle cx="8" cy="8" r="2.75"/><path d="M8 1.4v1.7M8 12.9v1.7M1.4 8h1.7M12.9 8h1.7M3.33 3.33l1.2 1.2M11.47 11.47l1.2 1.2M3.33 12.67l1.2-1.2M11.47 4.53l1.2-1.2"/>',
    dark: '<path d="M13.1 9.7A5.6 5.6 0 1 1 6.3 2.9a4.5 4.5 0 0 0 6.8 6.8z"/>',
  };
  const words = {
    en: { group: "Appearance", auto: "Appearance: same as the system", light: "Appearance: light", dark: "Appearance: dark" },
    zh: { group: "外观", auto: "外观：跟随系统", light: "外观：浅色", dark: "外观：深色" },
  };
  const group = document.createElement("div"), buttons = [];
  group.className = "theme-switch"; group.setAttribute("role", "group");
  for (const name of ["auto", "light", "dark"]) {
    const button = document.createElement("button");
    button.type = "button"; button.dataset.themeChoice = name;
    button.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>`;
    button.addEventListener("click", () => {
      try { if (name === "auto") localStorage.removeItem(KEY); else localStorage.setItem(KEY, name); } catch (error) {}
      // The whole page changes at once; where the browser can, the two states are cross-faded.
      if (document.startViewTransition && !reduced.matches) document.startViewTransition(apply); else apply();
    });
    buttons.push(button); group.append(button);
  }
  function label() {
    const text = words[/^zh/.test(root.lang) ? "zh" : "en"];
    group.setAttribute("aria-label", text.group);
    buttons.forEach(button => { const value = text[button.dataset.themeChoice]; button.setAttribute("aria-label", value); button.title = value; });
  }
  function apply() {
    const chosen = choice(), theme = chosen === "auto" ? (system.matches ? "dark" : "light") : chosen;
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" ? "#0c0c0d" : "#e8e8e8";
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.themeChoice === chosen)));
  }
  function mount() {
    const picker = document.querySelector(".foot .language-picker, .guide-footer .language-picker"), page = document.querySelector("main.doc");
    if (picker) picker.after(group);
    else if (page) { const row = document.createElement("p"); row.className = "doc__theme"; row.append(group); page.append(row); }
    else return;
    label(); apply();
  }
  system.addEventListener("change", apply);
  // Another tab changed the choice.
  window.addEventListener("storage", event => { if (event.key === KEY) apply(); });
  document.addEventListener("sintbot:languagechange", label);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true }); else mount();
})();
