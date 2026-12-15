import io
import struct
import unittest
from contextlib import redirect_stdout
from unittest.mock import Mock, call, patch

from firmware import bench


class BenchTest(unittest.TestCase):
    def setUp(self):
        timer = patch.object(bench, 'time')
        self.clock = timer.start()
        self.addCleanup(timer.stop)
        self.bus = Mock()
        self.bus.scan.return_value = [0x68, 0x69]
        self.output = io.StringIO()
        capture = redirect_stdout(self.output)
        capture.__enter__()
        self.addCleanup(capture.__exit__, None, None, None)

    def test_empty(self):
        self.bus.scan.return_value = []
        self.assertEqual(bench.prepare(self.bus), [])
        self.bus.readfrom_mem.assert_not_called()

    def test_single_module(self):
        self.bus.scan.return_value = [0x69]
        self.bus.readfrom_mem.return_value = b'\x68'
        self.assertEqual(bench.prepare(self.bus), [0x69])
        self.bus.readfrom_mem.assert_called_once_with(0x69, 0x75, 1)
        writes = self.bus.writeto_mem.call_args_list
        self.assertIn(call(0x69, 0x19, b'\x09'), writes)
        self.assertFalse(any(w.args[1] == 0x1D for w in writes))

    def test_mpu6500_pair(self):
        self.bus.readfrom_mem.return_value = b'\x70'
        self.assertEqual(bench.prepare(self.bus), [0x68, 0x69])
        for addr in (0x68, 0x69):
            self.bus.writeto_mem.assert_any_call(addr, 0x1D, b'\x03')

    def test_wrong_id_or_io_error(self):
        for failure in (b'\x00', OSError()):
            self.bus.readfrom_mem.side_effect = [failure, b'\x68']
            self.assertEqual(bench.prepare(self.bus), [0x69])
            for write in self.bus.writeto_mem.call_args_list:
                self.assertEqual(write.args[0], 0x69)

    def test_wait_for_data_ready(self):
        for status in (0, 2, 16):
            self.bus.readfrom_mem.return_value = bytes([status])
            self.assertIsNone(bench.sample(self.bus, 0x68))
        self.assertEqual(self.bus.readfrom_mem.call_count, 3)

    def test_dual_motion(self):
        self.clock.ticks_diff.side_effect = [0, 500] * 20
        def read(addr, reg, size):
            if reg == 0x75:
                return b'\x68' if addr == 0x68 else b'\x70'
            if reg == 0x3A:
                return b'\x03'
            self.assertEqual((reg, size), (0x3B, 14))
            return struct.pack('>7h', 0, 0, 16000, -999, 1, -300 if addr == 0x69 else 2, 3)
        self.bus.readfrom_mem.side_effect = read
        bench.monitor(self.bus, bench.prepare(self.bus))
        self.assertIn('0x68 peak=3 | 0x69 peak=300', self.output.getvalue())
        self.assertIn('0x69 samples=20', self.output.getvalue())
