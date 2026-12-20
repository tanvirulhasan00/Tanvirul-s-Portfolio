import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequestHandler, type ServerBuild } from "react-router";
import { SignJWT } from "jose";

const buildUrl = new URL("../build/server/index.js", import.meta.url).href;
const serverBuild = (await import(buildUrl)) as ServerBuild;
const handleRequest = createRequestHandler(serverBuild, "test");

async function createTestSessionCookie(uid = "0iQU5d51WMbNUz29wXLUUDDSdig2") {
  const secret = new TextEncoder().encode(
    process.env.SESSION_SECRET || "dev-session-secret-portfoliodb-310a7-local-only"
  );
  const token = await new SignJWT({
    uid,
    email: "tanvirhasan00@gmail.com",
    role: "admin",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(secret);
  return `__session=${token}`;
}

describe("Portfolio SSR routes & security guards", () => {
  it("renders the home page with hero test run, sections, contact form, and single footer", async () => {
    const res = await handleRequest(new Request("http://localhost/"));
    assert.equal(res.status, 200);
    const html = await res.text();

    assert.match(html, /Tanvirul Hasan/);
    assert.match(html, /profile\.identity/);
    assert.match(html, /Coverage matrix/i);
    assert.match(html, /Executed work/i);
    assert.match(html, /Case files/i);
    assert.match(html, /Education/i);
    assert.match(html, /Send a message/i);

    // Ensure there is only a single site-level footer landmark (no duplicate footers)
    const footerMatches = html.match(/<footer\b/g) || [];
    assert.equal(footerMatches.length, 1, `Expected 1 <footer>, found ${footerMatches.length}`);
  });

  it("renders /work index and /work/:slug case file detail", async () => {
    const listRes = await handleRequest(new Request("http://localhost/work"));
    assert.equal(listRes.status, 200);
    const listHtml = await listRes.text();
    assert.match(listHtml, /\/work\/portfolio-test-case/);
    assert.match(listHtml, /aria-label="Breadcrumb"/);

    const detailRes = await handleRequest(
      new Request("http://localhost/work/portfolio-test-case")
    );
    assert.equal(detailRes.status, 200);
    const detailHtml = await detailRes.text();
    assert.match(detailHtml, /VERIFIED CASE FILE/);
    assert.match(detailHtml, /aria-label="Breadcrumb"/);
  });

  it("returns 404 for unknown project or blog slugs", async () => {
    const res = await handleRequest(
      new Request("http://localhost/work/does-not-exist-slug-999")
    );
    assert.equal(res.status, 404);
  });

  it("renders /blog index cleanly with author info", async () => {
    const res = await handleRequest(new Request("http://localhost/blog"));
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Writing &amp; field notes/);
    assert.match(html, /aria-label="About the author"/);
    assert.match(html, /Written by (?:<!-- -->)?Tanvirul Hasan/);
  });

  it("redirects unauthenticated /admin requests to /admin/login", async () => {
    const res = await handleRequest(new Request("http://localhost/admin"));
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("Location"), "/admin/login");
  });

  it("renders /admin/login", async () => {
    const res = await handleRequest(new Request("http://localhost/admin/login"));
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Admin sign in/);
  });

  it("blocks unauthenticated POST /api/ai-assist with 401", async () => {
    const res = await handleRequest(
      new Request("http://localhost/api/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "draft", input: "Test topic" }),
      })
    );
    assert.equal(res.status, 401);
  });

  it("validates contact form POST and handles honeypot submissions safely", async () => {
    const badForm = new FormData();
    badForm.set("name", "A");
    badForm.set("email", "bad");
    badForm.set("subject", "x");
    badForm.set("body", "short");

    const badRes = await handleRequest(
      new Request("http://localhost/?index", { method: "POST", body: badForm })
    );
    assert.equal(badRes.status, 400);

    const spamForm = new FormData();
    spamForm.set("name", "Spammer");
    spamForm.set("email", "spam@example.com");
    spamForm.set("subject", "Buy now");
    spamForm.set("body", "Spam content with more than ten characters.");
    spamForm.set("companyWebsite", "https://spam.example");

    const spamRes = await handleRequest(
      new Request("http://localhost/?index", { method: "POST", body: spamForm })
    );
    assert.equal(spamRes.status, 200);
  });

  it("allows authenticated admin access to /admin and all admin sub-routes", async () => {
    const cookie = await createTestSessionCookie();

    const sessionRes = await handleRequest(
      new Request("http://localhost/api/auth/session", { headers: { Cookie: cookie } })
    );
    assert.equal(sessionRes.status, 200);
    const sessionJson = (await sessionRes.json()) as { authenticated: boolean; user?: { uid: string } };
    assert.equal(sessionJson.authenticated, true);
    assert.equal(sessionJson.user?.uid, "0iQU5d51WMbNUz29wXLUUDDSdig2");

    for (const path of [
      "/admin",
      "/admin/profile",
      "/admin/socials",
      "/admin/skills",
      "/admin/experience",
      "/admin/education",
      "/admin/projects",
      "/admin/testimonials",
      "/admin/blog",
      "/admin/blog/new",
      "/admin/messages",
      "/admin/settings",
    ]) {
      const res = await handleRequest(
        new Request(`http://localhost${path}`, { headers: { Cookie: cookie } })
      );
      assert.equal(res.status, 200, `Expected 200 for ${path}, got ${res.status}`);
      if (path === "/admin/profile") {
        const html = await res.text();
        assert.match(html, /aria-label="Breadcrumb"/);
      }
    }

    const logoutRes = await handleRequest(
      new Request("http://localhost/api/auth/logout", {
        method: "POST",
        headers: { Cookie: cookie, Accept: "text/html" },
      })
    );
    assert.equal(logoutRes.status, 302);
    assert.equal(logoutRes.headers.get("Location"), "/admin/login");
  });
});
