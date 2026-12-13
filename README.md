# Wakey

Challenge alarm clock (web app + installable PWA). Plain HTML/CSS/JS, no build step.

- `index.html`, `style.css`, `app.js` (alarms, sound, math, awake checks, streaks, mascot, settings, widgets), `cam.js` (photo hunt, squats, poses, QR).
- `models/` COCO-SSD lite and MediaPipe pose model; `vendor/` TF.js, coco-ssd, jsQR, MediaPipe tasks-vision (local copies so it works offline).
- Host on any HTTPS static host (GitHub Pages). Camera needs HTTPS.
