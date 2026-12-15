"""Digitus Glove v2 — ESP32-S3 bench test."""

import struct
import time

# (SDA, SCL) — choose available GPIOs on your board.
BUS_PINS = ((8, 9),)
ADDRESSES = (0x68, 0x69)
MODELS = {0x68: "MPU6050", 0x70: "MPU6500"}
WHO_AM_I = 0x75
INT_STATUS = 0x3A
ACCEL_XOUT_H = 0x3B


def configure(bus, addr, ident):
    bus.writeto_mem(addr, 0x6B, b"\x01")  # Sleep off, PLL
    time.sleep_ms(100)
    bus.writeto_mem(addr, 0x6C, b"\x00")  # All axes active
    bus.writeto_mem(addr, 0x1A, b"\x03")  # DLPF, 1 kHz
    bus.writeto_mem(addr, 0x19, b"\x09")  # 1000 / (9 + 1) = 100 Hz
    bus.writeto_mem(addr, 0x1B, b"\x00")  # +/-250 deg/s
    bus.writeto_mem(addr, 0x1C, b"\x00")  # +/-2 g
    if ident == 0x70:
        bus.writeto_mem(addr, 0x1D, b"\x03")  # MPU6500 ACCEL_CONFIG2
    bus.writeto_mem(addr, 0x38, b"\x01")  # Data ready


def prepare(bus):
    found = bus.scan()
    print("I2C:", " ".join("0x%02X" % a for a in found) or "empty")
    ready = []
    for addr in ADDRESSES:
        if addr not in found:
            print("0x%02X not found" % addr)
            continue
        try:
            ident = bus.readfrom_mem(addr, WHO_AM_I, 1)[0]
            print("0x%02X WHO_AM_I=0x%02X" % (addr, ident))
            if ident not in MODELS:
                print("Unknown ID. Skipping setup.")
                continue
            print(MODELS[ident])
            configure(bus, addr, ident)
            ready.append(addr)
        except OSError as error:
            print("0x%02X I2C error:" % addr, error)
    return ready


def sample(bus, addr):
    if bus.readfrom_mem(addr, INT_STATUS, 1)[0] & 1 == 0:
        return None
    ax, ay, az, _, gx, gy, gz = struct.unpack(
        ">hhhhhhh", bus.readfrom_mem(addr, ACCEL_XOUT_H, 14)
    )
    return gx, gy, gz, ax, ay, az


def monitor(bus, addresses):
    print("Rotate each module in turn during the 10-second test.")
    totals = {a: 0 for a in addresses}
    for _ in range(20):
        peaks = {a: 0 for a in addresses}
        start = time.ticks_ms()
        while time.ticks_diff(time.ticks_ms(), start) < 500:
            for addr in addresses:
                try:
                    data = sample(bus, addr)
                except OSError as error:
                    print("0x%02X connection lost:" % addr, error)
                    return
                if data is not None:
                    totals[addr] += 1
                    peaks[addr] = max(peaks[addr], abs(data[0]), abs(data[1]), abs(data[2]))
            time.sleep_ms(1)
        print(" | ".join("0x%02X peak=%d" % (a, peaks[a]) for a in addresses))
    for addr in addresses:
        print("0x%02X samples=%d" % (addr, totals[addr]))
        if not totals[addr]:
            print("No fresh readings.")
    if len(addresses) == 2 and all(totals.values()):
        print("Received data from both addresses.")


def main():
    from machine import Pin, SoftI2C

    for sda, scl in BUS_PINS:
        print("SDA=GPIO%d SCL=GPIO%d" % (sda, scl))
        bus = SoftI2C(sda=Pin(sda), scl=Pin(scl), freq=400000)
        addresses = prepare(bus)
        if addresses:
            time.sleep_ms(100)
            monitor(bus, addresses)


if __name__ == "__main__":
    main()
