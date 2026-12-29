import re

ACKNOWLEDGED = {'submitted': 200, 'received_key_validation_pending': 202}
PRE_POST = ('Live ownership key not verified', 'Page not directly indexable',
            'Canonical or robots verification failed', 'Oversized page',
            'Key file/content mismatch', 'Invalid notification')

def apply_receipt(pending, receipt, date_for):
    status = receipt.get('status')
    expected = ACKNOWLEDGED.get(status)
    if expected is None and status != 'failed':
        return
    commit = receipt.get('sourceCommit', '')
    urls = receipt.get('urls')
    if expected is None and (not urls or receipt.get('postAttempted') is False or (not receipt.get('postAttempted') and receipt.get('error') in PRE_POST)):
        return
    if (not re.fullmatch(r'[a-f0-9]{40}', commit) or not isinstance(urls, list)
            or not 1 <= len(urls) <= 20 or not all(isinstance(url, str) for url in urls)
            or len(set(urls)) != len(urls)):
        raise ValueError('Invalid receipt batch')
    if expected is not None and receipt.get('httpStatus') != expected:
        raise ValueError('Acknowledgement status does not match the HTTP receipt')
    for url in pending.keys() & set(urls):
        date = date_for(commit, url)
        declared = receipt.get('urlLastmods')
        if date is None or (declared is not None and declared.get(url) != date):
            raise ValueError('Receipt does not match its versioned sitemap')
        if date != pending[url]:
            continue
        if expected is None:
            raise ValueError('Previous POST outcome unknown; manual reconciliation required')
        del pending[url]
