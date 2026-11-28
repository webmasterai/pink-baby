import fs from "node:fs";
import path from "node:path";

/**
 * Persistent data root.
 * - Local default: sibling `../pink-baby-data` (outside the Next.js project)
 *   so SQLite WAL/SHM writes do not trigger Turbopack HMR reload loops.
 * - Legacy local path `./data` is migrated once on first boot.
 * - Coolify/Docker: set `DATA_DIR=/data` and mount the volume at `/data`
 *   (never mount over `/app` or `.next`).
 */

function legacyInProjectDataRoot(): string {
  return path.join(process.cwd(), "data");
}

function defaultExternalDataRoot(): string {
  return path.resolve(process.cwd(), "..", "pink-baby-data");
}

function copyDirRecursive(src: string, dest: string): void {
  // turbopackIgnore: runtime data paths are outside the app graph.
  if (!fs.existsSync(/*turbopackIgnore: true*/ src)) return;
  fs.mkdirSync(/*turbopackIgnore: true*/ dest, { recursive: true });
  for (const entry of fs.readdirSync(/*turbopackIgnore: true*/ src, {
    withFileTypes: true,
  })) {
    const from = path.join(/*turbopackIgnore: true*/ src, entry.name);
    const to = path.join(/*turbopackIgnore: true*/ dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(from, to);
    } else if (entry.isFile()) {
      fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(to), {
        recursive: true,
      });
      fs.copyFileSync(
        /*turbopackIgnore: true*/ from,
        /*turbopackIgnore: true*/ to,
      );
    }
  }
}

/**
 * One-time copy of store/uploads/backups from the legacy in-project `data/`
 * folder into the external data root. Never deletes the legacy copy.
 */
function migrateLegacyDataDirIfNeeded(targetRoot: string): void {
  const legacyRoot = legacyInProjectDataRoot();
  if (path.resolve(legacyRoot) === path.resolve(targetRoot)) return;

  const legacyDb = path.join(
    /*turbopackIgnore: true*/ legacyRoot,
    "store",
    "pinkbaby.sqlite",
  );
  const targetDb = path.join(
    /*turbopackIgnore: true*/ targetRoot,
    "store",
    "pinkbaby.sqlite",
  );
  if (
    !fs.existsSync(/*turbopackIgnore: true*/ legacyDb) ||
    fs.existsSync(/*turbopackIgnore: true*/ targetDb)
  ) {
    return;
  }

  const marker = path.join(
    /*turbopackIgnore: true*/ targetRoot,
    ".migrated-from-project-data",
  );
  fs.mkdirSync(/*turbopackIgnore: true*/ targetRoot, { recursive: true });

  for (const name of ["store", "uploads", "backups"] as const) {
    copyDirRecursive(
      path.join(/*turbopackIgnore: true*/ legacyRoot, name),
      path.join(/*turbopackIgnore: true*/ targetRoot, name),
    );
  }

  fs.writeFileSync(
    /*turbopackIgnore: true*/ marker,
    `Copied from ${legacyRoot} at ${new Date().toISOString()}\n` +
      `Legacy folder was left in place; safe to delete after verifying the site.\n`,
    "utf8",
  );
  console.info(
    `[paths] Migrated local data from ${legacyRoot} → ${targetRoot} (legacy left intact)`,
  );
}

export function getDataRoot(): string {
  if (process.env.DATA_DIR) return process.env.DATA_DIR;
  const target = defaultExternalDataRoot();
  try {
    migrateLegacyDataDirIfNeeded(target);
  } catch (err) {
    console.error(
      "[paths] Failed to migrate legacy ./data into external data root:",
      err instanceof Error ? err.message : err,
    );
  }
  return target;
}

export function getStoreDir(): string {
  return path.join(getDataRoot(), "store");
}

export function getDbPath(): string {
  return path.join(getStoreDir(), "pinkbaby.sqlite");
}

export function getUploadsDir(): string {
  return path.join(getDataRoot(), "uploads");
}

export function getBackupsDir(): string {
  return path.join(getDataRoot(), "backups");
}

export function getMigrationLockPath(): string {
  return path.join(getDataRoot(), "cms-migrate.lock");
}
