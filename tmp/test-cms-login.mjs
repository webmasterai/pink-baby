const base = "http://127.0.0.1:3000";

const csrfRes = await fetch(`${base}/api/csrf`, { credentials: "include" });
const csrfCookies = csrfRes.headers.getSetCookie?.() || [];
const csrfJson = await csrfRes.json();
const cookieHeader = csrfCookies.map((c) => c.split(";")[0]).join("; ");

const loginRes = await fetch(`${base}/api/admin/auth/login`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-csrf-token": csrfJson.csrfToken,
    Cookie: cookieHeader,
  },
  body: JSON.stringify({
    username: "admin@pinkbaby.local",
    password: "NRGF2pAI7Qo4-gPbA9",
  }),
});

const body = await loginRes.text();
console.log("status", loginRes.status);
console.log("body", body.slice(0, 300));
