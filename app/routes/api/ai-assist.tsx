import { type ActionFunctionArgs } from "react-router";
import { z } from "zod";
import { getSessionFromCookie } from "~/lib/server/auth";
import { generateWithGemini, getGeminiApiKey } from "~/lib/server/gemini";
import type { AIAssistRequest, AIAssistResponse, AIAssistStructuredDraft } from "~/types";

const aiRequestSchema = z.object({
  action: z.enum(["draft", "outline", "rewrite", "grammar", "excerpt", "seo"]),
  input: z.string().trim().min(1, "Input text is required").max(30000),
  context: z
    .object({
      topic: z.string().max(300).optional(),
      outline: z.string().max(3000).optional(),
      tone: z.enum(["professional", "technical", "conversational"]).optional(),
      length: z.enum(["short", "medium", "long"]).optional(),
      existingContent: z.string().max(30000).optional(),
    })
    .optional(),
});

const SYSTEM_PROMPT = `You are a concise, senior technical writer helping Tanvirul Hasan (a Software Quality Assurance Engineer who also builds full-stack web apps) author high-signal engineering blog posts.
Guidelines:
- Write clear, concrete, technically accurate prose with practical examples (test cases, code snippets, checklists).
- Zero fluff, zero filler intros ("In today's fast-paced world..."), zero marketing clichés.
- Use clean Markdown headings (## and ###), bullet lists, and fenced code blocks where useful.
- Follow the requested tone, length, and output format strictly.`;

const DRAFT_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING", description: "Clear, specific article title (40-75 chars)" },
    slug: { type: "STRING", description: "URL-friendly lowercase kebab-case slug" },
    excerpt: {
      type: "STRING",
      description: "Complete 140-160 character summary in active voice without trailing ellipsis",
    },
    tags: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "3 to 5 concise topic tags",
    },
    seoTitle: { type: "STRING", description: "SEO meta title under 60 characters" },
    seoDescription: { type: "STRING", description: "SEO meta description 140-155 characters" },
    content: {
      type: "STRING",
      description: "Full Markdown article body starting directly with the intro or first ## section (no duplicate # H1 title)",
    },
  },
  required: ["title", "slug", "excerpt", "tags", "seoTitle", "seoDescription", "content"],
};

const SEO_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    excerpt: { type: "STRING", description: "Complete 140-160 character summary in active voice" },
    tags: { type: "ARRAY", items: { type: "STRING" }, description: "3 to 5 concise topic tags" },
    seoTitle: { type: "STRING", description: "SEO meta title under 60 characters" },
    seoDescription: { type: "STRING", description: "SEO meta description 140-155 characters" },
  },
  required: ["excerpt", "tags", "seoTitle", "seoDescription"],
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildPrompt(action: AIAssistRequest["action"], input: string, context?: AIAssistRequest["context"]): string {
  const tone = context?.tone || "professional";
  const wordTarget =
    context?.length === "short"
      ? "600-900"
      : context?.length === "long"
      ? "1600-2200"
      : "1000-1400";

  switch (action) {
    case "draft":
      return `Generate a complete, search-optimized technical blog post as structured JSON.
Topic: ${context?.topic || input}
Outline: ${context?.outline || "Create a crisp, practical structure with clear ## headings"}
Tone: ${tone}
Target body length: ${wordTarget} words
Notes: ${input}

Requirements:
- Start "content" directly with a sharp hook paragraph and ## headings (do not repeat the H1 title inside content).
- Weave high-intent technical search keywords naturally into the title, headings, excerpt, and first paragraph (no keyword stuffing).
- Make "slug" short, semantic, lowercase kebab-case containing the primary keyword.
- Make "seoTitle" 50-60 characters with the primary keyword near the front, and "seoDescription" 140-155 characters with an actionable hook.
- Make "tags" 4-6 high-intent searchable technical keywords.
- Include concrete QA/testing checklists, scenarios, or code examples where relevant, and end with a practical takeaway.`;

    case "outline":
      return `Create a tight 5-section blog outline for this topic (Tone: ${tone}).
Topic: ${context?.topic || input}

Return a numbered Markdown list with each section title and 1 brief bullet of what to cover. Keep it concise (under 150 words).`;

    case "rewrite":
      return `Rewrite the following text to improve clarity, precision, and technical punch while preserving its exact meaning and Markdown formatting.
Tone: ${tone}

Text to rewrite:
${input}

Return ONLY the rewritten text (no preamble or commentary).`;

    case "grammar":
      return `Fix grammar, spelling, and punctuation errors in the following text while preserving its original voice, structure, and Markdown formatting. Do not rephrase sentences that are already correct.

Text:
${input}

Return ONLY the corrected text.`;

    case "excerpt":
      return `Write a single compelling excerpt (140-160 characters, active voice, complete sentence, no trailing "...") summarizing this article:

${input.slice(0, 6000)}

Return ONLY the excerpt text.`;

    case "seo":
      return `Generate search-optimized SEO metadata as JSON for this technical blog post:
- "seoTitle": 50-60 characters, front-load the primary technical keyword cleanly for Google SERP click-through.
- "seoDescription": 140-155 characters, active voice, includes primary & secondary keywords naturally.
- "excerpt": complete 140-160 character summary without trailing ellipsis.
- "tags": 4-6 high-intent, searchable technical topic keywords (e.g., "Software Quality Assurance", "Playwright", "API Testing", etc.).

Title: ${context?.topic || "Untitled"}
Content:
${input.slice(0, 8000)}`;
  }
}

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const session = await getSessionFromCookie(request);
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!getGeminiApiKey()) {
    return Response.json(
      { error: "GEMINI_API_KEY is not configured on the server." },
      { status: 503 }
    );
  }

  try {
    const parsed = aiRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message || "Invalid request payload" },
        { status: 400 }
      );
    }

    const { action: assistAction, input, context } = parsed.data;
    const draftModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const liteModel = process.env.GEMINI_LITE_MODEL?.trim() || "gemini-3.1-flash-lite";

    // Route heavy structured drafts to Gemini 3.5 Flash Lite and fast micro-edits to 3.1 Flash Lite
    const isStructuredDraft = assistAction === "draft";
    const isStructuredSeo = assistAction === "seo";
    const models = isStructuredDraft
      ? [draftModel, liteModel]
      : [liteModel, draftModel];

    const maxOutputTokens =
      assistAction === "draft"
        ? context?.length === "long"
          ? 4096
          : context?.length === "short"
          ? 1800
          : 2800
        : assistAction === "rewrite" || assistAction === "grammar"
        ? 2048
        : 512;

    const result = await generateWithGemini({
      systemInstruction: SYSTEM_PROMPT,
      prompt: buildPrompt(assistAction, input, context),
      models,
      maxOutputTokens,
      temperature: assistAction === "grammar" ? 0.2 : assistAction === "seo" || assistAction === "excerpt" ? 0.4 : 0.65,
      responseMimeType: isStructuredDraft || isStructuredSeo ? "application/json" : "text/plain",
      responseSchema: isStructuredDraft
        ? DRAFT_RESPONSE_SCHEMA
        : isStructuredSeo
        ? SEO_RESPONSE_SCHEMA
        : undefined,
    });

    let structured: AIAssistStructuredDraft | undefined;
    let output = result.text;

    if (isStructuredDraft || isStructuredSeo) {
      try {
        const json = JSON.parse(result.text) as AIAssistStructuredDraft;
        structured = {
          title: json.title?.trim(),
          slug: json.slug ? slugify(json.slug) : json.title ? slugify(json.title) : undefined,
          excerpt: json.excerpt?.trim(),
          tags: Array.isArray(json.tags)
            ? json.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
            : undefined,
          seoTitle: json.seoTitle?.trim().slice(0, 120),
          seoDescription: json.seoDescription?.trim().slice(0, 160),
          content: json.content?.trim(),
        };
        output = structured.content || structured.excerpt || result.text;
      } catch {
        // Fallback cleanly to raw output if JSON parsing fails unexpectedly
        output = result.text;
      }
    }

    const response: AIAssistResponse = {
      output,
      structured,
      model: result.model,
      durationMs: result.durationMs,
      usage: result.usage,
    };

    return Response.json(response);
  } catch (error) {
    console.error("AI assist error:", error);
    const message = error instanceof Error ? error.message : "AI generation failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
