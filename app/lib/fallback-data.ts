import type {
  Profile,
  SiteSettings,
  Social,
  SkillGroup,
  Skill,
  Experience,
  Education,
  Project,
  Testimonial,
  BlogPost,
} from "~/types";

const SEED_TS = Date.parse("2025-01-01T00:00:00.000Z");

export const FALLBACK_PROFILE: Profile = {
  id: "main",
  createdAt: SEED_TS,
  updatedAt: SEED_TS,
  isPublished: true,
  order: 0,
  name: "Tanvirul Hasan",
  title: "Software Quality Assurance Engineer",
  location: "Savar, Dhaka, Bangladesh",
  email: "tanvirhasan00@gmail.com",
  phone: "+8801970806028",
  showPhone: false,
  availability: "available",
  website: "https://tanvirul-s-portfolio-wkl2.vercel.app",
  summary:
    "Software Quality Assurance Engineer with a strong foundation in manual and automated testing, test case design, defect tracking, and full-stack web development. Focused on shipping reliable, user-friendly software through disciplined verification and agile collaboration.",
  avatarUrl: "",
  resumeUrl: "",
};

export const FALLBACK_SITE_SETTINGS: SiteSettings = {
  id: "main",
  createdAt: SEED_TS,
  updatedAt: SEED_TS,
  isPublished: true,
  order: 0,
  siteName: "Tanvirul Hasan",
  siteDescription:
    "Portfolio of Tanvirul Hasan, Software Quality Assurance (SQA) Engineer specializing in manual & automated testing, Selenium, Postman API verification, TestRail, and full-stack web engineering.",
  metaTitle: "Tanvirul Hasan — Software Quality Assurance (SQA) Engineer",
  metaDescription:
    "Tanvirul Hasan — Software Quality Assurance (SQA) Engineer. Manual & automated testing, Selenium, Postman API verification, Jira, TestRail, and web apps.",
  maintenanceMode: false,
};

export const FALLBACK_SOCIALS: Social[] = [
  {
    id: "linkedin",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 0,
    platform: "LinkedIn",
    label: "LinkedIn",
    url: "https://linkedin.com/in/tanvirul-hasan",
    icon: "linkedin",
  },
  {
    id: "github",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 1,
    platform: "GitHub",
    label: "GitHub",
    url: "https://github.com/tanvirul-hasan",
    icon: "github",
  },
];

export const FALLBACK_SKILLS_BY_GROUP: Array<SkillGroup & { skills: Skill[] }> = [
  {
    id: "software-quality-assurance",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 0,
    name: "Software Quality Assurance",
    description: "Verification strategy, test case design, and defect lifecycle",
    skills: [
      { id: "manual-testing", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 0, groupId: "software-quality-assurance", name: "Manual Testing", level: "expert" },
      { id: "regression-testing", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 1, groupId: "software-quality-assurance", name: "Regression Testing", level: "advanced" },
      { id: "bug-reporting-tracking", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 2, groupId: "software-quality-assurance", name: "Bug Reporting & Tracking", level: "expert" },
      { id: "test-case-writing", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 3, groupId: "software-quality-assurance", name: "Test Case Writing", level: "expert" },
    ],
  },
  {
    id: "tools",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 1,
    name: "QA & Engineering Tools",
    description: "Automation, API verification, and issue tracking",
    skills: [
      { id: "selenium", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 0, groupId: "tools", name: "Selenium", level: "advanced" },
      { id: "postman", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 1, groupId: "tools", name: "Postman", level: "advanced" },
      { id: "jira", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 2, groupId: "tools", name: "Jira", level: "advanced" },
      { id: "testrail", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 3, groupId: "tools", name: "TestRail", level: "advanced" },
      { id: "trello", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 4, groupId: "tools", name: "Trello", level: "intermediate" },
      { id: "git-github", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 5, groupId: "tools", name: "Git & GitHub", level: "advanced" },
    ],
  },
  {
    id: "programming-languages",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 2,
    name: "Languages & Frameworks",
    description: "Front-end and back-end engineering",
    skills: [
      { id: "csharp", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 0, groupId: "programming-languages", name: "C# / ASP.NET Core", level: "advanced" },
      { id: "javascript", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 1, groupId: "programming-languages", name: "JavaScript / TypeScript", level: "advanced" },
      { id: "python", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 2, groupId: "programming-languages", name: "Python", level: "intermediate" },
      { id: "react", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 3, groupId: "programming-languages", name: "React & React Router 7", level: "advanced" },
      { id: "tailwind", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 4, groupId: "programming-languages", name: "HTML5 / CSS / Tailwind", level: "advanced" },
    ],
  },
  {
    id: "databases",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 3,
    name: "Databases & Languages",
    description: "Data validation and communication",
    skills: [
      { id: "sql", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 0, groupId: "databases", name: "SQL", level: "advanced" },
      { id: "mysql", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 1, groupId: "databases", name: "MySQL", level: "intermediate" },
      { id: "postgresql", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 2, groupId: "databases", name: "PostgreSQL", level: "intermediate" },
      { id: "english-bangla", createdAt: SEED_TS, updatedAt: SEED_TS, isPublished: true, order: 3, groupId: "databases", name: "English & Bangla", level: "expert" },
    ],
  },
];

export const FALLBACK_EXPERIENCES: Experience[] = [
  {
    id: "unisoft",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 0,
    company: "Unisoft Business Solution",
    role: "Software Developer",
    location: "Uttara, Dhaka",
    startDate: "2024-06",
    current: true,
    description:
      "Building and verifying business web applications with an emphasis on release stability, defect prevention, and maintainable code.",
    highlights: [
      "Develop and maintain production software modules across front-end and back-end workflows",
      "Ensure release reliability through structured test case execution, regression checks, and peer reviews",
      "Collaborate with cross-functional teams in an agile delivery cadence to triage and resolve defects early",
    ],
    technologies: ["ASP.NET Core", "C#", "SQL Server", "JavaScript"],
  },
];

export const FALLBACK_EDUCATIONS: Education[] = [
  {
    id: "iub",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 0,
    institution: "Independent University, Bangladesh (IUB)",
    degree: "Bachelor of Science",
    field: "Computer Science",
    location: "Dhaka, Bangladesh",
    startDate: "2015",
    endDate: "2020",
    current: false,
    description: "Focused on software engineering fundamentals, data structures, databases, and system design.",
  },
];

export const FALLBACK_PROJECTS: Project[] = [
  {
    id: "portfolio-test",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 0,
    title: "Test Case Suite — Tanvirul's Portfolio",
    slug: "portfolio-test-case",
    shortDescription:
      "End-to-end manual test suite covering functional flows, responsive breakpoints, accessibility, and regression checks for this portfolio.",
    description: `## Overview

A structured verification suite authored to validate core user journeys, navigation integrity, responsive behavior, and form validation across desktop and mobile viewports.

## Test Approach

- **Functional coverage:** Verified route resolution, navigation states, external links, and content rendering across all sections.
- **Boundary & negative testing:** Exercised contact form validation, empty states, and invalid slug handling (404 boundaries).
- **Regression checklist:** Designed repeatable smoke and regression steps executed prior to every deployment.

## Outcome

Established a clear, traceable quality baseline with documented preconditions, expected vs. actual results, and reproducible defect logs.`,
    images: [],
    technologies: ["Manual Testing", "Test Case Design", "Excel", "Regression Testing"],
    liveUrl: "https://1drv.ms/x/c/3c5e94cce9853d51/IQCKId7RM77wSJDqt8wc6K2",
    featured: true,
  },
  {
    id: "ostad-test",
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    isPublished: true,
    order: 1,
    title: "Module Verification — Ostad App",
    slug: "ostad-app-test",
    shortDescription:
      "Functional test documentation, exploratory execution, and structured defect reports across key learner workflows in the Ostad application.",
    description: `## Overview

Comprehensive manual test documentation and execution pass for core learner-facing modules of the Ostad platform.

## Test Approach

- **Test case authoring:** Organized test scenarios by module with clear preconditions, step-by-step inputs, and acceptance criteria.
- **Exploratory defect hunting:** Identified usability friction, edge-case validation gaps, and UI state inconsistencies.
- **Defect reporting:** Logged reproducible steps, environment metadata, severity classifications, and evidence artifacts.

## Outcome

Delivered an actionable suite of test cases and defect documentation enabling faster triage and safer release sign-off.`,
    images: [],
    technologies: ["TestRail", "Manual Testing", "Bug Reporting", "Exploratory Testing"],
    liveUrl: "https://1drv.ms/x/c/3c5e94cce9853d51/IQDXAhNRa6Y2TrEKxYpt7Gk",
    featured: true,
  },
];

export const FALLBACK_TESTIMONIALS: Testimonial[] = [];

export const FALLBACK_BLOG_POSTS: BlogPost[] = [];
