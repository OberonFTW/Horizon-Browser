# Horizon Browser

A browser that runs inside a web page. It has tabs, bookmarks, shortcuts, a new tab page, settings, and a YouTube front end. Sites are shown in an iframe through a small Cloudflare Worker that acts as a proxy, so pages that normally refuse to be embedded can still load.

## What's in this repo

| File | What it is |
| --- | --- |
| `index.html` | The browser itself (this is `browser.html`, renamed so GitHub Pages serves it). |
| `worker.js` | The Cloudflare Worker that fetches and rewrites pages. |
| `sandstone-engine.js` | Optional. The [Sandstone](https://github.com/ading2210/sandstone) engine, used by the experimental "Sandstone" page engine. |

## Setup

### 1. Deploy the Worker

1. Sign in to Cloudflare and go to **Workers & Pages** and then **Create** and then **Create Worker**.
2. Open the code editor, delete the sample code, and paste in the contents of `worker.js`.
3. Click **Deploy** and copy the URL (it looks like `https://something.your-name.workers.dev`).

### 2. Point the browser at your Worker

Either:

- Open `index.html` in a text editor and change the `DEFAULT_WORKER_URL` line near the top of the script, or
- Open the browser, click the gear icon, and put your URL in **Worker URLs**.

You can list several Workers (one per line in Settings, or separated by spaces or commas in `DEFAULT_WORKER_URL`). Each person is assigned one at random, and the browser switches to another if one stops responding.

### 3. Publish on GitHub Pages

1. Put `index.html` and `worker.js` (and `sandstone-engine.js` if you want it) in a GitHub repository.
2. Go to **Settings** and then **Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. Your browser will be at `https://YOUR-USERNAME.github.io/YOUR-REPO/`.

The browser also works from a `data:` link or a local file. See the notes on storage below.

## Features

- **Tabs, history, bookmarks, and shortcuts.** Back, forward, reload, home, and a bookmarks bar. Bookmarks and shortcuts can be set to open with direct embed.
- **Proxy mode and direct embed mode.** Proxy mode goes through your Worker. Direct embed loads the site straight into the iframe, which works for sites that allow it. The `⇄` button switches a tab between them. A few sites are always opened in direct embed.
- **Site icons.** Tabs, bookmarks, and shortcuts show each site's icon.
- **YouTube front end.** A lightweight YouTube page for searching and watching videos.
- **Ad blocker.** Blocks banner ads and common ad networks (on by default, in Settings).
- **Smooth navigation.** Clicking links inside a page swaps the content in place instead of reloading the iframe. If a page misbehaves, turn it off in Settings.
- **Open local HTML files.** Use the **Open HTML file** button on the new tab page, press `Ctrl+O`, or drag a file onto the window. Files run in a sandbox.
- **Usage limit.** Each person gets a set number of proxied page loads per day. After that, pages open with direct embed only. A password removes the limit.
- **Multiple Workers.** Spread people across several Workers, with automatic switching if one fails.
- **Backup.** Export and import your bookmarks and settings, or copy a `data:` link that includes them.

### Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl+L` | Focus the address bar |
| `Ctrl+D` | Bookmark the current page |
| `Ctrl+O` | Open a local HTML file |

## Settings

Open the gear icon in the toolbar.

- **Worker URLs:** one per line.
- **Search engine, theme, startup, home page, bookmarks bar.**
- **Block banner ads:** needs the updated `worker.js`.
- **Smooth navigation:** needs the updated `worker.js`.
- **Page engine (experimental):** switch between the Worker proxy and Sandstone, set the engine file URL, and set the Wisp server URL.
- **Usage:** shows today's count and has the unlock password box.

## Usage limit and password

The daily limit is set by `USAGE_LIMIT` near the top of the script in `index.html` (default 150 proxied page loads per day). Only a salted hash of the unlock password is stored in the file, never the password itself.

To set your own password, run this in Python and copy the results into `PW_SALT` and `PW_HASH`:

```python
import hashlib
pw, salt = 'YOUR_PASSWORD', 'any-random-text'
h = hashlib.sha256((salt + pw).encode()).digest()
for _ in range(60000):
    h = hashlib.sha256(h + salt.encode()).digest()
print(salt, h.hex())
```

Use a long, random password. The limit runs in the browser, so it is a soft limit. Anyone can reset it by clearing site data or editing the file. Pages opened from a `data:` link also reset it every time they reload.

## Sandstone engine (experimental)

The default engine fetches pages through your Cloudflare Worker. As an alternative, the browser can use the Sandstone engine, which fetches pages through a Wisp server and rewrites them inside your browser.

1. Put `sandstone-engine.js` somewhere it can be loaded, such as next to `index.html` in this repo.
2. In Settings, set **Engine** to Sandstone and **Sandstone engine file URL** to where the file lives. Or use **Load engine from file** to pick the file from your computer (useful from a `data:` link).
3. Set the **Wisp server URL**. The default is a public server (`wss://wisp.mercurywork.shop/`) run by someone else, so pages your users visit pass through it. You can run your own instead.

In Sandstone mode the ad blocker, smooth navigation, and usage limit don't apply, because they belong to the Worker. YouTube keeps using the built-in front end.

## Notes and limits

- **Cloudflare limits.** The free plan allows about 100,000 Worker requests per day per account, and one page load can use dozens of requests. Several Workers in the same account share that limit. Use separate accounts or the paid plan if you expect many people.
- **Storage.** Opened from a `data:` link, the browser can't keep bookmarks or settings between visits. Use **Copy data: URL (with my data)** in Settings, or host it on GitHub Pages.
- **Sites that block embedding.** Some sites (for example Poki games) detect that they are inside an iframe and refuse to run. The proxy can't fix that.
- **Local files.** Imported files must be a single self-contained HTML file. They are kept in memory only and are gone after a restart.
- **Open Worker.** Anyone who learns your Worker's address can send traffic through it and use up your quota.

## Credits and licences

- The optional Sandstone engine (`sandstone-engine.js`) is by [ading2210](https://github.com/ading2210/sandstone) and is licensed under the **GNU AGPL v3**. It is included unmodified. If you distribute it, keep its licence and link to its source.
- Site icons are loaded from Google's favicon service.

Only use this for sites and networks you have permission to access, and follow the rules of any school, workplace, or service you use it on.
