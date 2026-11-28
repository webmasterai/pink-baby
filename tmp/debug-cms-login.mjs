import nextEnv from "@next/env";
import bcrypt from "bcryptjs";

const { loadEnvConfig } = nextEnv;
process.env.NODE_ENV = "development";
const { combinedEnv } = loadEnvConfig(process.cwd(), true, console, true);

const username = combinedEnv.CMS_ADMIN_USERNAME || "";
const hash = combinedEnv.CMS_ADMIN_PASSWORD_HASH || "";
const secret = combinedEnv.CMS_SESSION_SECRET || "";
const password = "NRGF2pAI7Qo4-gPbA9";
const tryUser = "admin@pinkbaby.local";

console.log({
  username,
  usernameLen: username.length,
  usernameJson: JSON.stringify(username),
  hashPrefix: hash.slice(0, 7),
  hashLen: hash.length,
  hashLooksBcrypt: /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash),
  secretLen: secret.length,
  userMatch: username.trim() === tryUser.trim(),
  userMatchCi: username.trim().toLowerCase() === tryUser.trim().toLowerCase(),
  pwOk: bcrypt.compareSync(password, hash),
});

// Browser-like login against live server (localhost)
const base = "http://localhost:3000";
const csrfRes = await fetch(`${base}/api/csrf`, { credentials: "include" });
const setCookies = csrfRes.headers.getSetCookie?.() || [];
const csrfJson = await csrfRes.json();
const cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");

const loginRes = await fetch(`${base}/api/admin/auth/login`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-csrf-token": csrfJson.csrfToken,
    Cookie: cookieHeader,
  },
  body: JSON.stringify({
    username: tryUser,
    password,
    next: "/admin",
  }),
});
console.log("localhost login", loginRes.status, await loginRes.text());
