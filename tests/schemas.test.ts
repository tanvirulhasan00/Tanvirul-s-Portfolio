import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  blogPostSchema,
  messageSchema,
  profileSchema,
  projectSchema,
  siteSettingsSchema,
} from "../app/lib/schemas.ts";
import {
  FALLBACK_EDUCATIONS,
  FALLBACK_EXPERIENCES,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
  FALLBACK_SKILLS_BY_GROUP,
  FALLBACK_SOCIALS,
} from "../app/lib/fallback-data.ts";
import { resolvePostAuthor } from "../app/lib/blog-author.ts";
import {
  extractGoogleDriveFileId,
  getImageFallbackUrl,
  normalizeImageUrl,
} from "../app/lib/image-url.ts";

describe("Zod validation schemas", () => {
  it("accepts a valid contact message", () => {
    const result = messageSchema.safeParse({
      name: "Hiring Manager",
      email: "hiring@example.com",
      subject: "Senior SQA Role",
      body: "We reviewed your portfolio and would like to schedule an interview.",
    });
    assert.equal(result.success, true);
  });

  it("rejects invalid contact email and short message body", () => {
    const result = messageSchema.safeParse({
      name: "A",
      email: "not-an-email",
      subject: "X",
      body: "short",
    });
    assert.equal(result.success, false);
    if (!result.success) {
      const fields = new Set(result.error.issues.map((i) => i.path[0]));
      assert.ok(fields.has("name"));
      assert.ok(fields.has("email"));
      assert.ok(fields.has("subject"));
      assert.ok(fields.has("body"));
    }
  });

  it("enforces kebab-case slugs on projects and blog posts", () => {
    const badProject = projectSchema.safeParse({
      title: "Test Project",
      slug: "Invalid Slug!",
      shortDescription: "Short description with enough characters for validation.",
      description: "A".repeat(60),
      images: [],
      technologies: ["Playwright"],
      featured: true,
    });
    assert.equal(badProject.success, false);

    const goodBlog = blogPostSchema.safeParse({
      slug: "playwright-flaky-tests",
      title: "Eliminating Flaky Tests in CI",
      excerpt: "Practical techniques to stabilize end-to-end test suites in CI pipelines.",
      content: "A".repeat(120),
      tags: ["Playwright", "CI"],
      readTime: 4,
      publishedAt: Date.now(),
      authorId: "admin-1",
    });
    assert.equal(goodBlog.success, true);
  });

  it("validates profile and site settings optional fields", () => {
    assert.equal(
      profileSchema.safeParse({
        name: FALLBACK_PROFILE.name,
        title: FALLBACK_PROFILE.title,
        location: FALLBACK_PROFILE.location,
        email: FALLBACK_PROFILE.email,
        phone: FALLBACK_PROFILE.phone,
        showPhone: false,
        availability: "available",
        website: FALLBACK_PROFILE.website,
        summary: FALLBACK_PROFILE.summary,
      }).success,
      true
    );

    assert.equal(
      siteSettingsSchema.safeParse({
        siteName: "Tanvirul Hasan",
        siteDescription: "Portfolio of Tanvirul Hasan, SQA Engineer.",
        metaTitle: "Tanvirul Hasan — SQA Engineer",
        metaDescription: "Explore QA case studies, automation work, and field notes.",
        maintenanceMode: false,
      }).success,
      true
    );
  });
});

describe("Seed fallback data integrity", () => {
  it("hides phone number by default and provides complete portfolio sections", () => {
    assert.equal(FALLBACK_PROFILE.showPhone, false);
    assert.ok(FALLBACK_SKILLS_BY_GROUP.length >= 4);
    assert.ok(FALLBACK_EXPERIENCES.length >= 1);
    assert.ok(FALLBACK_EDUCATIONS.length >= 1);
    assert.ok(FALLBACK_PROJECTS.length >= 2);
    for (const p of FALLBACK_PROJECTS) {
      assert.match(p.slug, /^[a-z0-9-]+$/);
    }
  });
});

describe("Blog author resolution", () => {
  it("falls back automatically to profile info when manual authorName is empty", () => {
    const resolved = resolvePostAuthor(
      { authorName: "   ", authorTitle: "", authorBio: "", authorAvatarUrl: "" },
      FALLBACK_PROFILE,
      FALLBACK_SOCIALS
    );
    assert.equal(resolved.isCustom, false);
    assert.equal(resolved.name, FALLBACK_PROFILE.name);
    assert.equal(resolved.title, FALLBACK_PROFILE.title);
    assert.equal(resolved.socials.length, FALLBACK_SOCIALS.length);
  });

  it("uses manual author info when authorName is provided", () => {
    const resolved = resolvePostAuthor(
      {
        authorName: "Ayesha Rahman",
        authorTitle: "Guest QA Lead",
        authorBio: "Specializes in API contract testing.",
        authorAvatarUrl: "https://example.com/ayesha.png",
      },
      FALLBACK_PROFILE,
      FALLBACK_SOCIALS
    );
    assert.equal(resolved.isCustom, true);
    assert.equal(resolved.name, "Ayesha Rahman");
    assert.equal(resolved.title, "Guest QA Lead");
    assert.equal(resolved.summary, "Specializes in API contract testing.");
    assert.equal(resolved.avatarUrl, "https://example.com/ayesha.png");
    assert.equal(resolved.socials.length, 0);
  });
});

describe("Image URL normalization (Google Drive / Dropbox / GitHub)", () => {
  it("converts Google Drive sharing, open, and uc links to direct lh3 URLs", () => {
    const fileId = "1voOC1k_qXoQQKjfvIyMhJSckhnUMSsjA";
    const expected = `https://lh3.googleusercontent.com/d/${fileId}`;

    assert.equal(
      normalizeImageUrl(`https://drive.google.com/file/d/${fileId}/view?usp=sharing`),
      expected
    );
    assert.equal(
      normalizeImageUrl(`https://drive.google.com/open?id=${fileId}`),
      expected
    );
    assert.equal(
      normalizeImageUrl(`https://drive.google.com/uc?export=view&id=${fileId}`),
      expected
    );
    assert.equal(extractGoogleDriveFileId(expected), fileId);
    assert.equal(
      getImageFallbackUrl(`https://drive.google.com/file/d/${fileId}/view?usp=sharing`),
      `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`
    );
  });

  it("converts GitHub blob and Dropbox share links and leaves normal HTTPS URLs unchanged", () => {
    assert.equal(
      normalizeImageUrl("https://github.com/user/repo/blob/main/assets/cover.png"),
      "https://raw.githubusercontent.com/user/repo/main/assets/cover.png"
    );
    assert.equal(
      normalizeImageUrl("https://www.dropbox.com/s/abc123/photo.jpg?dl=0"),
      "https://www.dropbox.com/s/abc123/photo.jpg?raw=1"
    );
    assert.equal(
      normalizeImageUrl("https://images.unsplash.com/photo-123.jpg"),
      "https://images.unsplash.com/photo-123.jpg"
    );
  });
});
