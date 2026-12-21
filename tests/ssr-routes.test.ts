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

  it("emits canonical URLs, keyword meta tags, OG/Twitter tags, and valid JSON-LD on public routes", async () => {
    for (const [path, expectedType] of [
      ["/", "ProfilePage"],
      ["/work", "CollectionPage"],
      ["/work/portfolio-test-case", "CreativeWork"],
      ["/blog", "Blog"],
    ] as const) {
      const res = await handleRequest(new Request(`http://localhost${path}`));
      assert.equal(res.status, 200, `Expected 200 for ${path}`);
      const html = await res.text();

      assert.match(html, /<meta charSet="utf-8"\s*\/>/i, `Missing UTF-8 charset on ${path}`);
      assert.match(
        html,
        /<meta name="viewport" content="width=device-width, initial-scale=1"\s*\/>/i,
        `Missing responsive viewport meta on ${path}`
      );
      assert.match(html, /rel="canonical"/, `Missing canonical on ${path}`);
      assert.match(html, /name="keywords"/, `Missing keywords meta on ${path}`);
      assert.match(html, /property="og:image"/, `Missing og:image on ${path}`);
      assert.match(html, /name="twitter:card"/, `Missing twitter:card on ${path}`);
      assert.match(html, /application\/ld\+json/, `Missing JSON-LD on ${path}`);

      const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      assert.ok(match && match[1], `Expected JSON-LD script body on ${path}`);
      const parsed = JSON.parse(match[1]);
      assert.equal(parsed["@context"], "https://schema.org");
      assert.ok(
        JSON.stringify(parsed).includes(expectedType),
        `Expected JSON-LD on ${path} to include ${expectedType}`
      );
    }
  });

  it("serves dynamic /robots.txt, /sitemap.xml, and /rss.xml and marks admin routes noindex", async () => {
    const robotsRes = await handleRequest(new Request("http://localhost/robots.txt"));
    assert.equal(robotsRes.status, 200);
    assert.match(robotsRes.headers.get("Content-Type") || "", /text\/plain/);
    const robotsText = await robotsRes.text();
    assert.match(robotsText, /Disallow: \/admin/);
    assert.match(robotsText, /Disallow: \/api\//);
    assert.match(robotsText, /Sitemap: https?:\/\/.+\/sitemap\.xml/);

    const sitemapRes = await handleRequest(new Request("http://localhost/sitemap.xml"));
    assert.equal(sitemapRes.status, 200);
    assert.match(sitemapRes.headers.get("Content-Type") || "", /application\/xml/);
    const sitemapXml = await sitemapRes.text();
    assert.match(sitemapXml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
    assert.match(sitemapXml, /\/work<\/loc>/);
    assert.match(sitemapXml, /\/blog<\/loc>/);
    assert.match(sitemapXml, /\/work\/portfolio-test-case<\/loc>/);

    const rssRes = await handleRequest(new Request("http://localhost/rss.xml"));
    assert.equal(rssRes.status, 200);
    assert.match(rssRes.headers.get("Content-Type") || "", /application\/rss\+xml/);
    const rssXml = await rssRes.text();
    assert.match(rssXml, /<rss version="2\.0"/);
    assert.match(rssXml, /\/rss\.xml/);

    const loginRes = await handleRequest(new Request("http://localhost/admin/login"));
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.headers.get("X-Robots-Tag"), "noindex, nofollow");
    const loginHtml = await loginRes.text();
    assert.match(loginHtml, /name="robots" content="noindex, nofollow"/);
  });
});
