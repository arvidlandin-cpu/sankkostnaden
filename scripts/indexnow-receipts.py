import io, json, os, re, subprocess, urllib.error, urllib.request, zipfile
from pathlib import Path
from datetime import datetime, timedelta, timezone
from xml.etree import ElementTree
from indexnow_ack import apply_receipt

def stop(message):
    raise SystemExit(message)

repository = os.environ['GITHUB_REPOSITORY']
if not re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+', repository):
    stop('Invalid repository context.')
head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
if not re.fullmatch(r'[a-f0-9]{40}', head):
    stop('Invalid checked-out source commit.')
api = 'https://api.github.com/repos/' + repository
headers = {'Authorization': 'Bearer ' + os.environ['GITHUB_TOKEN'],
           'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}

def get_json(path):
    try:
        with urllib.request.urlopen(urllib.request.Request(api + path, headers=headers), timeout=30) as response:
            return json.load(response)
    except Exception:
        stop('Prior-receipt GitHub API verification failed; no submission allowed.')

plan = json.loads((Path(os.environ['INDEXNOW_OUT_DIR']) / 'indexnow-receipt.json').read_text())
if (plan.get('sourceCommit') != head or plan.get('status') != 'prepared_not_submitted'
        or not isinstance(plan.get('urlLastmods'), dict) or set(plan['urlLastmods']) != set(plan['urls'])):
    stop('Invalid dry-run plan; no submission allowed.')
pending = dict(plan['urlLastmods'])
known_sitemaps = {}
def date_for(commit, url):
    if commit not in known_sitemaps:
        xml = subprocess.check_output(['git', 'show', commit + ':public/sitemap.xml'], text=True)
        rows = {}
        for row in ElementTree.fromstring(xml).findall('{*}url'):
            location, date = row.findtext('{*}loc'), row.findtext('{*}lastmod')
            if not location or not date or location in rows:
                stop('Invalid receipt source sitemap; no submission allowed.')
            rows[location] = date
        known_sitemaps[commit] = rows
    return known_sitemaps[commit].get(url)

# Receipts and eligible URL versions both have a 30-day window.
cutoff = datetime.now(timezone.utc) - timedelta(days=30)
artifacts, previous = [], None
for number in range(1, 21):
    listing = get_json('/actions/artifacts?per_page=100&page=' + str(number))
    page = listing.get('artifacts')
    if not isinstance(page, list) or len(page) > 100:
        stop('Invalid artifact listing; no submission allowed.')
    for artifact in page:
        created = datetime.fromisoformat(artifact['created_at'].replace('Z', '+00:00'))
        if previous is not None and created > previous:
            stop('Artifact API did not return newest first; no submission allowed.')
        previous = created
        if created >= cutoff and re.fullmatch(r'indexnow-discovery-receipt-[a-f0-9]{40}', artifact.get('name', '')):
            artifacts.append(artifact)
    if len(page) < 100 or (previous is not None and previous < cutoff):
        break
else:
    stop('Prior-receipt scan is incomplete; no submission allowed.')

def may_have_posted(run_id):
    jobs = get_json('/actions/runs/' + str(run_id) + '/jobs?filter=all&per_page=100')
    if not isinstance(jobs.get('jobs'), list) or jobs.get('total_count') != len(jobs['jobs']):
        stop('Incomplete prior job history; no submission allowed.')
    return any(step.get('name') == 'Notify only recently and substantively changed canonical URLs'
               and step.get('conclusion') != 'skipped' and step.get('started_at')
               for job in jobs['jobs'] for step in (job.get('steps') or []))

# A POST with a lost artifact cannot be safely reissued automatically.
artifact_run_ids = {a.get('workflow_run', {}).get('id') for a in artifacts}
for number in range(1, 21):
    prior = get_json('/actions/workflows/indexnow-discovery.yml/runs?status=completed&per_page=100&page=' + str(number))
    runs = prior.get('workflow_runs')
    if not isinstance(runs, list) or len(runs) > 100:
        stop('Invalid prior runs listing; no submission allowed.')
    older = True
    for run in runs:
        when = datetime.fromisoformat(run['created_at'].replace('Z', '+00:00'))
        if when >= cutoff:
            older = False
            if run['id'] not in artifact_run_ids and may_have_posted(run['id']):
                stop('A prior attempt may have posted but has no receipt; reconcile before retrying.')
    if len(runs) < 100 or older:
        break
else:
    stop('Prior runs scan is incomplete; no submission allowed.')

checked_runs = {}
for artifact in artifacts:
    if artifact.get('expired'):
        stop('A recent receipt expired before its state could be verified; no submission allowed.')
    run_id = artifact.get('workflow_run', {}).get('id')
    artifact_id = artifact.get('id')
    if not isinstance(run_id, int) or not isinstance(artifact_id, int):
        stop('Invalid prior artifact metadata; no submission allowed.')
    if run_id not in checked_runs:
        run = get_json('/actions/runs/' + str(run_id))
        checked_runs[run_id] = (
            run.get('path') == '.github/workflows/indexnow-discovery.yml'
            and run.get('head_branch') == 'main'
            and run.get('head_repository', {}).get('full_name') == repository
            and run.get('event') in ('workflow_run', 'workflow_dispatch'))
    if not checked_runs[run_id]:
        continue
    # workflow_run metadata can describe the default-branch revision,
    # rather than our explicit checkout. The receipt's sourceCommit wins.
    try:
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, request, fp, code, message, response_headers, new_url):
                return None
        try:
            response = urllib.request.build_opener(NoRedirect).open(urllib.request.Request(
                api + '/actions/artifacts/' + str(artifact_id) + '/zip', headers=headers), timeout=30)
        except urllib.error.HTTPError as error:
            if error.code not in (301, 302, 303, 307, 308):
                raise
            from urllib.parse import urlsplit
            location = error.headers.get('Location', '')
            destination = urlsplit(location)
            if destination.scheme != 'https' or destination.username or destination.password or not (
                    (destination.hostname or '').endswith('.blob.core.windows.net')
                    or (destination.hostname or '').endswith('.githubusercontent.com')):
                stop('Untrusted artifact redirect; no submission allowed.')
            # Never forward the GitHub bearer token to signed blob storage.
            response = urllib.request.urlopen(location, timeout=30)
        with response:
            archive = response.read(5_000_001)
        if len(archive) > 5_000_000:
            stop('Oversized receipt artifact; no submission allowed.')
        with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
            receipts = [entry for entry in bundle.infolist()
                        if entry.filename == 'indexnow-receipt.json'
                        or entry.filename.endswith('/indexnow-receipt.json')]
            # always() upload can contain only the failed production proof.
            # No receipt is not an acknowledgement of any submission.
            if not receipts:
                if may_have_posted(run_id):
                    stop('A prior attempt may have posted but lacks a receipt; reconcile before retrying.')
                continue
            if len(receipts) != 1 or receipts[0].file_size > 1_000_000:
                stop('Invalid prior receipt; no submission allowed.')
            receipt = json.loads(bundle.read(receipts[0]))
    except Exception:
        stop('Prior receipt could not be verified; no submission allowed.')
    apply_receipt(pending, receipt, date_for)
    if not pending:
        break

Path(os.environ['INDEXNOW_PENDING_FILE']).write_text(json.dumps({
    'sourceCommit': head, 'reviewedCommit': plan['reviewedCommit'], 'urls': sorted(pending)
}) + '\\n')
print(f'{len(pending)} reviewed URL versions without a verified acknowledgement.')
