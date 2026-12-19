import { useEffect, useId, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

export interface ContactActionResult {
  ok: boolean;
  message?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "subject" | "body", string>>;
}

export function ContactForm() {
  const fetcher = useFetcher<ContactActionResult>();
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const idPrefix = useId();

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [clientErrors, setClientErrors] = useState<
    Partial<Record<"name" | "email" | "subject" | "body", string>>
  >({});

  const isSubmitting = fetcher.state !== "idle";
  const result = fetcher.data;
  const serverErrors = result && !result.ok ? result.fieldErrors || {} : {};

  useEffect(() => {
    if (result?.ok) {
      formRef.current?.reset();
      setTouched({});
      setClientErrors({});
      statusRef.current?.focus();
    } else if (result && !result.ok && result.fieldErrors) {
      const firstKey = (["name", "email", "subject", "body"] as const).find(
        (key) => result.fieldErrors?.[key]
      );
      if (firstKey) {
        const el = formRef.current?.elements.namedItem(firstKey) as HTMLElement | null;
        el?.focus();
      }
    }
  }, [result]);

  const validateField = (name: "name" | "email" | "subject" | "body", value: string): string | undefined => {
    const trimmed = value.trim();
    if (name === "name") {
      if (trimmed.length < 2) return "Enter your name (at least 2 characters).";
      if (trimmed.length > 100) return "Name must be 100 characters or fewer.";
    }
    if (name === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return "Enter an email address in the format you@example.com.";
      }
    }
    if (name === "subject") {
      if (trimmed.length < 2) return "Enter a brief subject line.";
      if (trimmed.length > 200) return "Subject must be 200 characters or fewer.";
    }
    if (name === "body") {
      if (trimmed.length < 10) return "Write at least 10 characters so I know how to help.";
      if (trimmed.length > 5000) return "Message must be 5,000 characters or fewer.";
    }
    return undefined;
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const fieldName = e.target.name as "name" | "email" | "subject" | "body";
    setTouched((prev) => ({ ...prev, [fieldName]: true }));
    const err = validateField(fieldName, e.target.value);
    setClientErrors((prev) => ({ ...prev, [fieldName]: err }));
  };

  const handleInput = (e: React.FormEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    const fieldName = target.name as "name" | "email" | "subject" | "body";
    if (clientErrors[fieldName] || serverErrors[fieldName]) {
      const err = validateField(fieldName, target.value);
      if (!err) {
        setClientErrors((prev) => ({ ...prev, [fieldName]: undefined }));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    const data = new FormData(form);
    const nextErrors: Partial<Record<"name" | "email" | "subject" | "body", string>> = {};
    const fields = ["name", "email", "subject", "body"] as const;

    for (const f of fields) {
      const err = validateField(f, String(data.get(f) || ""));
      if (err) nextErrors[f] = err;
    }

    if (Object.keys(nextErrors).length > 0) {
      e.preventDefault();
      setTouched({ name: true, email: true, subject: true, body: true });
      setClientErrors(nextErrors);
      const firstInvalid = fields.find((f) => nextErrors[f]);
      if (firstInvalid) {
        const el = form.elements.namedItem(firstInvalid) as HTMLElement | null;
        el?.focus();
      }
    }
  };

  const getError = (field: "name" | "email" | "subject" | "body") =>
    (touched[field] ? clientErrors[field] : undefined) || serverErrors[field];

  const nameError = getError("name");
  const emailError = getError("email");
  const subjectError = getError("subject");
  const bodyError = getError("body");

  return (
    <fetcher.Form
      ref={formRef}
      method="post"
      action="/?index"
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby={`${idPrefix}-heading`}
      className="rounded-lg border border-border bg-panel p-6 sm:p-8 space-y-5"
    >
      <div>
        <h3 id={`${idPrefix}-heading`} className="font-display text-lg font-semibold text-ink">
          Send a message
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Direct to my inbox — usually answered within one business day.
        </p>
      </div>

      {/* Live region for submission outcomes */}
      <div
        ref={statusRef}
        tabIndex={-1}
        aria-live="polite"
        className="outline-none"
      >
        {result?.ok && (
          <div className="flex items-start gap-2.5 rounded-md border border-pass/30 bg-pass/8 p-3.5 text-sm text-pass">
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">Message received</p>
              <p className="text-ink/80 mt-0.5">
                {result.message || "Thanks for reaching out. Your message has been logged."}
              </p>
            </div>
          </div>
        )}
        {result && !result.ok && result.message && !result.fieldErrors && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-signal/30 bg-signal/8 p-3.5 text-sm text-signal"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{result.message}</span>
          </div>
        )}
      </div>

      {/* Honeypot field — hidden from users and assistive technologies */}
      <div className="visually-hidden" aria-hidden="true">
        <label htmlFor={`${idPrefix}-company-website`}>Company website</label>
        <input
          id={`${idPrefix}-company-website`}
          name="companyWebsite"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-name`} className="block text-sm font-medium text-ink">
            Name <span className="text-signal" aria-hidden="true">*</span>
          </label>
          <input
            id={`${idPrefix}-name`}
            name="name"
            type="text"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            enterKeyHint="next"
            aria-invalid={nameError ? "true" : "false"}
            aria-describedby={nameError ? `${idPrefix}-name-err` : undefined}
            onBlur={handleBlur}
            onInput={handleInput}
            placeholder="Your full name"
            className="field-control w-full min-h-11 rounded-md border border-input bg-white px-3.5 py-2.5 text-ink placeholder:text-muted-foreground/70"
          />
          {nameError && (
            <p id={`${idPrefix}-name-err`} className="text-xs text-signal flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{nameError}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-email`} className="block text-sm font-medium text-ink">
            Email <span className="text-signal" aria-hidden="true">*</span>
          </label>
          <input
            id={`${idPrefix}-email`}
            name="email"
            type="email"
            required
            maxLength={200}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            aria-invalid={emailError ? "true" : "false"}
            aria-describedby={emailError ? `${idPrefix}-email-err` : undefined}
            onBlur={handleBlur}
            onInput={handleInput}
            placeholder="you@company.com"
            className="field-control w-full min-h-11 rounded-md border border-input bg-white px-3.5 py-2.5 text-ink placeholder:text-muted-foreground/70"
          />
          {emailError && (
            <p id={`${idPrefix}-email-err`} className="text-xs text-signal flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{emailError}</span>
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-subject`} className="block text-sm font-medium text-ink">
          Subject <span className="text-signal" aria-hidden="true">*</span>
        </label>
        <input
          id={`${idPrefix}-subject`}
          name="subject"
          type="text"
          required
          minLength={2}
          maxLength={200}
          enterKeyHint="next"
          aria-invalid={subjectError ? "true" : "false"}
          aria-describedby={subjectError ? `${idPrefix}-subject-err` : undefined}
          onBlur={handleBlur}
          onInput={handleInput}
          placeholder="QA role inquiry, contract, or collaboration"
          className="field-control w-full min-h-11 rounded-md border border-input bg-white px-3.5 py-2.5 text-ink placeholder:text-muted-foreground/70"
        />
        {subjectError && (
          <p id={`${idPrefix}-subject-err`} className="text-xs text-signal flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{subjectError}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-body`} className="block text-sm font-medium text-ink">
          Message <span className="text-signal" aria-hidden="true">*</span>
        </label>
        <p id={`${idPrefix}-body-hint`} className="text-xs text-muted-foreground">
          Include role details, project scope, or timeline. At least 10 characters.
        </p>
        <textarea
          id={`${idPrefix}-body`}
          name="body"
          rows={5}
          required
          minLength={10}
          maxLength={5000}
          aria-invalid={bodyError ? "true" : "false"}
          aria-describedby={
            bodyError ? `${idPrefix}-body-hint ${idPrefix}-body-err` : `${idPrefix}-body-hint`
          }
          onBlur={handleBlur}
          onInput={handleInput}
          placeholder="Tell me about the team, product, or quality problem you're solving..."
          className="field-control w-full rounded-md border border-input bg-white px-3.5 py-2.5 text-ink placeholder:text-muted-foreground/70 resize-y"
        />
        {bodyError && (
          <p id={`${idPrefix}-body-err`} className="text-xs text-signal flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{bodyError}</span>
          </p>
        )}
      </div>

      <div className="pt-1 flex items-center justify-between gap-4 flex-wrap">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 transition-colors disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isSubmitting ? "Sending message..." : "Send message"}
        </button>
        <span className="font-mono text-xs text-muted-foreground">
          Stored securely in Firestore
        </span>
      </div>
    </fetcher.Form>
  );
}
