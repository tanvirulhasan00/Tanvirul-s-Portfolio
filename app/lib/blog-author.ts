import type { BlogPost, Profile, Social } from "~/types";

export interface ResolvedBlogAuthor {
  isCustom: boolean;
  name: string;
  title?: string;
  summary?: string;
  avatarUrl?: string;
  location?: string;
  availability?: "available" | "busy";
  resumeUrl?: string;
  socials: Social[];
}

/**
 * Uses manual author fields on the blog post when `authorName` is provided;
 * otherwise automatically falls back to the portfolio owner's Profile & Socials.
 */
export function resolvePostAuthor(
  post: Pick<BlogPost, "authorName" | "authorTitle" | "authorBio" | "authorAvatarUrl">,
  profile: Profile,
  socials: Social[]
): ResolvedBlogAuthor {
  const manualName = post.authorName?.trim();
  if (manualName) {
    return {
      isCustom: true,
      name: manualName,
      title: post.authorTitle?.trim() || undefined,
      summary: post.authorBio?.trim() || undefined,
      avatarUrl: post.authorAvatarUrl?.trim() || undefined,
      socials: [],
    };
  }

  return {
    isCustom: false,
    name: profile.name,
    title: profile.title,
    summary: profile.summary,
    avatarUrl: profile.avatarUrl,
    location: profile.location,
    availability: profile.availability ?? "available",
    resumeUrl: profile.resumeUrl,
    socials,
  };
}
