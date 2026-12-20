import { z } from "zod";

export const profileSchema = z.object({
  name: z.string().min(2).max(80),
  title: z.string().min(2).max(120),
  location: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().optional().or(z.literal("")),
  showPhone: z.boolean().optional(),
  availability: z.enum(["available", "busy"]).optional(),
  website: z.string().url().optional().or(z.literal("")),
  summary: z.string().min(20).max(2000),
  avatarUrl: z.string().url().optional().or(z.literal("")),
  resumeUrl: z.string().url().optional().or(z.literal("")),
});

export const siteSettingsSchema = z.object({
  siteName: z.string().min(2).max(80),
  siteDescription: z.string().min(10).max(300),
  metaTitle: z.string().min(5).max(80),
  metaDescription: z.string().min(20).max(160),
  ogImageUrl: z.string().url().optional().or(z.literal("")),
  googleAnalyticsId: z.string().optional().or(z.literal("")),
  maintenanceMode: z.boolean().optional(),
});

export const socialSchema = z.object({
  platform: z.string().min(2).max(30),
  label: z.string().min(2).max(40),
  url: z.string().url(),
  icon: z.string().min(1).max(30),
});

export const skillGroupSchema = z.object({
  name: z.string().min(2).max(60),
  description: z.string().max(300).optional().or(z.literal("")),
});

export const skillSchema = z.object({
  groupId: z.string().min(1),
  name: z.string().min(1).max(60),
  level: z.enum(["beginner", "intermediate", "advanced", "expert"]),
});

export const experienceSchema = z.object({
  company: z.string().min(2).max(100),
  role: z.string().min(2).max(100),
  location: z.string().min(2).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}$/).optional().or(z.literal("")),
  current: z.boolean(),
  description: z.string().min(20).max(3000),
  highlights: z.array(z.string().min(5).max(200)).min(1),
  technologies: z.array(z.string().min(1).max(40)),
});

export const educationSchema = z.object({
  institution: z.string().min(2).max(120),
  degree: z.string().min(2).max(120),
  field: z.string().min(2).max(120),
  location: z.string().min(2).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}$/).optional().or(z.literal("")),
  current: z.boolean(),
  description: z.string().max(1000).optional().or(z.literal("")),
});

export const projectSchema = z.object({
  title: z.string().min(2).max(120),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  shortDescription: z.string().min(20).max(300),
  description: z.string().min(50).max(5000),
  coverImageUrl: z.string().url().optional().or(z.literal("")),
  images: z.array(z.string().url()),
  technologies: z.array(z.string().min(1).max(40)),
  liveUrl: z.string().url().optional().or(z.literal("")),
  repoUrl: z.string().url().optional().or(z.literal("")),
  featured: z.boolean(),
});

export const testimonialSchema = z.object({
  name: z.string().min(2).max(80),
  role: z.string().min(2).max(100),
  company: z.string().min(2).max(100),
  avatarUrl: z.string().url().optional().or(z.literal("")),
  content: z.string().min(20).max(2000),
  rating: z.number().int().min(1).max(5),
});

export const blogPostSchema = z.object({
  slug: z.string().min(2).max(100).regex(/^[a-z0-9-]+$/),
  title: z.string().min(5).max(160),
  excerpt: z.string().min(20).max(400),
  content: z.string().min(100),
  coverImageUrl: z.string().url().optional().or(z.literal("")),
  tags: z.array(z.string().min(1).max(30)).max(10),
  readTime: z.number().int().min(1),
  publishedAt: z.number().int().positive(),
  authorId: z.string().min(1),
  authorName: z.string().max(120).optional().or(z.literal("")),
  authorTitle: z.string().max(160).optional().or(z.literal("")),
  authorBio: z.string().max(1000).optional().or(z.literal("")),
  authorAvatarUrl: z.string().url().optional().or(z.literal("")),
  seoTitle: z.string().max(120).optional().or(z.literal("")),
  seoDescription: z.string().max(160).optional().or(z.literal("")),
});

export const messageSchema = z.object({
  name: z.string().trim().min(2, "Enter your name (at least 2 characters).").max(100, "Name must be 100 characters or fewer."),
  email: z.string().trim().email("Enter a valid email address in the format you@example.com.").max(200),
  subject: z.string().trim().min(2, "Enter a short subject line.").max(200, "Subject must be 200 characters or fewer."),
  body: z.string().trim().min(10, "Write at least 10 characters so I know how to help.").max(5000, "Message must be 5,000 characters or fewer."),
});

export const adminUserSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "editor"]),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type SiteSettingsInput = z.infer<typeof siteSettingsSchema>;
export type SocialInput = z.infer<typeof socialSchema>;
export type SkillGroupInput = z.infer<typeof skillGroupSchema>;
export type SkillInput = z.infer<typeof skillSchema>;
export type ExperienceInput = z.infer<typeof experienceSchema>;
export type EducationInput = z.infer<typeof educationSchema>;
export type ProjectInput = z.infer<typeof projectSchema>;
export type TestimonialInput = z.infer<typeof testimonialSchema>;
export type BlogPostInput = z.infer<typeof blogPostSchema>;
export type MessageInput = z.infer<typeof messageSchema>;
export type AdminUserInput = z.infer<typeof adminUserSchema>;