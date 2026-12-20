export type BaseDoc = {
  id: string;
  createdAt: number;
  updatedAt: number;
};

export type PublishedDoc = BaseDoc & {
  isPublished: boolean;
  order: number;
};

export type Profile = PublishedDoc & {
  name: string;
  title: string;
  location: string;
  email: string;
  phone?: string;
  showPhone?: boolean;
  availability?: "available" | "busy";
  website: string;
  summary: string;
  avatarUrl?: string;
  resumeUrl?: string;
};

export type SiteSettings = PublishedDoc & {
  siteName: string;
  siteDescription: string;
  metaTitle: string;
  metaDescription: string;
  ogImageUrl?: string;
  googleAnalyticsId?: string;
  maintenanceMode?: boolean;
};

export type Social = PublishedDoc & {
  platform: string;
  label: string;
  url: string;
  icon: string;
};

export type SkillGroup = PublishedDoc & {
  name: string;
  description?: string;
};

export type Skill = PublishedDoc & {
  groupId: string;
  name: string;
  level: "beginner" | "intermediate" | "advanced" | "expert";
};

export type Experience = PublishedDoc & {
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate?: string;
  current: boolean;
  description: string;
  highlights: string[];
  technologies: string[];
};

export type Education = PublishedDoc & {
  institution: string;
  degree: string;
  field: string;
  location: string;
  startDate: string;
  endDate?: string;
  current: boolean;
  description?: string;
};

export type Project = PublishedDoc & {
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  coverImageUrl?: string;
  images: string[];
  technologies: string[];
  liveUrl?: string;
  repoUrl?: string;
  featured: boolean;
};

export type Testimonial = PublishedDoc & {
  name: string;
  role: string;
  company: string;
  avatarUrl?: string;
  content: string;
  rating: 1 | 2 | 3 | 4 | 5;
};

export type BlogPost = PublishedDoc & {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImageUrl?: string;
  tags: string[];
  readTime: number;
  publishedAt: number;
  authorId: string;
  authorName?: string;
  authorTitle?: string;
  authorBio?: string;
  authorAvatarUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
};

export type Message = BaseDoc & {
  name: string;
  email: string;
  subject: string;
  body: string;
  read: boolean;
  archived?: boolean;
};

export type AdminUser = {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: "admin" | "editor";
  createdAt: number;
};

export type PublicQueryFilters = {
  limit?: number;
  cursor?: string;
  tag?: string;
};

export type AdminDraftState<T> = {
  data: Partial<T> | null;
  original: T | null;
  dirty: boolean;
  saving: boolean;
  lastSaved?: number;
};

export type AIAssistRequest = {
  action: "draft" | "outline" | "rewrite" | "grammar" | "excerpt" | "seo";
  input: string;
  context?: {
    topic?: string;
    outline?: string;
    tone?: "professional" | "technical" | "conversational";
    length?: "short" | "medium" | "long";
    existingContent?: string;
  };
};

export type AIAssistStructuredDraft = {
  title?: string;
  slug?: string;
  excerpt?: string;
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
  content?: string;
};

export type AIAssistResponse = {
  output: string;
  structured?: AIAssistStructuredDraft;
  model?: string;
  durationMs?: number;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
};