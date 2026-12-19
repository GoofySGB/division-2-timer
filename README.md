# Freeze Storm Timer — Polar Light

[Open the timer](https://goofysgb.github.io/blood-storm-timer/)

A browser-based, manually synchronized Division 2 timer for desktop and mobile.

## Timings

- Clear Skies and Fog share an approximately **17-minute cooldown after The Freeze ends**, based on user-provided observations.
- **Freeze duration is editable and initially blank** because an exact blizzard duration is not confirmed.
- Enter a Freeze duration to repeat cooldown and Freeze countdowns automatically.
- With duration blank, the app counts elapsed Freeze time. Click **The Freeze ended now** to start the cooldown.
- The old Heavy Storm / Blood Storm subphase split is removed.

## Controls

Start begins a cooldown or resumes after Stop. Synchronize with **The Freeze started now** or **The Freeze ended now**. Reset clears synchronization. Apply durations restarts the current phase. Settings and timer progress are saved in this browser. Keep the page open and device awake for alerts.

## Run locally

Open index.html or serve this folder with `python3 -m http.server 8000`. No build step or dependencies are required. GitHub Pages deploys main from the root folder.

[Official Polar Light event details](https://www.ubisoft.com/en-us/game/the-division/the-division-2/news-updates/3uzDeXIWYA8ppeSIcmr0md/tuy8s41-polar-light-event-central-park-updates-more)

This unofficial timer uses configured estimates and does not read game state. Not affiliated with Ubisoft.

## Keep screen awake

Enabled by default while the timer runs. Keep the timer tab visible. Stop, Reset, unchecking the option, or hiding the page releases the screen wake lock. Returning to a visible running timer requests it again. Requires a supported browser and HTTPS; battery saver and system policy may block it. The app shows whether screen awake is active.

## Transition countdown

A separate two-minute warning timer counts down within the final two minutes before The Freeze starts and ends. It does not add time to either phase. Start/end warnings use the existing optional sound and notification alerts. The end countdown requires a configured Freeze duration; elapsed-time mode cannot predict the end. Stop/Start freezes/resumes this timer with the main clock.
