# Spectrum V2 Phase 10 — Release Preparation

Frontend implementation preserved exactly (no feature or UI changes). This phase adds release documentation, verifies
independent installation, audits the repository, and prepares publication without pushing.

## 1. Repository audit

- Branch prepared: `release/v2.0.0` (from `c15eda1`, Phase 09.3 checkpoint).
- Suggested publication tag: `spectrum-v2.0.0-rc.1` (annotated), distinct from internal phase tags.
- Marketing website: `quanlinx-website/` is untracked, ignored by `/quanlinx-website/` in `.gitignore`, files intact,
  not present in the release tree.
- Existing ERP commits, 18 tags and `stash@{0}` (RC.2 corrections) preserved locally; nothing rewritten or deleted.
- Tracked snapshot: 921 files, 76.3 MB (mostly screenshot evidence); largest file 0.8 MB — within GitHub limits.
- No Git remote is currently configured in the local repository.

## 2. Secrets / confidential-information audit

- No API keys, tokens, private keys, CI secrets or credential files in the tracked tree or history paths scanned.
- No personal/local absolute paths or personal email addresses. All records use fictional `.example` domains.
- The only credentials are intentional public demo credentials (`demo@quanlinx.example` / `SpectrumDemo!24`,
  `samira@…`, 2FA `246810`, recovery `QLX-RECOVERY-01`) documented in `README.md`. They access mock providers only.
- No `.env` files are tracked. `.gitignore` covers env files, node_modules, dist, logs and the website.
- Test screenshots contain synthetic data only.
- No license file exists. Add an explicit license before public distribution if desired (owner decision).

## 3. Independent installation and build

Verified from an exported snapshot of the tracked tree (no `node_modules`, no marketing website):

- `git archive` → 921 files, `quanlinx-website/` absent.
- Clean `npm ci` → 241 packages installed.
- `npm run typecheck` → passed.
- `npm run build` → passed (pre-existing >500 kB advisory unchanged).

Full suite and browser harnesses were validated at the Phase 09.3 checkpoint (254 tests / 52 files, responsive
9×20, workflows 12/12, responsive audit 0 issues).

## 4. Publication-blocking issue: historical website contamination

The current branch **history** contains the marketing website in one commit even though the tree is clean:

```
467dc87  Phase 09.2 final …   ← added quanlinx-website/ (69 files)
f491c15  Repo: untrack …      ← removed it from tracking
```

Any normal `git push` of this history would publish the website files (and its history) in the GitHub repository.
A tree-only exclusion is not sufficient: reachable history must be filtered.

**Recommended strategy (does not touch the local repository):**

Publish from a filtered clone. Local commits, tags, stash and the website work remain untouched.

```bash
# 0) Safety backup of the local repository (all refs; stash is already safe locally)
git bundle create ../quanlinx-all-refs.bundle --all

# 1) Filtered mirror clone of the prepared release branch
git clone --no-local --mirror "E:/quanlinx-code/New folder" ../quanlinx-publish.git
cd ../quanlinx-publish.git

# 2a) Preferred: git-filter-repo (pipx install git-filter-repo)
git filter-repo --path quanlinx-website --invert-paths --force

# 2b) Fallback if git-filter-repo is unavailable (Git Bash)
git filter-branch --force --index-filter \
  "git rm -r --cached --ignore-unmatch quanlinx-website" \
  --prune-empty --tag-name-filter cat -- --all
git for-each-ref --format="%(refname)" refs/original | xargs -n 1 git update-ref -d
git reflog expire --expire=now --all
git gc --prune=now

# 3) Verify the contamination is gone from tree AND all history
git ls-tree -r HEAD --name-only | grep -i quanlinx-website || echo "tree clean"
git log --all --oneline -- quanlinx-website | wc -l   # must print 0
git rev-list --objects --all | grep -i quanlinx-website | wc -l   # must print 0

# 4) Publish (only from the filtered clone)
git remote add origin https://github.com/ifhamellahi2/quanlinx-web-client.git
git push -u origin release/v2.0.0
git push origin spectrum-v2.0.0-rc.1
# optional: push the remaining clean tags
git push --tags
```

Notes:

- The clone is a mirror; after `git filter-repo` the remote is removed, so step 4 re-adds it.
- `--tag-name-filter cat` retargets tags whose commits were rewritten.
- Never force-push the local working repository. The local `release/v2.0.0` branch remains the staging source.
- **Validated:** the fallback procedure was executed on a disposable mirror clone of this repository. After deleting
  `refs/original`, expiring reflogs and `git gc --prune=now`, both `git log --all --oneline -- quanlinx-website` and
  `git rev-list --objects --all | grep -i quanlinx-website` returned 0 results while the release tree stayed clean.
- A mirror clone also copies `refs/stash`; after filtering it is clean, but do not push the stash. Preserve the local
  RC.2 stash separately if desired: `git stash show -p stash@{0} > rc2-stash.patch`.

**Fallback if history rewriting is not acceptable:** publish an orphan snapshot of the release tree (no prior
history; still clean):

```bash
cd "E:/quanlinx-code/New folder"
git archive --format=zip -o ../quanlinx-release.zip release/v2.0.0
mkdir ../quanlinx-snapshot && cd ../quanlinx-snapshot
unzip ../quanlinx-release.zip   # or Expand-Archive on Windows
git init -b release/v2.0.0
git add .
git commit -m "QuanLinx Spectrum V2.0 release candidate 1"
git tag -a spectrum-v2.0.0-rc.1 -m "QuanLinx Spectrum V2.0 release candidate 1"
git remote add origin https://github.com/ifhamellahi2/quanlinx-web-client.git
git push -u origin release/v2.0.0
git push origin spectrum-v2.0.0-rc.1
```

Trade-off: the filtered-clone path keeps the ERP phase history; the orphan path loses history but guarantees no
marketing assets or marketing history are ever reachable.

## 5. Publication checklist

1. Approve the documents in this phase (`README.md`, `AGENTS.md`, `ODOO-INTEGRATION.md`, this report).
2. Run the filtered-clone procedure and its three verification commands.
3. Confirm the GitHub repository visibility and license decision.
4. Push only from the filtered clone; never from the unfiltered local repository.
5. Sync marketing website captures from `screenshots/` through its independent workflow — never by adding the
   website into this repository.

## 6. Remaining limitations

- Human visual approval of the UI remains outstanding (agent cannot render images).
- Firefox/WebKit and real devices are untested; Chromium-only evidence.
- The package version remains `1.0.0-rc.2`; the publication tag is intentionally `spectrum-v2.0.0-rc.1`. Align the
  version label at release time if the owner wants a single numbering scheme.
- Live Odoo integration is not implemented; see `ODOO-INTEGRATION.md` for the verified discovery/integration plan.
