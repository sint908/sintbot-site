/* Desktop download button: offer the disk image for this Mac's chip.
   Chrome and Edge report the architecture; other browsers are read from the
   WebGL renderer name. Nothing is stored or sent: the choice only changes the
   link, and the click is counted like any download (track.js). When the chip
   cannot be told (Safari, or not a Mac) the Apple silicon image is offered and
   the other one is one click away. On Windows, a box that carries
   data-dl-win (the homepage) becomes the Windows installer key with a key to
   the PowerShell route beside it; elsewhere (the guide's macOS section) a
   Windows visitor is pointed to the Windows section. */
(() => {
  const TEXT = {
    en: { arm: "Apple silicon", intel: "Intel", toIntel: "Intel Mac? Get the Intel version", toArm: "Apple silicon Mac? Get that version", other: "For Macs with macOS 12 or later.", win: "The app is for Macs.", winLink: "Install on Windows",
      winKey: "Download for Windows", winTerm: "Install from terminal", winNote: "On first run, if Windows shows “Windows protected your PC”, choose More info, then Run anyway.", winGuide: "Windows install guide" },
    zh: { arm: "M 芯片", intel: "Intel 芯片", toIntel: "Intel 芯片的 Mac？下载 Intel 版", toArm: "M 芯片的 Mac？下载 M 芯片版", other: "适用于 macOS 12 及以上的 Mac。", win: "桌面 App 只有 Mac 版。", winLink: "在 Windows 上安装",
      winKey: "下载 Windows 版", winTerm: "用终端安装", winNote: "第一次运行时如果提示「Windows 已保护你的电脑」，点「更多信息」→「仍要运行」。", winGuide: "Windows 安装说明" },
  };
  const boxes = [...document.querySelectorAll("[data-dl]")];
  if (!boxes.length) return;
  const ua = navigator.userAgent;
  const isMac = /Macintosh|Mac OS X/.test(ua) && !/iPhone|iPad|iPod/.test(ua) && !(navigator.maxTouchPoints > 1);
  const isWin = /Windows NT/.test(ua);
  let arch = "arm";

  const lang = () => (document.documentElement.lang || "en").startsWith("zh") ? "zh" : "en";
  const guideLink = (text) => {
    const a = document.createElement("a");
    a.className = "dl__switch";
    a.href = (lang() === "zh" ? "/zh" : "") + "/guide/install/#windows";
    a.textContent = text;
    return a;
  };

  // Windows visitors on a box with data-dl-win: the installer key, a terminal key beside it, the first-run note under both.
  function toWindows(box) {
    const link = box.querySelector("[data-dl-link]");
    link.href = box.dataset.dlWin;
    const label = link.querySelector("[data-i18n]");
    if (label) label.setAttribute("data-i18n", "desktop.download.win"); // app.js keeps it in the page language
    box.querySelector("[data-dl-chip]").hidden = true;
    box.querySelector("[data-dl-switch]").hidden = true;
    const keys = document.createElement("span");
    keys.className = "dl__keys";
    link.before(keys);
    keys.append(link);
    const term = document.createElement("a");
    term.className = "btn btn--ghost";
    term.href = "#install-win";
    term.setAttribute("data-i18n", "desktop.terminal.win");
    keys.append(term);
    box.classList.add("dl--win");
  }

  function render() {
    const t = TEXT[lang()];
    boxes.forEach((box) => {
      const link = box.querySelector("[data-dl-link]");
      const note = box.querySelector("[data-dl-note]");
      if (box.classList.contains("dl--win")) {
        (link.querySelector("[data-i18n]") || link).textContent = t.winKey;
        box.querySelector('[data-i18n="desktop.terminal.win"]').textContent = t.winTerm;
        note.textContent = t.winNote + (lang() === "zh" ? "" : " ");
        note.append(guideLink(t.winGuide));
        note.hidden = false;
        return;
      }
      const arm = link.dataset.dlArm || (link.dataset.dlArm = link.href);
      const intel = arm.replace(/_aarch64\.dmg$/, "_x64.dmg");
      link.href = arch === "intel" ? intel : arm;
      box.querySelector("[data-dl-chip]").textContent = t[arch];
      const other = box.querySelector("[data-dl-switch]");
      other.textContent = arch === "intel" ? t.toArm : t.toIntel;
      other.href = arch === "intel" ? arm : intel; // still a real link without this script
      note.textContent = isMac ? "" : isWin ? t.win + (lang() === "zh" ? "" : " ") : t.other;
      if (isWin) note.append(guideLink(t.winLink)); // a Windows visitor is shown the way in, not only told the app is for Macs
      note.hidden = isMac;
    });
  }

  function fromRenderer() {
    try {
      const gl = document.createElement("canvas").getContext("webgl");
      const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
      const lose = gl && gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
      if (/Apple M\d/i.test(name)) return "arm";
      if (/Intel|AMD|Radeon|NVIDIA/i.test(name)) return "intel";
    } catch (_) { /* unknown */ }
    return null;
  }

  async function detect() {
    if (!isMac) return null;
    try {
      const d = navigator.userAgentData;
      if (d && d.getHighEntropyValues) {
        const { architecture } = await d.getHighEntropyValues(["architecture"]);
        if (architecture === "x86") return "intel";
        if (architecture === "arm") return "arm";
      }
    } catch (_) { /* fall through */ }
    return fromRenderer();
  }

  // The switch changes the button, it does not download (nor count as a download).
  boxes.forEach((box) => box.querySelector("[data-dl-switch]").addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
    event.preventDefault();
    event.stopPropagation();
    arch = arch === "intel" ? "arm" : "intel";
    render();
  }));
  if (isWin) boxes.filter((box) => box.dataset.dlWin).forEach(toWindows);
  document.addEventListener("sintbot:languagechange", render);
  render();
  detect().then((found) => { if (found && found !== arch) { arch = found; render(); } });
})();
