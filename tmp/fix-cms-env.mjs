import { writeFileSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import bcrypt from "bcryptjs";
import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;

const root = resolve(import.meta.dirname, "..");
const username = "admin@pinkbaby.local";
const password = "NRGF2pAI7Qo4-gPbA9";
const hash = bcrypt.hashSync(password, 12);
if (!bcrypt.compareSync(password, hash)) throw new Error("hash verify failed");

const sessionSecret = randomBytes(32).toString("hex");
const authSecret = randomBytes(32).toString("hex");
const csrfSecret = randomBytes(32).toString("hex");

// Escape $ so Next.js / dotenv-expand does not treat $2b $12 $salt as empty vars.
const escapedHash = hash.replaceAll("$", "\\$");

const contents = `# Local CMS / app secrets — do not commit
NEXT_PUBLIC_SITE_URL=http://localhost:3000

AUTH_SECRET=${authSecret}
CSRF_SECRET=${csrfSecret}

CMS_ADMIN_USERNAME=${username}
CMS_ADMIN_PASSWORD_HASH=${escapedHash}
CMS_SESSION_SECRET=${sessionSecret}
`;

writeFileSync(resolve(root, ".env.local"), contents, "utf8");
console.log("wrote .env.local with escaped bcrypt hash");

// Clear and reload like Next does
for (const key of [
  "CMS_ADMIN_USERNAME",
  "CMS_ADMIN_PASSWORD_HASH",
  "CMS_SESSION_SECRET",
]) {
  delete process.env[key];
}
loadEnvConfig(root, true);

const loaded = process.env.CMS_ADMIN_PASSWORD_HASH || "";
console.log("loaded_username", process.env.CMS_ADMIN_USERNAME);
console.log("loaded_hash", loaded);
console.log("hash_ok", bcrypt.compareSync(password, loaded));
console.log("secret_len", (process.env.CMS_SESSION_SECRET || "").length);
console.log(
  "file_snippet",
  readFileSync(resolve(root, ".env.local"), "utf8")
    .split("\n")
    .find((l) => l.startsWith("CMS_ADMIN_PASSWORD_HASH=")),
);
