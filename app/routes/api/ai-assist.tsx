import { type ActionFunctionArgs } from "react-router";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { getSessionFromCookie } from "~/lib/server/auth";
import type { AIAssistRequest, AIAssistResponse } from "~/types";

const aiRequestSchema = z.object({
  action: z.enum(["draft", "rewrite", "grammar", "excerpt"]),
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

const SYSTEM_PROMPT = `You are an expert technical writer assisting a Software Quality Assurance Engineer in crafting blog posts. Your writing should be:
- Clear, precise, and technically accurate
- Professional yet accessible
- Well-structured with logical flow
- Action-oriented with concrete examples
- Free of fluff and marketing speak

Follow the user's requested tone, length, and formatting instructions exactly.`;

const PROMPTS = {
  draft: (input: string, context?: AIAssistRequest["context"]) => `
Write a complete blog post draft based on the following:

Topic: ${context?.topic || "Not specified"}
Outline: ${context?.outline || "Not provided - create a logical structure"}
Tone: ${context?.tone || "professional"}
Target Length: ${context?.length || "medium"}

Requirements:
- Include a compelling title on the first line (Markdown # heading)
- Write an engaging introduction that hooks the reader
- Structure with clear headings (##)
- Include code examples or technical details where relevant
- End with a strong conclusion and practical takeaway
- Target approximately ${context?.length === "short" ? "800-1200" : context?.length === "long" ? "2000-3000" : "1500-2000"} words

Content/notes from user:
${input}
`,

  rewrite: (input: string, context?: AIAssistRequest["context"]) => `
Rewrite the following content to improve clarity, flow, and impact while maintaining the original meaning:

Tone: ${context?.tone || "professional"}
Target Length: ${context?.length || "medium"}

Original content:
${input}

${context?.existingContent ? `Additional context (surrounding content):\n${context.existingContent}` : ""}

Return only the rewritten version.
`,

  grammar: (input: string) => `
Fix grammar, spelling, punctuation, and syntax errors in the following text. Preserve the original tone, style, and meaning exactly. Only correct errors — do not rewrite or rephrase unless something is grammatically incorrect.

Text to fix:
${input}

Return only the corrected version.
`,

  excerpt: (input: string) => `
Generate a compelling blog post excerpt (meta description) from the following content. The excerpt should:
- Be 145-160 characters max (for SEO)
- Capture the main value proposition
- Be written in active voice
- End as a complete thought without trailing ellipsis

Content:
${input}

Return only the excerpt text.
`,
};

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const session = await getSessionFromCookie(request);
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey.includes("dummykey")) {
    return Response.json(
      { error: "ANTHROPIC_API_KEY is not configured on the server." },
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
    const prompt = PROMPTS[assistAction];
    const anthropic = new Anthropic({ apiKey });
    const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5-20250929";

    const message = await anthropic.messages.create({
      model,
      max_tokens: assistAction === "draft" ? 4096 : 2048,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: prompt(input, context),
        },
      ],
    });

    const output = message.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n");

    const response: AIAssistResponse = {
      output: output.trim(),
      usage: message.usage
        ? {
            inputTokens: message.usage.input_tokens,
            outputTokens: message.usage.output_tokens,
          }
        : undefined,
    };

    return Response.json(response);
  } catch (error) {
    console.error("AI assist error:", error);
    const message = error instanceof Error ? error.message : "AI generation failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
