---
name: release
description: Cut a Matcha release - checks, version, migrations, annotated tag, deploy report, rollback.
disable-model-invocation: true
---

# Release

Cut `vX.Y.Z` from `main`: pushing the tag runs `.github/workflows/release.yml` (CI, image `ghcr.io/jbastard/matcha-app:X.Y.Z`, deploy to `https://matcha.dishaah.fr`). The spec is the Release skill section of `docs/specs/hosting-and-release.md`.

**Confirmation gate.** Pushing the tag, creating the GitHub Release, and every redeploy (`gh workflow run`, `gh run rerun`) each wait for the user's explicit yes in chat, given after you showed the exact command. A yes covers only the command it answered. A **stop** ends the skill: print `Release stopped: <reason>` and what the user can do about it, and run nothing further.

Run every command from the repository root.

## 1. Checks

Run `git fetch origin main --tags`, then each check in order. Each failing check is a stop with the reason shown.

| Check | Command | Passes when | Stop reason |
| --- | --- | --- | --- |
| On `main` | `git branch --show-current` | prints `main` | `not on main (on <branch>)` |
| Clean tree | `git status --porcelain` | prints nothing | `working tree is dirty` plus the listed paths |
| Equal to `origin/main` | `git rev-list --left-right --count HEAD...origin/main` | prints `0	0` | `local main is <right> behind and <left> ahead of origin/main` |
| Green CI | `gh run list --workflow ci.yml --branch main --event push --commit "$(git rev-parse HEAD)" --limit 1 --json status,conclusion,url` | one run, `status` `completed`, `conclusion` `success` | `no CI run for HEAD`, `CI still running: <url>`, or `CI is <conclusion>: <url>` |

The fifth check, the unused tag, needs the version: it closes step 2.

Done when all four pass.

## 2. Version

Find the last release: `git describe --tags --abbrev=0 --match 'v[0-9]*'`. It fails when no tag exists: then the proposal is `v0.1.0`, the first release.

Otherwise read `git log --no-merges --oneline <last>..HEAD` and the migrations added since `<last>` (step 3's script lists them), then propose one bump with a one-line reason:

- minor (`v0.Y+1.0`) when the commits add a feature;
- patch (`v0.Y.Z+1`) when they only fix;
- `v1.0.0` only when the user says the mandatory part is ready for the defense.

No commit convention exists: judge from the subjects. The user confirms or gives another `vX.Y.Z`, which must be greater than the last tag.

Close with the tag check: `git tag -l vX.Y.Z` and `git ls-remote --tags origin refs/tags/vX.Y.Z` both print nothing, otherwise stop with `tag vX.Y.Z already exists`.

Done when the user has confirmed a version whose tag is unused.

## 3. Migrations

```bash
node .claude/skills/release/destructive-migrations.ts <last-tag>
```

Omit `<last-tag>` for the first release. The script lists the migrations under `server/migrations` added since that tag and flags `DROP`, `RENAME`, `ALTER ... TYPE`, `SET NOT NULL`, and `ADD ... NOT NULL` without `DEFAULT`, ignoring comments and string literals.

- Every file `nothing flagged`, or `No migration added`: ask nothing, go to step 4.
- Each `FLAGGED` file: show its flagged lines and ask, one file per question, whether it keeps the previous image (the last tag) working against the migrated schema. Migrations are never reversed and `deploy.sh` rolls back the image only, so the previous image must survive the new schema: expand now, contract in a later release (ADR 0003). A no is a stop: `<file> breaks the previous image; split it into expand and contract`.

Done when every flagged file has the user's yes.

## 4. Notes and tag

Draft the notes in Markdown into a file from `mktemp`:

```
vX.Y.Z

<one-paragraph summary>

## Changes
- <one line per meaningful commit since the last tag, merged by topic>

## Migrations
- <each migration file added since the last tag, or "None">
```

Show the notes and these commands, then wait for the gate:

```bash
git tag -a vX.Y.Z --cleanup=whitespace -F <notes-file>
git push origin vX.Y.Z
```

`--cleanup=whitespace` keeps the `##` headings, which the default `strip` mode deletes as comments.

Done when the tag is on `origin`.

## 5. Report

Find the tag's run; it can take a few seconds to appear, so retry until it does:

```bash
gh run list --workflow release.yml --event push --commit "$(git rev-parse 'vX.Y.Z^{commit}')" --limit 1 --json databaseId,url
```

Watch it in the background (CI, build and deploy outlast a foreground command):

```bash
gh run watch <databaseId> --exit-status --compact
```

Then read `curl -sS https://matcha.dishaah.fr/health`. The release is live when the run succeeded and the body is `{"status":"ok","version":"X.Y.Z"}`. A `version` equal to the last tag means `deploy.sh` failed the new release's migration or health check and rolled back on its own.

- Live: show the command, wait for the gate, then run
  `gh release create vX.Y.Z --verify-tag --title vX.Y.Z --notes-from-tag`.
- Run failed or `version` differs: go to step 6.

First release only: the GHCR package is created private, so the deploy job fails to pull until the user makes it public (wizard of issue 49, step 7). When `gh run view <databaseId> --log-failed` shows that pull failure, ask the user to make `matcha-app` public, then offer `gh run rerun <databaseId> --failed` behind the gate and repeat this step.

Done when the GitHub Release exists, or step 6 has started.

## 6. Rollback

Reached when the run fails, `version` does not match, or the user reports a problem later in the session. Show what failed (`gh run view <databaseId> --log-failed`, the `/health` body).

The rollback target is the last tag from step 2. With none (first release), there is nothing to redeploy: report the failure and stop.

Otherwise offer the redeploy and wait for the gate:

```bash
gh workflow run release.yml --ref <last-tag>
```

The `workflow_dispatch` run keeps the `production` Environment's tag restriction and skips the build since the image already exists. Find it with `gh run list --workflow release.yml --event workflow_dispatch --commit "$(git rev-parse '<last-tag>^{commit}')" --limit 1 --json databaseId,url`, watch it as in step 5, and read `/health` again: it must show the last tag's version. The faulty tag stays; it gets no GitHub Release.

Done when `/health` shows the last tag's version, or the user declined the redeploy.

## Final report

Tag, run URL, `/health` body, and the Release URL or the rollback outcome.
