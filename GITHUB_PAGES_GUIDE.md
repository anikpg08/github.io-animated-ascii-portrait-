# Hosting Your Animated ASCII Portrait on GitHub Pages: A Beginner's Guide

This guide assumes you have never used GitHub before. It takes about 15–20 minutes and costs nothing. A computer with Chrome, Edge or Firefox makes the upload step easiest.

> ⚠️ **Before you start: your files will be public.** Files in a public GitHub repository can be viewed and downloaded by anyone, and the published website is open to everyone with the link. That includes the photo (`portrait.jpg` and `portrait-embedded.js`) and the music (`anik.mp3`). **Only upload a photograph you have the person's permission to publish, and audio you have the right to share.**

---

## What you need

- The project folder `animated-ascii-portrait`, unzipped.
- Your music file, saved as `audio/anik.mp3` inside that folder.
- An email address.

Your project folder should look like this before uploading:

```text
animated-ascii-portrait/
├── index.html
├── style.css
├── script.js
├── manifest.webmanifest
├── sw.js
├── README.md
├── GITHUB_PAGES_GUIDE.md
├── images/
│   ├── portrait.jpg
│   ├── icon-192.png
│   ├── icon-512.png
│   └── portrait-embedded.js
├── audio/
│   └── anik.mp3
└── tools/
    └── embed-portrait.html
```

---

## Step 1: Create a GitHub account

1. Go to **<https://github.com>** and click **Sign up**.
2. Enter your email address, create a strong password, and choose a **username**.
   - The username becomes part of your website address: `https://USERNAME.github.io/...`
   - Use lowercase letters, numbers and hyphens, for example `tanzil-rahman`.
3. Complete the puzzle check, then click **Create account**.
4. GitHub emails you a **launch code**. Type it in to verify your email.
5. If GitHub asks a few personalisation questions, you can skip them. Choose the **Free** plan.

Your account is ready when you see the GitHub dashboard.

---

## Step 2: Create a new public repository

A *repository* ("repo") is a folder on GitHub that stores your project.

1. Click the **+** at the top-right of any GitHub page, then **New repository**. You can also go to <https://github.com/new>.
2. Fill in the form:
   - **Owner:** your username (already selected).
   - **Repository name:** see Step 3.
   - **Description** (optional): `Animated ASCII portrait`.
   - **Visibility:** choose **Public**. Free GitHub accounts can only publish Pages sites from public repositories.
   - Leave **Add a README file** **unticked**, because the project already has one.
   - Leave **.gitignore** and **license** set to *None*.
3. Click **Create repository**.

---

## Step 3: Which repository name to choose

There are two options:

| Repository name | Website address | When to use |
|---|---|---|
| `animated-ascii-portrait` *(recommended)* | `https://USERNAME.github.io/animated-ascii-portrait/` | A normal project site. You can have as many as you like. |
| `USERNAME.github.io` (your exact username) | `https://USERNAME.github.io/` | A shorter address. Each account can have only one of these. |

Rules for names: use only lowercase letters, numbers and hyphens, with no spaces. The project uses relative paths, so it works with either option.

---

## Step 4: Upload all project files and folders

On the empty repository page, click **uploading an existing file**. In a repository that already has files, use **Add file → Upload files**.

### The key rule: upload what is *inside* the project folder

Open the `animated-ascii-portrait` folder on your computer and **select everything inside it**: `index.html`, `style.css`, `script.js`, the `.md` files, and the `images`, `audio` and `tools` folders.

**Drag the selected items** onto the GitHub upload area. Chrome, Edge and Firefox keep the folders intact.

> ❌ Do **not** drag the outer `animated-ascii-portrait` folder itself. If you do, GitHub stores everything inside an extra folder, and the site shows a 404 error because `index.html` is not at the top level.

### Commit (save) the upload

1. Wait until every file name appears in the list under the drop area.
2. Scroll down to **Commit changes**. Type a short message such as `Add website files`.
3. Keep **Commit directly to the `main` branch** selected.
4. Click **Commit changes**.

Upload limits:
- **25 MB** per file through the browser.
- **100 files** at once.

If `anik.mp3` is larger than 25 MB, either:
- compress it to a smaller MP3 (128–192 kbps is plenty), or
- use **GitHub Desktop** (<https://desktop.github.com>). It uploads files up to 100 MB with simple buttons.

> **If your browser won't drag folders:** upload the top-level files first. Then, for each folder, open **Add file → Upload files** again and drag that folder in. You can also use GitHub Desktop: *File → Clone repository*, copy the project files into the cloned folder, write a summary, then click **Commit to main** and **Push origin**.

---

## Step 5: Make sure `index.html` is in the repository's root

After committing, you are taken back to the repository's main page (the **Code** tab). The file list directly under the green **Code** button must show:

```text
audio/
images/
tools/
GITHUB_PAGES_GUIDE.md
README.md
index.html      ← must be here, at the top level
manifest.webmanifest
script.js
style.css
sw.js
```

- ✅ **Correct:** `index.html` is in this first list.
- ❌ **Wrong:** you only see one folder, such as `animated-ascii-portrait/`, and `index.html` is inside it. To fix it, delete the repository (**Settings → General →** scroll to **Danger Zone → Delete this repository**), create it again and re-upload. Or move the files with GitHub Desktop.

Also check that the name is exactly **`index.html`**, all lowercase. `Index.html` or `index.HTML` will not work.

---

## Step 6: Check `portrait.jpg` and `anik.mp3` are in the right folders

1. Click the **images** folder. You should see `portrait.jpg` (and `portrait-embedded.js`).
2. Go back, then click the **audio** folder. You should see `anik.mp3`.

GitHub Pages is **case-sensitive**: `Portrait.JPG`, `portrait.jpeg` or `Anik.MP3` will *not* be found. The names must be exactly `portrait.jpg` and `anik.mp3`.

**To add or replace a single file inside a folder:**
1. Open that folder on GitHub, for example **images**.
2. Click **Add file → Upload files** and drag in the file. It lands inside the folder you are viewing.
3. Click **Commit changes**. A file with the same name replaces the old one.

---

## Step 7: Turn on GitHub Pages

1. In your repository, click the **Settings** tab (the gear icon at the top). If you don't see it, open the **⋯** menu first.
2. In the left sidebar, under **Code and automation**, click **Pages**.

---

## Step 8: Choose the deployment branch and root folder

On the Pages settings screen:

1. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
2. Under **Branch**:
   - In the first drop-down, choose **`main`**.
   - In the second drop-down, choose **`/ (root)`**.
3. Click **Save**.

GitHub now starts publishing your site.

---

## Step 9: Get your published website address

1. Wait 1–3 minutes. The first deployment can take up to about 10 minutes.
2. Refresh the **Settings → Pages** page. A box near the top says **"Your site is live at …"**.
3. Click **Visit site** or copy the address. It looks like:
   - `https://USERNAME.github.io/animated-ascii-portrait/`, or
   - `https://USERNAME.github.io/` if you named the repository `USERNAME.github.io`.

To watch the progress, click the **Actions** tab. A run called **pages build and deployment** appears:
- 🟡 means it is still working.
- ✅ means it is published.
- ❌ means it failed (see Step 11).

Share the address with anyone. It works on phones, tablets and computers.

**Optional:** to show the link on your repository's main page, click the ⚙️ next to **About** on the right of the Code tab, tick **Use your GitHub Pages website**, then click **Save changes**.

---

## Step 10: Update the website after making changes

Every change you commit to `main` republishes the site automatically, usually within 1–2 minutes.

**Edit a text file on GitHub** (for example `script.js`):
1. Open the file and click the ✏️ **pencil** icon.
2. Make your changes.
3. Click **Commit changes…**, then **Commit changes** again.

**Replace a file** (for example a new photo or song):
1. Open the folder, then click **Add file → Upload files**.
2. Drag in the new file with **exactly the same name**.
3. Click **Commit changes**.

**Add new files inside a folder** (for example the app icons in `images`):
1. Click the **images** folder to open it.
2. Click **Add file → Upload files** and drag in `icon-192.png` and `icon-512.png`. They land in the folder you are viewing.
3. Click **Commit changes**.

**Delete a file:** open it, click the **⋯** menu at the top-right, choose **Delete file**, then commit.

**See the update:** browsers keep old copies, so after it redeploys do a **hard refresh**:
- Windows: `Ctrl + F5` (or `Ctrl + Shift + R`).
- Mac: `Cmd + Shift + R`.
- Phones: close the tab and reopen it, or use a private/incognito tab.

> If you change the photo, also update the eye positions (README → "Replace the portrait photograph"). Otherwise the blink will appear in the wrong place.

---

## Step 11: Troubleshooting common problems

### "404 – There isn't a GitHub Pages site here"
- **Just enabled?** Wait a few minutes and refresh.
- **Check Settings → Pages:** Source must be **Deploy from a branch**, with **main** and **/ (root)**.
- **Check the root:** `index.html` must be in the top level of the repository, named in lowercase (Step 5).
- **Check the address:** for project sites it must end with the repository name, for example `…github.io/animated-ascii-portrait/`.
- **Check visibility:** the repository must be **Public** on a free account (Settings → General → Danger Zone → *Change visibility*).

### Missing image (the page says the portrait could not be found)
- The file must be `images/portrait.jpg`, all lowercase, inside the `images` folder.
- Test the image directly: open `https://USERNAME.github.io/REPO-NAME/images/portrait.jpg`. If that shows a 404, the file is missing, misnamed or in the wrong folder.
- Common mistakes include:
  - `portrait.JPG`
  - `portrait.jpeg`
  - `potrait.jpg` (spelling)
  - `Images/` with a capital I
  - the file uploaded to the top level instead of `images/`

### Missing audio (music button greyed out, or no music)
- The file must be `audio/anik.mp3`, all lowercase, inside the `audio` folder.
- Test it directly: `https://USERNAME.github.io/REPO-NAME/audio/anik.mp3` should play in the browser.
- If the upload failed, the file is probably over **25 MB**. Compress it or use GitHub Desktop (up to 100 MB).
- **If the button is active but there is no sound,** browsers often block sound until the visitor taps or clicks once. Tap anywhere on the page. This protection is normal and cannot be bypassed.
- **On iPhone:** check the media volume, and make sure the page's mute button isn't on.

### Incorrect file paths
- The project uses **relative paths** (`./images/portrait.jpg`, `./audio/anik.mp3`). Keep them that way.
- Don't change them to paths that start with `/` (like `/images/portrait.jpg`). Those break on project sites like `…github.io/animated-ascii-portrait/`.
- Don't use paths from your own computer (like `C:\Users\…`). They only work on your machine.
- Folder and file names are **case-sensitive** on GitHub Pages, even if they worked on Windows or macOS.

### Deployment errors (red ❌ in the Actions tab)
1. Click the failed run, then the failed job, to read the error.
2. Temporary errors often go away if you click **Re-run all jobs** (top-right of the run page).
3. For build errors mentioning **Jekyll**, create an empty file named exactly **`.nojekyll`** in the repository root:
   1. Click **Add file → Create new file**.
   2. Type `.nojekyll` as the name and leave the content empty.
   3. Commit the file. GitHub then publishes your files as they are.
4. Make sure no single file is over 100 MB.

### The site shows an old version
- Wait 1–2 minutes after committing. Check that the Actions run shows ✅.
- Do a hard refresh (Step 10) or open the site in a private/incognito window.

### Portrait is blank or shows a message when opened from your computer
- This happens when you open `index.html` by double-clicking after changing the photo. Use a local server instead (README → "Run it locally"). The published GitHub Pages site is not affected.

---

## Removing the website later

- **To stop publishing but keep the files:** go to **Settings → Pages**, set the branch drop-down to **None**, then click **Save**.
- **To remove everything:** go to **Settings → General → Danger Zone → Delete this repository**.

> Remember: while the repository is public, anyone can see and download the photo and music in it.
