import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";

function runIsolated(scriptBody: string, envExtra?: Record<string, string>) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-paths-data-dir");
  fs.mkdirSync(casesDir, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(casesDir, "data-"));
  const file = path.join(casesDir, `case-${process.pid}-${Date.now()}.mts`);
  fs.writeFileSync(
    file,
    `
process.env.DATA_DIR = ${JSON.stringify(dataDir)};
process.env.CMS_BOOTSTRAP = "1";
process.env.NODE_ENV = "test";
${scriptBody}
`,
  );
  const result = spawnSync(process.execPath, ["--import", "tsx", file], {
    encoding: "utf8",
    cwd: root,
    // Set DATA_DIR in the environment so ESM imports see it before module eval.
    env: {
      ...process.env,
      DATA_DIR: dataDir,
      CMS_BOOTSTRAP: "1",
      NODE_ENV: "test",
      ...envExtra,
    },
  });
  const cleanup = () => {
    try {
      fs.unlinkSync(file);
    } catch {
      // ignore
    }
    try {
      fs.rmSync(dataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  };
  if (result.status !== 0) {
    cleanup();
    throw new Error(
      `paths-data-dir case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return { out: result.stdout, dataDir };
}

describe("relocated DATA_DIR consistency", () => {
  it("default root (no DATA_DIR) is the sibling pink-baby-data folder", () => {
    const root = process.cwd();
    const file = path.join(root, "tests", ".tmp-paths-data-dir", "default-case.mts");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      `
delete process.env.DATA_DIR;
import assert from "node:assert/strict";
import path from "node:path";
import { getDataRoot } from "../../lib/paths.ts";
const resolved = path.resolve(getDataRoot());
const expected = path.resolve(process.cwd(), "..", "pink-baby-data");
assert.equal(resolved, expected);
assert.equal(path.basename(resolved), "pink-baby-data");
console.log("default-ok");
`,
    );
    const result = spawnSync(process.execPath, ["--import", "tsx", file], {
      encoding: "utf8",
      cwd: root,
      env: { ...process.env, NODE_ENV: "test" },
    });
    try {
      fs.unlinkSync(file);
    } catch {
      // ignore
    }
    if (result.status !== 0) {
      throw new Error(result.stdout + result.stderr);
    }
    assert.match(result.stdout, /default-ok/);
  });

  it("CMS store, uploads, backups and storage share the same DATA_DIR", () => {
    const { out } = runIsolated(`
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resetDbConnection } from "../../lib/db.ts";
import {
  getBackupsDir,
  getDataRoot,
  getDbPath,
  getStoreDir,
  getUploadsDir,
} from "../../lib/paths.ts";
import { listBackups, createBackup } from "../../lib/cms/backup.ts";
import { ensureCmsSeeded } from "../../lib/cms/seed.ts";
import { saveNewsletterSubscriber } from "../../lib/storage.ts";

resetDbConnection();
ensureCmsSeeded();

const root = getDataRoot();
assert.ok(root.length > 0);
assert.equal(getStoreDir(), path.join(root, "store"));
assert.equal(getDbPath(), path.join(root, "store", "pinkbaby.sqlite"));
assert.equal(getUploadsDir(), path.join(root, "uploads"));
assert.equal(getBackupsDir(), path.join(root, "backups"));

await saveNewsletterSubscriber("paths-check@mail.pk");
assert.equal(fs.existsSync(path.join(root, "newsletter-subscribers.json")), true);
assert.equal(fs.existsSync(getDbPath()), true);

const backup = createBackup("paths-test-actor");
assert.ok(backup.name.endsWith(".sqlite"));
assert.equal(fs.existsSync(backup.path), true);
const listed = listBackups();
assert.ok(listed.some((b) => b.name === backup.name));
for (const b of listed) {
  assert.equal(fs.existsSync(path.join(getBackupsDir(), b.name)), true);
}

console.log("consistent-ok");
`);
    assert.match(out, /consistent-ok/);
  });
});
