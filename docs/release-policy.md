# NEXUS release and risk-acceptance policy

Approved by the repository owner on **2026-11-18**.

## Licence and versioning

- The project is licensed under [MIT](../LICENSE), copyright 2026 Christopher Doyle.
- Versions use [Semantic Versioning](https://semver.org/) in the form MAJOR.MINOR.PATCH.
- `v1.0.0` was tagged and published on 2026-11-18 after the [release checklist](release-checklist.md) passed.
- Later releases need their own passing CI run and an explicit owner decision; no tag is authorised by this policy alone.

## Local deployment boundary

NEXUS v1 targets **single-owner localhost use**. Remote or multi-user deployment is unsupported.
The owner explicitly accepts the documented residual same-user report-directory race
only in a trusted environment without hostile same-user processes. This is not a
claim of isolation against malware, local adversaries, or process compromise.
See [security audit](security-audit.md) for the precise limitations.

## Dependency audit policy

- `apps/web/scripts/audit-dependencies.mjs` prints the full `npm audit --json`
  report and fails on **any** high or critical finding. There are no active
  exceptions. CI also runs a separate production-dependency audit.
- History: on 2026-11-18 the owner approved a 30-day exception limited to
  [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)
  (picomatch, development tooling only). On 2026-12-08 `npm audit` no longer
  reported the advisory against the locked tree, so the exception was removed
  before its 2026-12-18 expiry.
- Any new exception needs a recorded owner approval, an exact scope and an
  expiry date.

## Recorded accessibility evidence and remaining release gates

On 2026-11-18 the owner reported successful keyboard navigation and Windows
Narrator announcements of buttons, labels and status messages in NEXUS. The
owner subsequently tested Chrome responsive emulation at 400px and confirmed
mobile navigation worked after the requested Narrator check. This is
owner-reported manual evidence on a desktop browser, **not** an independent
assistive-technology certification or a physical-device test.

The owner approved publication of `v1.0.0` on 2026-11-18 for the documented
local-only, single-user scope with the listed accepted limitations. The
release workflow creates the tag and official GitHub Release **only after**
the release-candidate commit's API, web and browser CI jobs all succeed and
`main` still points to that commit. That one-time publication workflow was
removed on 2026-12-08 after the release was published.
