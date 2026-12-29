import unittest
from indexnow_ack import apply_receipt

class ReceiptTest(unittest.TestCase):
    def test_pre_post_failure_then_recovery_then_repeat(self):
        target = 'https://sankkostnaden.se/bredband/mobilt-bredband/'
        day = '2026-12-18'
        dates = lambda commit, url: day
        pending = {target: day}
        apply_receipt(pending, {'status': 'failed'}, dates)
        self.assertEqual(pending, {target: day})
        receipt = {'status': 'received_key_validation_pending', 'httpStatus': 202,
                   'sourceCommit': 'a' * 40, 'urls': [target], 'urlLastmods': {target: day}}
        apply_receipt(pending, receipt, dates)
        self.assertEqual(pending, {})
        preflight = {target: day}
        apply_receipt(preflight, {**receipt, 'status': 'failed', 'postAttempted': False}, dates)
        self.assertEqual(preflight, {target: day})
        repeat = {target: day}
        apply_receipt(repeat, receipt, dates)
        self.assertEqual(repeat, {})
        changed = {target: '2026-12-29'}
        apply_receipt(changed, receipt, dates)
        self.assertEqual(changed, {target: '2026-12-29'})
        with self.assertRaises(ValueError):
            apply_receipt({target: day}, {**receipt, 'httpStatus': 400}, dates)
        with self.assertRaises(ValueError):
            apply_receipt({target: day}, {**receipt, 'status': 'failed', 'postAttempted': True}, dates)

