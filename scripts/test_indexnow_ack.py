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


import io, json, os, runpy, subprocess, tempfile, urllib.request, zipfile
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

target='https://sankkostnaden.se/bredband/mobilt-bredband/'
source='a'*40
head='b'*40
created=datetime.now(timezone.utc).isoformat()
version='2026-12-18'
run={'id':7,'created_at':created,'path':'.github/workflows/indexnow-discovery.yml','head_branch':'main','head_repository':{'full_name':'owner/site'},'event':'workflow_run'}
script=Path(__file__).with_name('indexnow-receipts.py')

def verify_workflow_history(mode):
    with tempfile.TemporaryDirectory() as root:
        root=Path(root)
        (root/'indexnow-receipt.json').write_text(json.dumps({'sourceCommit':head,'reviewedCommit':source,'status':'prepared_not_submitted','urlLastmods':{target:version},'urls':[target]}))
        def get(req, **kw):
            assert req.full_url.startswith('https://api.github.com/')
            url=req.full_url.split('/actions/')[-1]
            if url.startswith('workflows/'):
                result={'total_count':1,'workflow_runs':[run]}
            elif url.startswith('runs/7/artifacts'):
                result={'artifacts':[{'id':9,'name':'indexnow-discovery-receipt-'+source,'expired':False}]} if mode=='acked' else {'artifacts':[]}
            elif url.startswith('runs/7/jobs'):
                result={'jobs':[{'steps':[{'name':'Notify only recently and substantively changed canonical URLs','conclusion':'success' if mode=='lost' else 'skipped','started_at':created}]}]}
            else:
                raise AssertionError(url)
            return io.BytesIO(json.dumps(result).encode())
        def git(args, **kw):
            if args[1]=='rev-parse': return head
            assert args[2]==source+':public/sitemap.xml'
            return '<urlset><url><loc>'+target+'</loc><lastmod>'+version+'</lastmod></url></urlset>'
        class Zip:
            def open(self, req, **kw):
                archive=io.BytesIO()
                with zipfile.ZipFile(archive,'w') as bundle:
                    bundle.writestr('indexnow-receipt.json',json.dumps({'sourceCommit':source,'httpStatus':202,'status':'received_key_validation_pending','urls':[target]}))
                archive.seek(0)
                return archive
        with patch.dict(os.environ,{'GITHUB_REPOSITORY':'owner/site','GITHUB_TOKEN':'test','INDEXNOW_OUT_DIR':str(root),'INDEXNOW_PENDING_FILE':str(root/'pending')}), patch.object(subprocess,'check_output',git), patch.object(urllib.request,'urlopen',get), patch.object(urllib.request,'build_opener',lambda *args:Zip()):
            try:
                runpy.run_path(str(script))
            except SystemExit as error:
                assert mode=='lost' and 'no receipt' in str(error), error
                assert not (root/'pending').exists()
            else:
                assert mode!='lost'
                assert json.loads((root/'pending').read_text())['urls']==([] if mode=='acked' else [target])


class WorkflowHistoryTest(unittest.TestCase):
    def test_pre_post_acknowledged_and_ambiguous_runs(self):
        for mode in ('pre-post', 'acked', 'lost'):
            with self.subTest(mode=mode):
                verify_workflow_history(mode)
