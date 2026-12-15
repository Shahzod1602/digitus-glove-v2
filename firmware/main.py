"""ESP32-S3 USB stream. Copy this file and bench.py to the board root."""
import binascii
import struct
import time

# (SDA, SCL), same order as the wiring diagram. Check board pin availability.
PINS = ((8, 9), (10, 11), (12, 13))
# Output: reference, thumb, index, middle, ring, little.
LAYOUT = ((2, 0x68), (1, 0x69), (1, 0x68), (0, 0x69), (0, 0x68), (2, 0x69))


def frame(ms, readings):
    payload = bytearray(12 * len(readings))
    for i, sample in enumerate(readings):
        struct.pack_into(">hhhhhh", payload, i * 12, *sample)
    return "%s,%d,%s" % ("DG4" if len(readings) == 4 else "DG1", ms, binascii.hexlify(payload).decode())


def stream():
    import bench
    from machine import Pin, SoftI2C

    buses = []
    layout = LAYOUT
    for i, (sda, scl) in enumerate(PINS):
        bus = SoftI2C(sda=Pin(sda), scl=Pin(scl), freq=400000)
        ready = bench.prepare(bus)
        if i == 2 and not ready:
            # DG4 uses physical order: ring, middle, index, thumb.
            layout = LAYOUT[4:0:-1]
            break
        for addr in bench.ADDRESSES:
            # Only the final slot (little finger) is optional.
            if (i, addr) == LAYOUT[-1] and addr not in ready:
                layout = LAYOUT[:-1]
                continue
            if addr not in ready:
                print("ERR,%d,0x%02X" % (i + 1, addr))
                return
        buses.append(bus)

    time.sleep_ms(100)
    previous = time.ticks_ms()
    elapsed = 0
    while True:
        start = time.ticks_ms()
        elapsed += time.ticks_diff(start, previous)
        previous = start
        readings = []
        for index, addr in layout:
            try:
                data = bench.sample(buses[index], addr)
                while data is None and time.ticks_diff(time.ticks_ms(), start) < 16:
                    time.sleep_ms(1)
                    data = bench.sample(buses[index], addr)
            except OSError:
                data = None
            if data is None:
                print("ERR,%d,0x%02X" % (index + 1, addr))
                return
            readings.append(data)
        print(frame(elapsed, readings))
        remaining = 20 - time.ticks_diff(time.ticks_ms(), start)
        if remaining > 0:
            time.sleep_ms(remaining)


if __name__ == "__main__":
    while True:
        try:
            stream()
        except OSError:
            print("ERR,I2C")
        time.sleep_ms(1500)
