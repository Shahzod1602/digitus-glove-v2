import struct
import unittest
from unittest.mock import Mock, patch
from firmware import bench, main


class StreamTest(unittest.TestCase):
    def test_stream_order_and_dropout(self):
        machine = Mock()
        machine.Pin.side_effect = lambda n: n
        machine.SoftI2C.side_effect = lambda **kw: kw["sda"]
        timer = Mock()
        timer.ticks_ms.return_value = 42
        timer.ticks_diff.side_effect = lambda a, b: a-b
        driver = Mock()
        driver.ADDRESSES = bench.ADDRESSES
        driver.prepare.return_value = bench.ADDRESSES
        samples = iter(range(6))

        def sample(bus, addr):
            if next(samples, None) is None:
                raise OSError()
            return bus, addr, -32768, 0, 32767, -1

        driver.sample.side_effect = sample
        with patch.dict('sys.modules', machine=machine, bench=driver), \
                patch.object(main, 'time', timer), patch('builtins.print') as output:
            main.stream()
        tag, tick, payload = output.call_args_list[0].args[0].split(',')
        self.assertEqual((tag, tick), ('DG1', '0'))
        rows = list(struct.iter_unpack('>6h', bytes.fromhex(payload)))
        self.assertEqual([row[:2] for row in rows], [
            (12,104), (10,105), (10,104), (8,105), (8,104), (12,105)])
        self.assertEqual(rows[0][2:], (-32768,0,32767,-1))
        output.assert_called_with('ERR,3,0x68')
