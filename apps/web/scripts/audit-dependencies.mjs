/**
 * NEXUS fail-closed npm audit policy.
 *
 * Runs the full `npm audit --json`, prints the raw report to the log for review,
 * and fails on any high or critical finding. There are no exceptions: the
 * temporary GHSA-fc5q-39xc-vjpf exception (approved 2026-11-18) was removed on
 * 2026-12-08 after npm audit stopped reporting the advisory.
 */
import { spawnSync } from "node:child_process";

const fail = (reason) => {
  console.error("[NEXUS audit policy] FAIL: " + reason);
  process.exit(1);
};

// Node refuses to spawn .cmd shims without a shell on Windows. The command is a
// constant string, so running it through the shell does not widen the input surface.
const options = { encoding: "utf8", maxBuffer: 10 * 1024 * 1024, windowsHide: true };
const result =
  process.platform === "win32"
    ? spawnSync("npm audit --json", { ...options, shell: true })
    : spawnSync("npm", ["audit", "--json"], options);
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.error || ![0, 1].includes(result.status)) {
  fail("npm audit could not run successfully");
}

let report;
try {
  report = JSON.parse(result.stdout);
} catch {
  fail("npm audit did not produce valid JSON");
}
if (
  !report ||
  !report.metadata ||
  !report.vulnerabilities ||
  typeof report.vulnerabilities !== "object" ||
  Array.isArray(report.vulnerabilities)
) {
  fail("Unexpected npm audit report schema; cannot evaluate findings safely");
}

const severe = Object.entries(report.vulnerabilities).filter(([, finding]) =>
  ["high", "critical"].includes(finding.severity),
);
if (severe.length > 0) {
  fail("High or critical findings: " + severe.map(([name]) => name).join(", "));
}
const counts = report.metadata.vulnerabilities || {};
console.log(
  "\n[NEXUS audit policy] PASS: no high or critical dependency findings " +
    `(low ${counts.low ?? 0}, moderate ${counts.moderate ?? 0}).`,
);
