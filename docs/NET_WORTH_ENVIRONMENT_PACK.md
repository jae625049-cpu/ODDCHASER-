# Net Worth episode environment pack

The cinematic set registry now includes dedicated, deterministic environments for the key locations in the Net Worth story:

| Registry ID | Purpose | Key staging marks |
|---|---|---|
| `cine_cityBusInterior` | Morning bus discovery | aisle, front, rear, door |
| `cine_rainStreet` | Rainy escape sequence | sidewalk, crossing, farSidewalk |
| `cine_boardroom` | Shareholder confrontation | headOfTable, presentation, entry |
| `cine_rooftop` | Night planning scene | center, access, skyline, safeArea |
| `cine_executiveElevator` | Closing reveal | center, mirror, doors, panel |

The bus includes paired seating, a clear aisle, grab rails, a driver cockpit, route signage and reflective rain trails on the windows. The rain street adds reflective puddles and deterministic rain particles. The boardroom has twelve individual seats, a long conference table, a presentation wall and a glass city-facing facade. The rooftop includes safe parapets, HVAC units and an access structure. The elevator uses reflective wall panels, a floor indicator and warm practical lighting.

All layouts use the shared pure environment model, so render geometry, staging marks, seat supports and collision data come from one deterministic source. The environment catalog, selectable presets and director keyword rules expose each set to automatic scene planning. Explicitly authored set IDs keep precedence.

The environment QC adds minimum geometry-density and required-mark checks for the four bespoke sets, plus checks that director rules point to registered environments, valid staging marks and selectable presets. Existing deterministic-build, primitive/material, mark-clearance, reachability, seat-exit and camera-inside-solid checks remain in place.

## Audio ↔ SRT QC

A separate non-rendering check uses FFmpeg silence detection to flag subtitle cues that overlap long silences, invalid cue order, and cues outside the voiceover duration. It writes a JSON report and is included in the normal test chain and production preflight. It is a timing-risk signal, not forced phoneme alignment; final subtitle timing still requires listening.

## Rendering hold

This change set is development-only. No Remotion preview, still render, Chromium smoke render, shard render, or final MP4 render was started. Static code review and non-rendering tests must be completed before any rendering is authorized.
