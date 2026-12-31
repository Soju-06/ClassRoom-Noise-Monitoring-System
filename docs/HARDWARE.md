# Hardware & Wiring

![Hardware and pin mapping](../images/hardware-wiring.png)

## 1. Bill of materials

| Qty | Component | Purpose |
| :---: | --- | --- |
| 1 | ESP32 DevKit (ESP32-WROOM-32 or similar) | Main controller with Wi-Fi |
| 1 | Sound sensor module — KY-037 (analog) or MAX4466 electret mic amp | Detect ambient noise |
| 1 | RC522 RFID reader (13.56 MHz) + RFID card/tag | Identify teacher tap-in |
| 1 | Push button (momentary, normally open) | Exit / re-arm classroom |
| 1 | LED — red/orange (noise indicator) | Local instant noise warning |
| 1 | LED — green/amber (RFID status) | Feedback on tap / button press |
| 2 | 220 Ω resistors | LED current limiting |
| 1 | Breadboard + jumper wires | Prototype assembly |
| — | USB cable / 5 V supply | Power for the ESP32 |

## 2. Pin map (as defined in both ESP32 sketches)

| ESP32 pin | Connected to | Notes |
| --- | --- | --- |
| `GPIO 0` | Sound sensor **AO** (analog output) | 12-bit ADC (`analogReadResolution(12)`) |
| `GPIO 1` | Noise indicator LED (anode) | `SOUND_LED_PIN`; cathode → 220 Ω → GND. Note: GPIO1 is UART0 TX on many boards — see caveat below |
| `GPIO 3` | Exit / re-arm button signal | `BUTTON_PIN`, configured `INPUT`; code reacts to `HIGH` |
| `GPIO 4` | RFID status LED (anode) | `RFID_LED_PIN`; cathode → 220 Ω → GND |
| `GPIO 8` | RC522 **SDA / SS** (chip select) | `SS_PIN`; also passed to `SPI.begin()` |
| `GPIO 9` | RC522 **SCK** | `SPI.begin(9, 5, 6, 8)` → SCK = 9 |
| `GPIO 6` | RC522 **MOSI** | MOSI = 6 |
| `GPIO 5` | RC522 **MISO** | MISO = 5 |
| `GPIO 20` | RC522 **RST** | `RST_PIN` |
| `3V3` | Sound sensor VCC, RC522 3.3 V | RC522 is **3.3 V only** |
| `GND` | Common ground for all modules | — |

### Caveats

- **GPIO 1** is shared with the USB-serial TX line on many ESP32 DevKits. If your
  board uses UART0 for the Serial Monitor, driving GPIO1 can conflict with
  `Serial.print`. The original sketch uses it as-is; on custom boards this is fine.
- The button is declared `pinMode(BUTTON_PIN, INPUT)` and the code checks
  `digitalRead(BUTTON_PIN) == HIGH`. Use an external pull-down resistor (e.g.
  10 kΩ to GND) and connect the other side of the button to 3V3, or adapt the
  sketch to `INPUT_PULLUP` + active-LOW for your own wiring.
- The LEDs need series resistors (220–330 Ω). Do not drive them directly from
  the GPIO pins.
- The analog output of a KY-037 module can exceed 3.3 V depending on the module
  variant — use a divider or a 3.3 V-compatible microphone amplifier (MAX4466)
  if in doubt.

## 3. Signal path

```text
  3V3 ──┬───────────────┬─────────────┐
        │               │             │
   ┌────┴────┐     ┌────┴────┐   ┌────┴────┐
   │ Sound   │     │ RC522   │   │ Button  │
   │ sensor  │     │ RFID    │   │ + 10kΩ  │
   │  AO ────┼─► GPIO0     │   │  ─────► GPIO3
   │         │     │ SPI ───┼─► GPIO 8/9/6/5/20
   └─────────┘     └─────────┘   └─────────┘
        │               │
       GND             GND

  GPIO1 ──[220Ω]──►|── GND     (noise LED, on when dB ≥ 55)
  GPIO4 ──[220Ω]──►|── GND     (RFID LED, pulses on tap/button)
```

## 4. dB estimation algorithm

From `runSoundSensorLogic()`:

```cpp
const int sampleWindow = 50;   // milliseconds
int dbThreshold = 55;          // local LED threshold

unsigned long startMillis = millis();
unsigned int signalMax = 0;
unsigned int signalMin = 4095;

while (millis() - startMillis < sampleWindow) {
  unsigned int sample = analogRead(SENSOR_PIN);
  if (sample < 4096) {
    if (sample > signalMax) signalMax = sample;
    else if (sample < signalMin) signalMin = sample;
  }
}

unsigned int peakToPeak = signalMax - signalMin;
int db = map(peakToPeak, 20, 1000, 35, 95);
db = constrain(db, 30, 100);
```

- Peak-to-peak amplitude is mapped linearly from `20–1000` counts to `35–95 dB`
  and clamped to `30–100`.
- The result is a **relative loudness index**, not a calibrated sound pressure
  level (SPL). It is well suited to threshold-based alerts in a fixed room.
- In the `hardware` sketch, publishing to Firebase is limited to one write per
  second (`millis() - lastSendTime >= 1000`) while the LED reacts instantly.

## 5. State machine on the board

| State | `isUnlocked` | What the firmware does |
| --- | :---: | --- |
| Locked (default / after button press) | `false` | Samples sound, publishes dB, polls for an RFID card. |
| Unlocked (after valid card tap) | `true` | Samples sound, publishes dB, polls the exit button. |

On a card tap the sketch sets `isTeacherPresent = true` **and**
`isUnlocked = true`; on a button press it sets both to `false`. The app uses
`isUnlocked` to mute alerts while the teacher is in class and shows a
`FACULTY PRESENT` / `ROOM UNSUPERVISED` chip from `isTeacherPresent`.

## 6. Assembly tips

- Mount the sound sensor away from the ESP32 antenna and power regulator to
  reduce electrical noise; face the microphone toward the centre of the room.
- Keep the RC522 antenna clear of metal and place it near the door at hand height.
- Power the ESP32 from a stable 5 V USB supply; brown-outs cause repeated Wi-Fi
  reconnects and failed Firebase writes.
- Add a common ground between all modules.
