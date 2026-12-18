# Freeze Storm Timer

An unofficial browser-based Division 2 weather timer. Runs directly in desktop and mobile browsers, including Chrome and Safari on iPhone. No download, installation, build step, or dependencies required.

## Freeze Storm update

Updated for the Polar Light event and The Freeze. The default 16-minute downtime and 8-minute storm (6-minute buildup + 2-minute Freeze) are carried over from the earlier timer and are **not confirmed Freeze event timings**. Adjust the two duration settings and resynchronize to your observed weather.

Official event details: https://www.ubisoft.com/en-us/game/the-division/the-division-2/news-updates/3uzDeXIWYA8ppeSIcmr0md/tuy8s41-polar-light-event-central-park-updates-more

[Open the timer](https://goofysgb.github.io/blood-storm-timer/)

## Default estimated cycle

- **Light Fog / downtime:** 16 minutes.
- **Rain period:** 8 minutes total: **6 minutes Heavy Storm**, then **2 minutes Freeze Storm / The Freeze**.
- The complete **24-minute loop** repeats automatically.

The main clock counts downtime and then the full rain period. The phase display counts Heavy Storm and Freeze Storm only during rain.

## Run from GitHub Pages

In the repository, open **Settings → Pages**, select **Deploy from a branch**, then choose **main** and **/(root)**. GitHub Pages must be available for the repository’s visibility and account plan. The site uses relative asset paths, so it works under the repository URL.

Each visitor gets their own independent timer and browser-saved settings. Keep the page open and device awake for alerts.

## Run locally

Open `index.html` in a browser, or serve this folder with any static web server:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Controls

- **Start:** begin a new session in Light Fog, or continue after Stop.
- **Stop:** freeze countdowns.
- **Reset:** clear synchronization.
- **Rain period started now:** synchronize to the start of Heavy Storm.
- **Rain period ended now:** synchronize to the start of Light Fog.
- Edit **Time between rain** and **Rain period** in Cycle Settings. Rain edits preserve the 6:2 Heavy / Freeze proportion and restart the current phase.

Settings and progress are saved in the current browser on this device. Optional sound and notification alerts require the page open and device awake. Browser restrictions may prevent or delay alerts. Approximate 10-second visual fades are included within phase timing.

## Files

- `index.html`: layout and controls.
- `style.css`: appearance.
- `app.js`: timer logic.
- `install.js`: visibility refresh and retirement of earlier offline caches.
- Icons, manifest, and `sw.js`: retained assets from the earlier installable version; the website does not register the service worker.

This manual timer uses user-provided timings and does not read game state. Not affiliated with Ubisoft.
