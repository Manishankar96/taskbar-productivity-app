// Light / dark look, saved on this device. Dark (Spider-Man) is the default.
const KEY = "taskbar-color-mode";

export function getColorMode() {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyColorMode(mode = getColorMode()) {
  document.documentElement.dataset.mode = mode;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", mode === "light" ? "#f4f6fb" : "#05060a");
}

export function setColorMode(mode) {
  const value = mode === "light" ? "light" : "dark";
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // storage blocked: still apply for this visit
  }
  applyColorMode(value);
  window.dispatchEvent(new CustomEvent("taskbar-color-mode", { detail: value }));
}
