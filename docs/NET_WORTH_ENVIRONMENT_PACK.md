# Net Worth episode environment pack

The cinematic set registry includes dedicated, deterministic environments for the key locations in the Net Worth story:

| Registry ID | Purpose | Key staging marks |
|---|---|---|
| `cine_cityBusInterior` | Morning bus discovery | aisle, front, rear, door |
| `cine_rainStreet` | Rainy escape sequence | sidewalk, crossing, farSidewalk |
| `cine_boardroom` | Shareholder confrontation | center, headOfTable, presentation, entry |
| `cine_rooftop` | Night planning scene | center, access, skyline, safeArea |
| `cine_executiveElevator` | Closing reveal | center, mirror, doors, panel |

The bus includes paired seating, a clear aisle, grab rails, a driver cockpit, route signage and reflective rain trails on the windows. The rain street adds reflective puddles and deterministic rain particles. The boardroom has twelve individual seats, a long conference table, a presentation wall and a glass city-facing facade. Seat spacing preserves stand-up clearance at the rear and side rows. The rooftop includes safe parapets, HVAC units and an access structure. The elevator uses reflective wall panels, a floor indicator and warm practical lighting.

All layouts use the shared pure environment model, so render geometry, staging marks, seat supports and collision data come from one deterministic source. The environment catalog, selectable presets and director keyword rules expose each set to automatic scene planning. Explicitly authored set IDs keep precedence.

The environment QC adds minimum geometry-density and required-mark checks for the bespoke sets, validates all mark coordinates, checks character-scale clearance and reachability, verifies seat exits in the boardroom and bus, and keeps the default interior camera inside the room volume. It also checks that director rules point to registered environments, valid staging marks and selectable presets.

## Audio ↔ SRT QC

A separate non-rendering check uses FFmpeg silence detection to flag subtitle cues that overlap long silences, alongside cue-order and audio-duration checks. Silence overlap is advisory only because quiet speech and intentional pauses may be detected as silence. Only objective timing-structure errors fail the check; audio/SRT listening remains part of human review.

## Rendering hold

This change set is development-only. The production workflow is now dispatch-only; PR validation runs in a separate browser-free static workflow. No Remotion preview, still render, Chromium smoke render, shard render, or final MP4 render is authorized or started by this change set. The rendering phase remains on hold until static code review, dependency-backed non-rendering tests and human sign-off are complete.
