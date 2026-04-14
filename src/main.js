// Import Tauri APIs (will work when running inside Tauri)
let tauriWindow = null;
let tauriWebviewWindow = null;

async function initTauriAPIs() {
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    tauriWindow = getCurrentWindow();
  } catch {
    console.log("Running in browser mode (Tauri APIs not available)");
  }
}

// ===== State =====
const state = {
  currentUrl: "",
  history: [],
  historyIndex: -1,
  bookmarks: JSON.parse(localStorage.getItem("bookmarks") || "[]"),
  sidebarOpen: true,
  isLoading: false,
  embeddedWebviewWindow: null,
};

// ===== DOM References =====
const urlInput = document.getElementById("url-input");
const btnBack = document.getElementById("btn-back");
const btnForward = document.getElementById("btn-forward");
const btnRefresh = document.getElementById("btn-refresh");
const btnHome = document.getElementById("btn-home");
const btnGo = document.getElementById("btn-go");
const btnMinimize = document.getElementById("btn-minimize");
const btnMaximize = document.getElementById("btn-maximize");
const btnClose = document.getElementById("btn-close");
const btnToggleSidebar = document.getElementById("btn-toggle-sidebar");
const btnToggleSidebarShow = document.getElementById("btn-toggle-sidebar-show");
const btnBookmarkPage = document.getElementById("btn-bookmark-page");
const btnAddBookmark = document.getElementById("btn-add-bookmark");
const sidebar = document.getElementById("sidebar");
const bookmarkList = document.getElementById("bookmark-list");
const homePage = document.getElementById("home-page");
const mainWebview = document.getElementById("main-webview");
const loadingOverlay = document.getElementById("loading-overlay");
const statusText = document.getElementById("status-text");
const pageTitle = document.getElementById("page-title");
const urlIcon = document.getElementById("url-icon");
const homeSearch = document.getElementById("home-search");
const btnHomeSearch = document.getElementById("btn-home-search");

// ===== Navigation Functions =====
function showHomePage() {
  homePage.classList.remove("hidden");
  mainWebview.classList.add("hidden");
  urlInput.value = "";
  state.currentUrl = "";
  statusText.textContent = "Sẵn sàng";
  pageTitle.textContent = "";
  updateNavButtons();
  setUrlIcon(false);
}

function navigateTo(url) {
  if (!url || url.trim() === "") return;

  // Auto-add protocol
  let finalUrl = url.trim();
  if (finalUrl === "home" || finalUrl === "") {
    showHomePage();
    return;
  }
  if (!finalUrl.startsWith("http://") && !finalUrl.startsWith("https://") && !finalUrl.startsWith("file://")) {
    // Check if it's a search query or URL
    if (finalUrl.includes(".") && !finalUrl.includes(" ")) {
      finalUrl = "https://" + finalUrl;
    } else {
      finalUrl = `https://www.google.com/search?q=${encodeURIComponent(finalUrl)}`;
    }
  }

  // Add to history
  if (state.historyIndex < state.history.length - 1) {
    state.history = state.history.slice(0, state.historyIndex + 1);
  }
  state.history.push(finalUrl);
  state.historyIndex = state.history.length - 1;

  loadUrl(finalUrl);
}

async function loadUrl(url) {
  state.currentUrl = url;
  urlInput.value = url;

  // Show loading
  setLoading(true);
  statusText.textContent = `Đang kết nối đến ${new URL(url).hostname}...`;

  // Hide home, show webview
  homePage.classList.add("hidden");
  mainWebview.classList.remove("hidden");

  // Update URL icon (https = secure)
  setUrlIcon(url.startsWith("https://"));

  // In Tauri, we use WebviewWindow to open URL in embedded webview
  // For the demo in browser, we use the webview element
  try {
    if (tauriWindow) {
      // Tauri native: create a new WebviewWindow or use webview plugin
      await loadInTauriWebview(url);
    } else {
      // Browser fallback: use iframe (limited by CORS)
      loadInIframe(url);
    }
  } catch (err) {
    showError(err.message);
  }

  updateNavButtons();
}

async function loadInTauriWebview(url) {
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    const hostname = new URL(url).hostname;
    const title = `${hostname} - WebView Browser`;

    await invoke("open_url_in_webview", { url, title });
    setLoading(false);
    statusText.textContent = `Đã mở: ${hostname}`;
    pageTitle.textContent = hostname;
  } catch (err) {
    console.warn("Tauri invoke failed, falling back to iframe:", err);
    loadInIframe(url);
  }
}

function loadInIframe(url) {
  // Use iframe as fallback
  mainWebview.src = url;
  mainWebview.onload = () => {
    setLoading(false);
    statusText.textContent = `Đã tải: ${url}`;
    try {
      pageTitle.textContent = mainWebview.contentDocument?.title || "";
    } catch {
      pageTitle.textContent = new URL(url).hostname;
    }
  };
  mainWebview.onerror = () => {
    showError("Không thể tải trang. Có thể do chính sách bảo mật (CORS).");
  };
  // Fallback timeout
  setTimeout(() => {
    if (state.isLoading) setLoading(false);
  }, 10000);
}

function showError(message) {
  setLoading(false);
  statusText.textContent = `Lỗi: ${message}`;
}

function setLoading(loading) {
  state.isLoading = loading;
  loadingOverlay.classList.toggle("hidden", !loading);
}

function setUrlIcon(isSecure) {
  const secureIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>`;
  const globeIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 010 20M12 2a15.3 15.3 0 000 20"/></svg>`;
  urlIcon.innerHTML = isSecure ? secureIcon : globeIcon;
  urlIcon.className = "url-icon" + (isSecure ? " secure" : "");
}

function updateNavButtons() {
  btnBack.disabled = state.historyIndex <= 0;
  btnForward.disabled = state.historyIndex >= state.history.length - 1;
}

// ===== Bookmarks =====
function renderBookmarks() {
  bookmarkList.innerHTML = "";
  if (state.bookmarks.length === 0) {
    bookmarkList.innerHTML = `<div style="padding: 20px 12px; text-align: center; color: var(--text-muted); font-size: 12px;">Chưa có bookmark nào</div>`;
    return;
  }
  state.bookmarks.forEach((bm, i) => {
    const item = document.createElement("div");
    item.className = "bookmark-item";
    const initial = bm.name.charAt(0).toUpperCase();
    item.innerHTML = `
      <div class="bm-icon">${initial}</div>
      <span class="bm-name" title="${bm.url}">${bm.name}</span>
      <button class="bm-delete" title="Xóa" onclick="deleteBookmark(${i}, event)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12">
          <path d="M18 6L6 18M6 6l12 12"/>
        </svg>
      </button>
    `;
    item.addEventListener("click", () => navigateTo(bm.url));
    bookmarkList.appendChild(item);
  });
}

window.deleteBookmark = function (index, e) {
  e.stopPropagation();
  state.bookmarks.splice(index, 1);
  saveBookmarks();
  renderBookmarks();
};

function saveBookmarks() {
  localStorage.setItem("bookmarks", JSON.stringify(state.bookmarks));
}

function addBookmark(name, url) {
  const exists = state.bookmarks.find((b) => b.url === url);
  if (!exists) {
    state.bookmarks.push({ name, url });
    saveBookmarks();
    renderBookmarks();
  }
}

// ===== Bookmark Modal =====
function showAddBookmarkModal(url, suggestedName) {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `
    <div class="modal">
      <h3>Thêm Bookmark</h3>
      <input type="text" id="bm-name-input" placeholder="Tên bookmark" value="${suggestedName || ""}" />
      <input type="text" id="bm-url-input" placeholder="URL" value="${url || ""}" />
      <div class="modal-actions">
        <button class="btn-secondary" id="bm-cancel">Hủy</button>
        <button class="btn-primary" id="bm-save">Lưu</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  const nameInput = overlay.querySelector("#bm-name-input");
  nameInput.focus();
  nameInput.select();

  overlay.querySelector("#bm-cancel").onclick = () => overlay.remove();
  overlay.querySelector("#bm-save").onclick = () => {
    const name = overlay.querySelector("#bm-name-input").value.trim();
    const bmUrl = overlay.querySelector("#bm-url-input").value.trim();
    if (name && bmUrl) {
      addBookmark(name, bmUrl);
      overlay.remove();
    }
  };
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.remove();
  });
  overlay.querySelector("#bm-name-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") overlay.querySelector("#bm-save").click();
    if (e.key === "Escape") overlay.remove();
  });
}

// ===== Window Controls =====
async function setupWindowControls() {
  if (!tauriWindow) return;
  btnMinimize.addEventListener("click", () => tauriWindow.minimize());
  btnMaximize.addEventListener("click", async () => {
    const maximized = await tauriWindow.isMaximized();
    maximized ? tauriWindow.unmaximize() : tauriWindow.maximize();
  });
  btnClose.addEventListener("click", () => tauriWindow.close());
}

// ===== Event Listeners =====
function setupEventListeners() {
  // URL navigation
  urlInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") navigateTo(urlInput.value);
    if (e.key === "Escape") urlInput.blur();
  });
  urlInput.addEventListener("focus", () => {
    urlInput.select();
  });
  btnGo.addEventListener("click", () => navigateTo(urlInput.value));

  // Back / Forward
  btnBack.addEventListener("click", () => {
    if (state.historyIndex > 0) {
      state.historyIndex--;
      const url = state.history[state.historyIndex];
      if (url) loadUrl(url);
      else showHomePage();
    }
  });

  btnForward.addEventListener("click", () => {
    if (state.historyIndex < state.history.length - 1) {
      state.historyIndex++;
      loadUrl(state.history[state.historyIndex]);
    }
  });

  btnRefresh.addEventListener("click", () => {
    if (state.currentUrl) loadUrl(state.currentUrl);
    else location.reload();
  });

  btnHome.addEventListener("click", showHomePage);

  // Sidebar toggle
  btnToggleSidebar.addEventListener("click", () => {
    state.sidebarOpen = false;
    sidebar.classList.add("collapsed");
    btnToggleSidebarShow.style.display = "flex";
  });

  btnToggleSidebarShow.addEventListener("click", () => {
    state.sidebarOpen = true;
    sidebar.classList.remove("collapsed");
    btnToggleSidebarShow.style.display = "none";
  });

  // Bookmark
  btnBookmarkPage.addEventListener("click", () => {
    const url = state.currentUrl || window.location.href;
    const name = pageTitle.textContent || new URL(url).hostname;
    showAddBookmarkModal(url, name);
  });

  btnAddBookmark.addEventListener("click", () => {
    showAddBookmarkModal(state.currentUrl || "https://", "");
  });

  // Home search
  btnHomeSearch.addEventListener("click", () => {
    navigateTo(homeSearch.value);
  });
  homeSearch.addEventListener("keydown", (e) => {
    if (e.key === "Enter") navigateTo(homeSearch.value);
  });

  // Quick links
  document.querySelectorAll(".quick-link").forEach((el) => {
    el.addEventListener("click", () => navigateTo(el.dataset.url));
  });

  // Initially hide the show-sidebar button
  btnToggleSidebarShow.style.display = "none";

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "l") {
      e.preventDefault();
      urlInput.focus();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "r") {
      e.preventDefault();
      if (state.currentUrl) loadUrl(state.currentUrl);
    }
    if (e.altKey && e.key === "ArrowLeft") {
      e.preventDefault();
      btnBack.click();
    }
    if (e.altKey && e.key === "ArrowRight") {
      e.preventDefault();
      btnForward.click();
    }
  });
}

// ===== Init =====
async function init() {
  await initTauriAPIs();
  setupWindowControls();
  setupEventListeners();
  renderBookmarks();

  // Default bookmarks if first launch
  if (state.bookmarks.length === 0) {
    const defaults = [
      { name: "Google", url: "https://www.google.com" },
      { name: "GitHub", url: "https://github.com" },
      { name: "Tauri", url: "https://tauri.app" },
    ];
    defaults.forEach((b) => state.bookmarks.push(b));
    saveBookmarks();
    renderBookmarks();
  }

  updateNavButtons();

  // Show platform info in status bar
  try {
    if (tauriWindow) {
      const { invoke } = await import("@tauri-apps/api/core");
      const info = await invoke("get_platform_info");
      const platformLabel = document.createElement("span");
      platformLabel.textContent = `${info.os} / ${info.arch}`;
      platformLabel.style.cssText = "opacity: 0.6; font-size: 11px;";
      document.querySelector(".statusbar-right").prepend(platformLabel);
    }
  } catch {
    // Running in browser mode, ignore
  }
}

init();
