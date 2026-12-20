# Net Worth episode environment pack

The cinematic set registry now includes dedicated, deterministic sets for the key locations in the Net Worth story:

| Registry ID | Purpose | Key staging marks |
|---|---|---|
| `cine_cityBusInterior` | Morning bus discovery | aisle, front, rear, door |
| `cine_rainStreet` | Rainy escape sequence | sidewalk, crossing, farSidewalk |
| `cine_boardroom` | Shareholder confrontation | headOfTable, presentation, entry |
| `cine_rooftop` | Night planning scene | center, access, skyline, safeArea |
| `cine_executiveElevator` | Closing reveal | center, mirror, doors, panel |

These are built from the shared pure layout model, so render geometry, staging marks, seat supports, and camera-blocker data come from the same deterministic source. The environment registry and director keyword rules expose the sets to automatic scene planning; explicitly authored episode set IDs still take precedence.

The environment QC now applies minimum geometry-density and required-mark checks to the four bespoke interior/rooftop sets, in addition to the existing deterministic-build, primitive/material, mark-clearance, reachability, seat-exit, and camera-inside-solid checks.

## Rendering hold

This change set is development-only. No Remotion preview, still render, Chromium smoke render, shard render, or final MP4 render was started. Static code and metadata validation must be completed before any rendering is authorized.
