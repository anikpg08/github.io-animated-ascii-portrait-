# Animated ASCII Portrait

A responsive website that turns a photograph into a **coloured, animated ASCII-art portrait**, with natural eye blinking and looping background music. It is built with plain HTML, CSS and JavaScript (no frameworks, libraries, build tools or server code), so you can host it for free on **GitHub Pages**.

---

## Main features

- **The whole photo, background included.** The entire photograph (stage, flowers, chairs, decoration) is converted to ASCII and fills the screen edge to edge. On each screen shape, only the edges of the photo are trimmed, and the face always stays in view. Nothing is ever stretched.
- **Tiny characters, clear face.** Each character is only about 3 px wide (a little bigger than two dots), so there are tens of thousands of them on a computer screen. Each one is drawn in that spot's original colour and chosen by brightness, so the face is clearly recognisable on phones and large screens alike. It is never reshaped or retouched (see [How the face is protected](#how-the-face-is-protected)).
- **Bright, true colours.** A wash of each cell's own colour sits under the characters, and the characters are slightly brightened (same hue), so the portrait looks bright and close to the photo rather than dark.
- **Natural eye blinking.** Blinks happen at irregular intervals (about 2–7 seconds apart), sometimes as a double blink. Each blink lasts roughly 0.25 seconds. Only the cells over the eyes change: the upper lid comes down, the lower lid rises slightly, then both open again.
- **Cinematic opening (about 1 second, fast-forward style).**
  - Black letterbox bars frame the screen.
  - Thousands of characters stream in from every direction, leaving light trails, and a few drop in from the "camera". Each one lands on its own spot.
  - The picture assembles cell by cell, the background first and the face last, while the view slowly pulls back.
  - A soft bloom of light and a light sweep finish the shot, then the bars slide away.
- **Gentle animation afterwards.**
  - A band of light sweeps across now and then, and the colours slowly breathe (these effects only brighten).
  - Star-like twinkles appear on the bright parts of the background (lights and gold decoration), and occasional characters sparkle.
  - Small light specks float upward across the picture.
  - The portrait has a very slight breathing scale.
  - None of these effects ever touch the face.
- **Colours from the photo.** The background, glow and button colours are extracted from the photograph at runtime.
- **Fully responsive.** The page works on desktop, laptop, tablet, Android and iPhone, in portrait and landscape. It never scrolls sideways, and the number of characters adapts to the screen.
- **Background music.** `audio/anik.mp3` tries to play the moment the page opens. It loops at 50% volume, and a small control lets visitors pause, resume and mute it. See [Automatic music](#automatic-music-what-is-possible) for when browsers allow it to start without a tap.
- **Installable as an app.** Visitors can add the site to their home screen or install it as an app. When opened that way, Chrome and Edge let the music start automatically with sound.
- **Efficient.** The still portrait is drawn once and reused every frame. The number of characters and the canvas resolution are capped on very large screens, animation is limited to 30 fps (24 fps on low-power devices), it pauses automatically in background tabs, and it respects "reduce motion" settings.
- **Graceful errors.** If the photo or the music file is missing, the page explains what to do and everything else keeps working.

## Technologies used

- **HTML5**: page structure, `<canvas>` and `<audio>`
- **CSS3**: custom properties, Grid, Flexbox, media queries, keyframe animations and `backdrop-filter`
- **Vanilla JavaScript (ES2017+)**: Canvas 2D rendering, `requestAnimationFrame` and the HTML Audio API

No React, Angular, Vue, Node.js, PHP or backend is needed.

## Project structure

```text
animated-ascii-portrait/
│
├── index.html                  ← the page (must stay in the top folder)
├── style.css                   ← all styles
├── script.js                   ← ASCII engine, animation, blinking, music
├── manifest.webmanifest        ← makes the site installable as an app
├── sw.js                       ← service worker (needed for installing; network-first)
├── README.md                   ← this file
├── GITHUB_PAGES_GUIDE.md       ← step-by-step hosting guide for beginners
│
├── images/
│   ├── portrait.jpg            ← the photograph
│   ├── icon-192.png            ← app icon (home screen)
│   ├── icon-512.png            ← app icon (large)
│   └── portrait-embedded.js    ← optional copy of the photo, only for double-click viewing
│
├── audio/
│   └── anik.mp3                ← YOUR music file (add it yourself, see below)
│
└── tools/
    └── embed-portrait.html     ← regenerates portrait-embedded.js after changing the photo
```

> **Add your music:** `anik.mp3` is not included. Copy your file into the `audio` folder and name it exactly `anik.mp3` (all lowercase). You can delete `audio/README.txt`.

## Run it locally

**Option A: double-click `index.html`.** This works in most browsers. Chrome and Edge do not let pages opened from a folder read image pixels, so the script then uses `images/portrait-embedded.js` automatically.

**Option B: run a tiny local server (recommended, and closest to GitHub Pages).**

1. Open a terminal or command prompt in the project folder.
2. Run **one** of these:
   - Python 3: `python -m http.server 8000` (on macOS/Linux you may need `python3`)
   - Node.js: `npx serve .`
3. Open <http://localhost:8000> in your browser.

**Option C: Visual Studio Code.** Install the *Live Server* extension, right-click `index.html` and choose **Open with Live Server**.

## Replace the portrait photograph

The blinking needs to know where the eyes are, so changing the photo takes three steps:

1. **Replace the file.** Save your new photo as `images/portrait.jpg`, replacing the old one. Use a clear, front-facing photo with both eyes visible; about 800–2000 px wide is plenty.
2. **Mark the eyes.** Start a local server (Option B above) and open <http://localhost:8000/?calibrate>.
   - Click the centre of the eye on the **left side of the picture**, then the eye on the **right side**.
   - Check the green ellipses and the yellow crop frame, then click **Copy settings**.
   - Open `script.js` and find the `eyes: { … },` block near the top (inside `CONFIG`). Replace that whole block with the copied text, then save.
3. **Update the double-click copy (optional).** If you open the site by double-clicking `index.html`, open `tools/embed-portrait.html`, choose your new photo, and save the downloaded `portrait-embedded.js` into `images/`. If you only use a local server or GitHub Pages, you can delete `images/portrait-embedded.js` instead.

Then reload the page. Add `?debug` to the address to see outlines of the eye and face areas, and press **B** to trigger a blink.

How the photo fills the screen is set by `fit` in `CONFIG`:
- `'cover'` (default): the photo fills the whole screen. Edges are trimmed to the screen's shape around the face. `focusY` sets where the eyes sit vertically (0 = top, 1 = bottom).
- `'contain'`: the entire photo is always shown, centred, with a small margin.

## Replace the background music

1. Name your file exactly **`anik.mp3`** (lowercase) and put it in the `audio` folder, replacing any old one.
2. To use a different name, change the `src` of the `<audio id="bgm">` tag in `index.html`.
3. Keep the file under 25 MB if you upload through the GitHub website. A 128–192 kbps MP3 sounds good and loads quickly on phones.
4. To change the starting volume, edit `audio: { volume: 0.5 }` in `CONFIG` (0 = silent, 1 = full).

## Useful settings (`CONFIG` at the top of `script.js`)

| Setting | What it does |
|---|---|
| `fit`, `focusY` | Fill the screen (`'cover'`) or show the whole photo (`'contain'`); eye height on screen |
| `grid.targetCellPx` | Character size in CSS pixels (default `3.4`; try `4`–`6` for bigger, more visible characters) |
| `grid.maxCells`, `maxCanvasPixels` | Speed limits for very large screens |
| `cellFill` | Strength of the colour wash under the characters (0 = characters only; higher = brighter, more photo-like) |
| `glyphBoost` | How much the characters are brightened (1 = original brightness) |
| `gradientTint` | Strength of the artistic gradient outside the face (0 = off) |
| `edgeChars`, `edgeThreshold` | Use `- / \| \` along strong edges for crisper detail |
| `blink.minGap`, `maxGap`, `close`, `hold`, `open` | Blink timing in milliseconds |
| `intro.speed` | Speed of the cinematic opening: `1` ≈ 1 second, `1.5` faster, `0.7` slower |
| `intro.duration`, `firstArrival`, `assemble`, `travel`, `zoom`, `flyers` | Fine-tuning of the opening |
| `shimmer`, `sparkle`, `glints`, `particles` | Light sweep, character sparkle, background twinkles, floating specks |
| `fps`, `lowPowerFps` | Frame-rate caps |

## How the face is protected

- The photo is only ever *trimmed* to fit the screen's shape, never stretched. The character grid covers the trimmed area exactly, so proportions stay identical on every screen.
- Characters are sampled directly from the photo's pixels. No features are redrawn, smoothed or "beautified".
- A face mask, worked out from the eye positions, keeps the shimmer, colour wash, gradient tint, sparkles, twinkles and floating specks off the face.
- Blinking changes only the cells over the measured eye openings, using eyelid colours taken from the skin just above and below each eye. Eye position, spacing and every other feature stay exactly as they are.

## Deploy to GitHub Pages (summary)

1. Create a **public** repository, for example `animated-ascii-portrait`.
2. Upload everything **inside** this folder so that `index.html` is in the repository's top level.
3. Go to **Settings → Pages → Build and deployment**. Choose **Deploy from a branch**, then **main** and **/ (root)**, and click **Save**.
4. After a minute or two, your site is at `https://YOUR-USERNAME.github.io/animated-ascii-portrait/`.

For the full beginner walkthrough with troubleshooting, see **[GITHUB_PAGES_GUIDE.md](GITHUB_PAGES_GUIDE.md)**.

## Automatic music: what is possible

The page calls `play()` the instant it opens. Whether the sound actually starts is decided by the **visitor's browser, not by the website**. Every major browser blocks sound on a first visit until the visitor interacts with the page, so no website can force it for everyone. This project never tries to trick or bypass that protection.

**When the music starts by itself, with no tap**
- **Installed app or home-screen icon (Chrome and Edge, on Android and computers).** Chrome allows sound when the site has been added to the home screen on mobile or installed as an app on desktop. This is the most reliable way:
  - **Android (Chrome):** open the site, tap **⋮ → Add to Home screen** (or **Install app**), then open it from the new icon.
  - **Computer (Chrome or Edge):** click the **install icon** at the right of the address bar, or the ⬇ button in the music control, then open the installed app.
  - The ⬇ install button appears in the music control only in browsers that support installing.
- **Returning visitors on Chrome or Edge desktop.** Once someone has listened on the site a few times, Chrome's media engagement score usually lets it autoplay.
- **Firefox:** click the icon left of the address bar, then **Permissions → Autoplay → Allow Audio and Video**.
- **Safari on Mac:** go to **Safari → Settings for this website → Auto-Play → Allow All Auto-Play**.

**When a tap is still needed**
- **First visits in a normal browser tab**, on any browser.
- **iPhone and iPad (all browsers).** Apple always requires a tap for sound, even from the home screen.

In those cases the music button pulses, a short hint appears, and the **first tap, click or key press anywhere** starts the music.

**Other notes**
- iPhone and iPad ignore volume set by a web page, so the 50% starting volume applies on computers and Android. iPhone visitors use the hardware volume buttons, and the mute button still works.
- Pausing the music never stops the animation, and the animation never interrupts the music.

## Testing on desktop and mobile

**Desktop**
1. Open the site in Chrome, Edge, Firefox and (on a Mac) Safari.
2. Resize the window from very wide to very narrow. The picture should always fill the window, keep the face in view, keep its proportions, and never cause sideways scrolling.
3. Reload and watch the cinematic opening, then wait about 20 seconds. You should see irregular blinks; press **B** to blink on demand.
4. Check the music control: play/pause, mute and the volume slider. For a first-visit test, open a private window, where autoplay is usually blocked. You should see the hint, and a click anywhere starts the music.

**Phone and tablet layouts on a computer**
- In Chrome or Edge, press `F12`, then `Ctrl + Shift + M` (`Cmd + Shift + M` on Mac). Pick devices such as iPhone 12/13/14, Pixel 7 or iPad, and use the rotate button to try landscape.

**Real phones and tablets**
1. After publishing, open your GitHub Pages address on each device.
2. Try both portrait and landscape.
3. Tap anywhere to start the music if it did not start, then try pause and mute.
4. To test before publishing, run the local server on your computer and open `http://YOUR-COMPUTER-IP:8000` on a phone connected to the same Wi-Fi. If the phone cannot reach it, allow Python through your computer's firewall.

**Checklist**
- [ ] The face looks like the photo, with no distortion, and the photo's background fills the screen.
- [ ] The colours match the photo.
- [ ] Blinks look natural and irregular.
- [ ] There is no horizontal scrolling.
- [ ] The music loops, and pause, resume and mute work.
- [ ] The autoplay hint appears when the browser blocks sound.

## Privacy

Everything in a **public** GitHub repository, including `portrait.jpg`, `portrait-embedded.js` and `anik.mp3`, can be viewed and downloaded by anyone, and the published website is public too. Only upload photos you have the subject's permission to publish, and music you have the right to share.

## Troubleshooting (quick)

| Problem | Fix |
|---|---|
| "The portrait photo could not be found" | The file must be exactly `images/portrait.jpg` (lowercase; not `.JPG` or `.jpeg`). |
| The page says the browser blocks reading the photo | You opened it by double-clicking after changing the photo. Use a local server or regenerate `portrait-embedded.js`. |
| The music control is greyed out | `audio/anik.mp3` is missing or misnamed. |
| Music does not start | This is normal autoplay protection. Tap or click anywhere once, or open the site from the installed app or home-screen icon (Chrome/Edge). |
| The site still looks old after an update | Hard-refresh (`Ctrl + F5` / `Cmd + Shift + R`). An installed app picks up the update the next time it is opened while online. |
| The blink appears beside the eyes | Run `?calibrate` again and paste the new `eyes` settings. |

## Changelog

**Version 3.2**
- The picture is generated faster: each row of characters is drawn in one go instead of one character at a time.
- The opening takes about 1 second and always finishes on time, even on slower devices. Each frame is lighter (composed at half resolution while in motion).
- Files to replace: `script.js`, `style.css`, `README.md`.

**Version 3.1**
- The cinematic opening now runs fast-forward style, in about 1.3 seconds. Set `intro.speed` in `script.js` to `1.3` for about 1 second.
- Edge strokes (`/ \ |`) are no longer used on the face, so the nose and features are shaded naturally from the photo.
- Files to replace: `script.js`, `style.css`, `README.md`.

**Version 3**
- Cinematic opening: characters fly in from all directions and assemble the picture, with light trails, a camera pull-back, letterbox bars and a final bloom.
- The site can be installed as an app. Opened that way in Chrome or Edge, the music starts automatically.
- The music now starts on the very first press of a mouse button or tap.

To update your GitHub repository to version 3:
- **Replace:** `index.html`, `style.css`, `script.js`, `README.md`, `GITHUB_PAGES_GUIDE.md`
- **Add (new):** `manifest.webmanifest` and `sw.js` in the top folder; `icon-192.png` and `icon-512.png` inside the `images` folder

**Version 2**
- The whole photo, including its background, now fills the screen.
- Characters are much smaller (about 3 px), so the face is far more recognisable.
- The look is brighter: stronger colours, light effects that only brighten, and the dark vignette removed.
- Added twinkles on bright background areas and floating light specks.

(Version 2 files: `index.html`, `style.css`, `script.js`, `README.md`.)

