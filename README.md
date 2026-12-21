# SpaceX Launches: a Claude iPhone widget

An iPhone and iPad Home Screen widget for the Claude app, in a black and white SpaceX style.
Made by **Paulo Cassin** ([@pccassin](https://github.com/pccassin)), built with Claude.

## What it does

- A shaded drawing of Starship, Super Heavy or Falcon 9 with callouts, specs and a T− countdown.
- Buttons switch views (heat shield, flaps, engines), change rocket, and open the schedule.
- Schedule in date order, with the launch in the clock marked Next or Now.
- A **Flown** gauge with the number of SpaceX launches flown this year.
- On launch day the drawing changes by stage: pad, countdown, liftoff, Max Q, stage separation, booster landing and, for Starship, ship landing. A **Watch live** button opens the webcast.
- While Starship is in orbit: a world map with the ground track, the ship's attitude, altitude and speed. These are **estimates** from a flight plan, not telemetry.
- Small, medium and large sizes.

Stages follow the scheduled time, not live telemetry. A delay shows up at the next refresh (about hourly).

The flight length (about 22.5 hours) and the orbit in the map are set for Starship Flight 16 only.

## Data

[Launch Library 2](https://ll.thespacedevs.com) (free, no key). Its free tier allows about 15 requests an hour, so the widget can show a "couldn't update" notice if refreshed too often. Rocket figures such as Super Heavy's height come from Claude's general knowledge, not a cited source.

Orbit figures for Flight 16 come from the pre-flight model in [exoplanet5/Starship-FLT16](https://github.com/exoplanet5/Starship-FLT16). Continent outlines are from [Natural Earth](https://www.naturalearthdata.com) (public domain).

## Make it yourself

You need an iPhone on iOS 26.4 or later with the newest Claude app.

**Option 1: attach the files.** Open a Claude chat on your iPhone, attach `widget.js` and `widget.json`, and ask:
> Make an iPhone widget from these two files, exactly as they are.

(This is untested for other accounts. Claude may still rebuild parts of it.)

**Option 2: use the prompt.** It gets close, but not identical:

> Make an iPhone widget "SpaceX Launches" with a black and white, uppercase, condensed look (SpaceX style). Use the free Launch Library 2 API (ll.thespacedevs.com, SpaceX only, upcoming and previous launches). Default view: a shaded drawing of Starship with callouts, specs and a T− countdown. Buttons switch views (heat shield, flaps, engines), cycle Starship, Super Heavy and Falcon 9, and open the schedule. The schedule runs oldest to newest: two past launches, then upcoming, with the next launch on top. On launch day (2 h before to 1 h after liftoff), the drawing changes by stage (pad, countdown, liftoff, Max Q, stage separation, in space), with a Watch live button that opens the official webcast. Cover all widget sizes.

## Credit

Created by Paulo Cassin ([@pccassin](https://github.com/pccassin)). MIT licensed: reuse it, keep the credit. Not affiliated with SpaceX.
