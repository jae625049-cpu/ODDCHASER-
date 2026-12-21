# ODDCHASER production device and appliance library

The production engine now includes a reusable, stylised procedural 3D library for everyday devices and appliances. The models are assembled from the same toon-shaded Three.js primitives used by the sets; they are not flat icons or imported CAD/GLB models.

## Registered scene devices

### Personal and computing
- `phone`, `tablet`, `smartwatch`, `desktopComputer`, `television`, `laptop`
- `camera`, `securityCamera`, `printer`, `router`, `gameConsole`
- `calculator`, `projector`, `speaker`, `microphone`, `headphones`

### Kitchen and home appliances
- `microwave`, `refrigerator`, `oven`, `washingMachine`
- `coffeeMachine`, `blender`, `toaster`, `electricKettle`
- `fan`, `airConditioner`, `vacuumCleaner`

### Retail, banking and transport
- `cashRegister`, `cardTerminal`, `barcodeScanner`, `atm`, `vendingMachine`
- `ticketMachine`, `parkingMeter`, `cashCounter`, `taximeter`

### Medical and measurement
- `patientMonitor`, `ivStand`, `defibrillator`, `digitalScale`, `thermometer`

### Communication and tools
- `portableRadio`, `walkieTalkie`, `drill`, `toolbox`

## Shot-spec usage

Devices are authored as normal `props` on a 3D shot:

```json
{
  "type": "3d",
  "set": "home",
  "props": [
    { "type": "phone", "pos": [1.1, 0.75, 0.3], "rot": [0, 0, 0], "color": "#252a32", "screen": "#7bc9ef", "active": true },
    { "type": "laptop", "pos": [-0.8, 0.75, 0.1], "screen": "#8fc2ff" },
    { "type": "smartwatch", "pos": [0.2, 0.75, 0.2], "screen": "#7be1a1" }
  ]
}
```

Most device props support `color`, `screen`, `accent`, and `active`/`on` overrides. Digital readout props such as `taximeter` and `cashCounter` also support `text`. These alter the procedural appearance; they do not imply a simulated operating system or working electronics.

Props can use the existing `attachTo` actor-hand attachment contract for prop-in-hand shots and timed hand-offs. Use a keyed attachment timeline to pass an item between characters. The hand attachment controls placement; it is not a full physical grasp simulation.

## Verification

Run `npm run qc:devices` or the main `npm test` suite. The device test is static and verifies:
- all device IDs are present in episode validation and the asset catalogue;
- all IDs route through the WorldProp renderer and a dedicated DeviceProp model case;
- handheld variants have a HandProp representation.

No episode render is part of this check. Final framing, scale and visual readability still require a later human review of rendered shots.
