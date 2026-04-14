# Tauri WebView Browser

Ứng dụng desktop nhúng WebView đa nền tảng được xây dựng với **Tauri v2** + Vanilla JS.

## Tính năng

- Nhúng WebView native (WebKit trên macOS/Linux, WebView2 trên Windows)
- Điều hướng URL với lịch sử Back/Forward
- Bookmark quản lý trang web yêu thích
- Quick links tại trang chủ
- Giao diện tối hiện đại, tùy chỉnh titlebar
- Hỗ trợ phím tắt (Ctrl+L, Ctrl+R, Alt+←/→)
- Hiển thị thông tin nền tảng (OS/Arch)
- Tương thích: **macOS**, **Windows**, **Linux**

## Yêu cầu hệ thống

### Tất cả nền tảng
- [Node.js](https://nodejs.org/) v18+
- [Rust](https://rustup.rs/) (stable)

### macOS
- Xcode Command Line Tools: `xcode-select --install`

### Windows
- [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
- [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) (có sẵn trên Windows 11)

### Linux (Ubuntu/Debian)
```bash
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev libappindicator3-dev \
  librsvg2-dev patchelf build-essential curl wget file \
  libssl-dev libgtk-3-dev libayatana-appindicator3-dev
```

## Cài đặt

### Bước 1: Cài Rust
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env
```

### Bước 2: Cài dependencies
```bash
npm install
```

### Bước 3: Chạy ở chế độ phát triển
```bash
npm run tauri dev
```

### Bước 4: Build ứng dụng
```bash
npm run tauri build
```

File cài đặt sẽ được tạo trong `src-tauri/target/release/bundle/`.

## Cấu trúc project

```
TaurinAppTest/
├── index.html              # Trang chủ HTML
├── src/
│   ├── main.js             # Logic frontend + Tauri API calls
│   └── style.css           # Giao diện tối hiện đại
├── src-tauri/
│   ├── src/
│   │   ├── main.rs         # Entry point (Windows no-console)
│   │   └── lib.rs          # Tauri commands: open_url_in_webview, etc.
│   ├── capabilities/
│   │   └── default.json    # Permissions configuration
│   ├── Cargo.toml          # Rust dependencies
│   ├── build.rs            # Tauri build script
│   └── tauri.conf.json     # Cấu hình app (window, bundle, security)
├── vite.config.js          # Vite build config
└── package.json            # Node.js dependencies
```

## Tùy chỉnh

### Đổi tên/icon ứng dụng
Sửa trong `src-tauri/tauri.conf.json`:
```json
{
  "productName": "Tên App Của Bạn",
  "identifier": "com.company.appname"
}
```

### Thêm trang mặc định
Sửa trong `src/main.js` phần `quick-links` và `defaults`:
```js
const defaults = [
  { name: "Tên trang", url: "https://example.com" },
];
```

### Kích thước cửa sổ
Sửa trong `src-tauri/tauri.conf.json` phần `windows`:
```json
{
  "width": 1280,
  "height": 800,
  "minWidth": 800,
  "minHeight": 600
}
```

## Phím tắt

| Phím | Chức năng |
|------|-----------|
| `Ctrl+L` / `Cmd+L` | Focus URL bar |
| `Ctrl+R` / `Cmd+R` | Reload trang |
| `Alt+←` | Quay lại |
| `Alt+→` | Tiến tới |
| `Enter` (trong URL bar) | Điều hướng |

## Kiến trúc

```
┌─────────────────────────────────┐
│        Tauri Application        │
│  ┌───────────────────────────┐  │
│  │  Frontend (HTML/CSS/JS)   │  │
│  │  - Navigation UI          │  │
│  │  - Bookmark management    │  │
│  │  - Tauri API calls        │  │
│  └────────────┬──────────────┘  │
│               │ IPC             │
│  ┌────────────┴──────────────┐  │
│  │     Rust Backend          │  │
│  │  - open_url_in_webview    │  │
│  │  - get_platform_info      │  │
│  │  - validate_url           │  │
│  └───────────────────────────┘  │
│  ┌───────────────────────────┐  │
│  │   Native WebView          │  │
│  │  macOS: WKWebView         │  │
│  │  Windows: WebView2        │  │
│  │  Linux: WebKitGTK         │  │
│  └───────────────────────────┘  │
└─────────────────────────────────┘
```

## License
MIT
