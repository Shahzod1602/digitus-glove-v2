# Digitus Glove v2

## Left-hand simulator

Open [the simulator](index.html) in a browser with WebGL 2. The virtual glove works offline without the ESP32-S3. Choose **Glove**, **Human hand** or **Robot** to switch models while keeping the same pose. Drag to rotate the view. Move individual finger sliders, choose a preset or select **Play animation**. **Reset view** restores the camera. **Reset** also straightens the fingers.

At 0°, the left hand rests palm down on a horizontal grid, with the wrist on the left and fingertips on the right. The palm angle measures tilt from this starting plane. It stays near zero when you turn the hand within the plane.

In each view, a 70° command closes the fingers. The thumb rotates across the palm and follows a wider path when the index finger curls. With the fingers extended, a 30° thumb reading places the thumb across the palm toward the little finger. Its two modeled hinges stop at 45° and 25°. The Glove and Human hand views can still show sensor readings above 70° while the rendered finger holds that contact pose.

Green marks MPU6500 sensors and blue marks MPU6050 sensors. The virtual layout uses four MPU6500s and two MPU6050s. In USB mode, the ESP-IDF firmware reports the detected chip IDs. All six modules in the current setup reported `0x70`, the MPU6500 ID.

### Robot fingers

Open [Robot mode](index.html#robot). Move a slider to choose a finger, or use the **Finger mechanism** selector to inspect a different finger. In Robot mode, bend commands stop at 70°. The diagram shows estimated joint angles, servo rotation and tendon travel. The servo winds the tendon to bend the finger. The spring straightens it when tension drops.

The model assumes a 2.5 mm effective joint radius and a 6 mm servo spool radius. Measure both on the assembled mechanism before using the estimates for hardware.

### 3D-printable fingers

Open the [printable finger simulator](print/index.html) to inspect and flex each of the five finger assemblies. Download the [STL bundle](print/digitus-fingers.zip) and follow the [printing and assembly guide](print/README.md). The kit uses provisional dimensions and M3 hardware. Each finger bends by hand on a separate mounting base.

Run `npm run build:print` to regenerate the STL bundle and its 3D preview from [the parametric generator](print/generate.mjs).

## Connect the glove

1. Start the firmware using one of the methods below. Close other serial applications.
2. Open the simulator in desktop Chrome or Edge. If USB access is unavailable from a local file, run `python3 -m http.server 8000 --bind 127.0.0.1` from the project root and open [localhost](http://127.0.0.1:8000/).
3. Select **Connect USB** and choose the ESP32-S3 serial port if prompted.
4. Rest your left hand flat on the table, palm down, with your fingers straight. Hold still for three seconds. When **USB · 6 sensors active** appears, bend one finger at a time to verify the mapping.
5. Choose **Calibrate** to set a new zero and reset the camera. Recalibrate after moving any sensor. **Disconnect USB** returns to manual control.

## Wiring and mounting

See the [illustrated wiring guide](ulanish.html). Disconnect USB and any other power supply before changing wires. Use a USB data cable. Check that the GPIOs are available on your board and your modules support 3.3 V power and logic.

| Bus | SDA | SCL | AD0 to GND (0x68) | AD0 to 3V3 (0x69) |
| --- | --- | --- | --- | --- |
| 1 | GPIO8 | GPIO9 | Ring | Middle |
| 2 | GPIO10 | GPIO11 | Index | Thumb |
| 3 | GPIO12 | GPIO13 | Back of hand | Little finger |

Each pair shares SDA and SCL. Keep the three buses separate and connect all grounds together. Connect VCC to 3V3 on compatible modules. Pull SDA and SCL up to 3.3 V. Never apply 5 V to ESP32-S3 GPIOs. On MPU6500 modules, SDA may be labeled SDI, SCL may be SCLK and AD0 may be SDO. Tie CS or nCS high to 3V3 for I²C if exposed. Leave INT, XDA and XCL disconnected.

Mount the reference module on the back of the hand, aligned with the middle finger. Place each finger sensor between the PIP and DIP joints, centered on the middle phalanx. Place the thumb sensor on the proximal phalanx. Point Y toward the fingertip and Z outward. Secure the sensors with straps and leave enough slack in the cables for joint movement.

## ESP-IDF temporary firmware

The [RAM program](firmware/ram4/main/probe.c) runs until power is removed or the board resets. The existing flash firmware then starts again. Use an ESP-IDF 5.5 environment and adjust the port as needed. Do not use `idf.py flash` for this RAM project.

```sh
cd firmware/ram4
IDF_TARGET=esp32s3 idf.py build
uvx esptool --chip esp32s3 --port /dev/cu.usbmodem1301 --no-stub --after no-reset load-ram build/probe.bin
```

The firmware reads all three pairs sequentially using the hardware I²C controller. The first two pairs are required. With only the palm sensor on bus 3, the little finger stays open. With bus 3 empty, keep the palm still because there is no reference sensor.

## MicroPython alternative

For an ESP32-S3 running MicroPython, check `PINS` in [main.py](firmware/main.py). The default is `((8, 9), (10, 11), (12, 13))`. The separate `BUS_PINS` setting in [bench.py](firmware/bench.py) only controls the bench test.

Install [uv](https://docs.astral.sh/uv/) and run these commands from the project root to list ports and run the bench test without saving it to the board.

```sh
uvx mpremote connect list
uvx mpremote run firmware/bench.py
```

Test one module at a time, then each pair. A missing address is expected with only one sensor connected. The scanner should find `0x68` and `0x69` on a complete bus. Register `WHO_AM_I` at `0x75` should return `0x70` for MPU6500 or `0x68` for MPU6050. During each 10-second test, rotate the modules in turn. Every half second, `peak` shows the largest absolute raw gyro reading across the three axes. Check that the correct peak rises and both sample counts are positive. This test checks communication and motion only.

To start streaming on boot, back up any existing files named `main.py` and `bench.py` on the board. These commands replace them and assume only one MicroPython board is connected.

```sh
uvx mpremote fs cp firmware/bench.py :bench.py
uvx mpremote fs cp firmware/main.py :main.py
uvx mpremote reset
```

## USB protocol and motion tracking

The target rate is one frame every 20 ms at 115200 baud. Each sensor contributes six signed 16-bit big-endian values in hex, ordered GX, GY, GZ, AX, AY, AZ.

- `DG1,ms,hex` carries palm, thumb, index, middle, ring and optionally little finger.
- `DG4,ms,hex` carries ring, middle, index and thumb in physical wiring order. The simulator reverses that order for display.
- `IDS` reports chip IDs in bus and address order. `ERR` identifies a bus and address to inspect.

Calibration estimates gyro bias and mounting tilt. The tracker integrates angular velocity using elapsed time and uses gravity to correct tilt during slower motion. Palm orientation rotates the entire model. Finger flexion is measured relative to the palm. Without a magnetometer, heading can drift. Recalibrate if the orientation shifts.

For single-plane motion, the middle phalanx angle combines MCP and PIP flexion. The model divides the relative angle by 2.04 for fingers and 1.48 for the thumb. These are approximations. Individual joint angles, complex thumb motion and fingertip positions need additional measurements for independent verification.

## Validation targets

Start with the index finger on a hinge and check it against a protractor. Repeat on the hand. For each trial, record a reference angle and raw readings. For timing analysis, pair measurements by timestamp and flag delayed or missing samples. The firmware timestamps each complete frame. Independent sample timestamps and CSV exports of raw readings, angles and quality flags are future work.

| Test | Target |
| --- | --- |
| Repeat 0°, 30°, 60° and 90° five times each | Mean absolute error ≤ 5° at each angle |
| Slowly tilt both sensors on one rigid surface through ±45° | Relative angle stays within 5° of zero |
| Hold the hand flat for 60 seconds | First and last five-second averages differ by ≤ 3° |
| Bend and release ten times | Return within ±5° of zero every time |
| Record USB data for 60 seconds | At least 3,000 fresh valid pairs and no gap over 100 ms |

If hinge accuracy exceeds hand accuracy, check strap movement and cable tension first.

## Build and test

Run these commands from the project root. The browser tests require Chrome.

```sh
npm ci
npm run build
node tests/simulator.cjs
node tests/serial.cjs
node tests/palm.mjs
python3 -B -m unittest discover -s tests -v
```

Edit [sim/main.js](sim/main.js) and its imports, then rebuild [sim/glove.js](sim/glove.js).

## References

- [MicroPython ESP32 and SoftI2C](https://docs.micropython.org/en/latest/esp32/quickref.html)
- [ESP32-S3-DevKitC-1 v1.1 pinout](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32s3/esp32-s3-devkitc-1/user_guide_v1.1.html)
- [MPU6500 register map](https://www.ic-components.jp/files/5b/MPU-6500.pdf)
- [MPU6050 register map](https://cec-code-lab.aps.edu/downloads/mpu-6050_register-map.pdf)
