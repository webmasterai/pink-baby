import { writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

const username = "admin@pinkbaby.local";
const password = "NRGF2pAI7Qo4-gPbA9";
const hash = bcrypt.hashSync(password, 12);
const ok = bcrypt.compareSync(password, hash);
if (!ok) throw new Error("hash verify failed");

const sessionSecret = randomBytes(32).toString("hex");
const authSecret = randomBytes(32).toString("hex");
const csrfSecret = randomBytes(32).toString("hex");

const contents = `# Local CMS / app secrets — do not commit
NEXT_PUBLIC_SITE_URL=http://localhost:3000

AUTH_SECRET=${authSecret}
CSRF_SECRET=${csrfSecret}

CMS_ADMIN_USERNAME=${username}
CMS_ADMIN_PASSWORD_HASH=${hash}
CMS_SESSION_SECRET=${sessionSecret}
`;

writeFileSync(new URL("../.env.local", import.meta.url), contents, "utf8");
console.log("wrote .env.local");
console.log("username", username);
console.log("hash_ok", ok);
