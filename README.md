# Division 2 Timer — Polar Light

[Open the timer](https://goofysgb.github.io/division-2-timer/)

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

## Map & checklist tab

- Actual Division 2 Lower Manhattan map showing 20 Polarizers, with district filters, zoom/pan, selectable pins, location hints, and collection checkboxes. Approximate in-game menu coordinates remain listed beside each location.
- Named bounty chain: Curious Spark → Frozen Shipment → Cold Cash.
- Four Treasury Cache checkboxes labeled by featured Exotic: Ravenous, Steel & Sons, Vindicator, Prima Donna. Bounty and Treasury room locations depend on the active bounty, so no fixed pins are invented for them.
- Checklist progress saves separately from timer state in the current browser on the current device. It is one shared checklist per browser, not automatic game/character tracking.
- Polarizers reset at 08:00 UTC by default; the option can be turned off. Bounties and caches reset manually. Manual resets have Undo.
- A mini weather timer stays visible on the map tab; switching tabs does not stop it.

Location reference: https://itemlevel.net/the-division-2-all-20-polarizer-locations/
Bounty-name reference: https://cixgaming.com/articles/division-2-polar-light-polarizers/
Official event rules and cache rewards: https://www.ubisoft.com/en-us/game/the-division/the-division-2/news-updates/3uzDeXIWYA8ppeSIcmr0md/tuy8s41-polar-light-event-central-park-updates-more

## Actual Lower Manhattan map

The map tab now displays the community-annotated Division 2 Lower Manhattan map (compiled by dognuttzz and lolol934). The original image and creator credits remain intact. Interactive collected/selected markers use location placements from DutchyRay's interactive map, matched to the existing menu-coordinate pairs. Display numbers now match the map's clockwise 1–20 route. Internal checklist IDs are unchanged so previously saved progress stays with the same location. Coordinates and location hints remain visible.

Map and guide: https://www.reddit.com/r/thedivision/comments/1ynln4n/psa_the_division_2_complete_map_of_all_20/
Marker-position reference: https://dutchyray.com/polarizers/
Underlying game imagery © Ubisoft. Community map artwork credited to its creators; no authorship or exclusive rights claimed.

## Treasury Cache source labels

All four featured Exotic cache entries identify Jökull as the named Polar Light bounty-chain target and Polar Light bounties as the Treasury Cache Key source. This follows Ubisoft’s event notes; it does not claim that Jökull directly drops each cache or invent a different boss for each featured weapon. The caches are found at the end of the bounty chain.

## Boss checklist

Bosses & special encounters includes Drífa, Jökull, the Coldblooded Hunter, and the Drífa Unleashed challenge. Each has a manual completion checkbox and the tab shows a combined progress counter. Boss checks persist across refreshes and the daily Polarizer reset; Reset boss checks clears only this category and supports Undo. Existing Polarizer, bounty, and cache progress is preserved when upgrading older checklist data.

## Bounties tab

A third tab lists Curious Spark, Frozen Shipment, and Cold Cash, with completion shared across the app. Each card provides saved district, landmark, in-game coordinates, and route-note fields for the player's active assignment. Exact fixed coordinates for these three event bounties were not verified, so none are invented. The Bounties tab uses the same local Lower Manhattan image as the Polarizer tab. There is no embedded external website. Each card has Mark start on map, which saves a personal B1/B2/B3 start marker at a confirmed in-game location. Exact bounty starts have not been verified, so no default markers are invented. New bounty run clears completion but keeps saved location notes. Existing tracker progress remains compatible.

## Clock corrections

Clock settings includes −1 / +1 game-minute nudges for a fixed offset. Correct drift estimates the day length from the previous sync and a new manually observed game time; wait at least two real minutes (about five recommended) in the same server session. Short, stale, backwards or implausible samples are rejected. The nonuniform hour model remains an estimate. Normal Sync resets the reference time and uses the displayed day length. Visibility/focus refreshes recalculate from elapsed wall time.

Mobile screen-awake recovery matches the Hunter planner: bounded retries after unexpected releases, reactivation on return or interaction, a Reactivate button and phone help. It remains tied to a running timer: Stop/Reset releases the screen lock. The saved Freeze preference is preserved. OS battery restrictions and hidden/minimized pages may prevent a wake lock.

Audio alerts use a hidden reusable media player, primed when Sound is enabled or the user interacts. The visible test player has been removed; the four optional test buttons remain under Debug. The original uploaded MP3 recordings announce two minutes before the Freeze, Freeze starting, two minutes before it ends, and Freeze ended. Failed automatic announcements remain pending for retry on interaction or return to the page, and stale phases are discarded. A recovery button appears only after playback fails. Turning Sound off, Stop, Reset, or changing durations cancels pending voice work.

Scheduled warnings rearm when Sound is enabled during a warning window. Delayed timer updates select the current warning rather than starting competing recordings. Background tabs attempt playback, but a browser or sleeping device can still block or delay audio. Device media volume remains controlled by the user.

Background audio: `audio-schedule.js` decodes and schedules four future weather boundaries directly on the Web Audio clock, ahead of page timer callbacks. Page-triggered playback remains a fallback and skips clips already scheduled. Stop, Reset, Sound off, resynchronization, and duration changes cancel the old schedule; Volume updates scheduled gains. On audio-clock suspension or drift, the schedule is rebuilt against wall time. No silent looping audio is used. Browser/OS suspension, locking a phone, or muting the tab can still prevent playback.
