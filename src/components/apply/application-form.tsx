'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Send, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { StepIndicator } from '@/components/apply/step-indicator';
import {
  APPLY_STEPS,
  FIELD_STEP,
  INITIAL_VALUES,
  STEP_FIELDS,
  type FieldConfig,
} from '@/components/apply/fields';
import { applicationStepSchemas, fieldErrors } from '@/lib/validation';
import { normalizeInstagramHandle } from '@/lib/sanitize';
import { communityRules } from '@/lib/site';
import { cn } from '@/lib/utils';

type Values = Record<string, string>;
type Errors = Record<string, string[]>;

const DRAFT_KEY = 'v1s.apply.draft';
const SUBMISSION_KEY = 'v1s.apply.submission';

/**
 * The four-step application.
 *
 * Validation runs twice by design: these same Zod schemas run here for instant
 * feedback and again on the server, where they are the only ones that count.
 * A person who disables JavaScript, edits the DOM or posts directly to the API
 * gets exactly the same rules applied.
 *
 * The in-progress answers are kept in sessionStorage so a phone switching apps
 * mid-application does not lose twenty minutes of writing. The draft is cleared
 * the moment the application is submitted.
 */
export function ApplicationForm({ rulesVersion }: { rulesVersion: number }) {
  const router = useRouter();

  const [step, setStep] = React.useState(0);
  const [furthest, setFurthest] = React.useState(0);
  const [values, setValues] = React.useState<Values>(INITIAL_VALUES);
  const [agreed, setAgreed] = React.useState(false);
  const [errors, setErrors] = React.useState<Errors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [website, setWebsite] = React.useState('');

  const startedAt = React.useRef<number>(0);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const hydrated = React.useRef(false);

  // ---- draft persistence -------------------------------------------------

  // Reading browser-only storage on mount is the one case this rule has no
  // alternative for: a lazy useState initialiser cannot be used because the
  // server render has no sessionStorage and the two would disagree, producing
  // a hydration mismatch. This runs exactly once, on mount, and never again.
  /* eslint-disable react-hooks/set-state-in-effect */
  React.useEffect(() => {
    startedAt.current = Date.now();

    try {
      const raw = window.sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;

      const draft = JSON.parse(raw) as {
        values?: Values;
        agreed?: boolean;
        step?: number;
        furthest?: number;
      };

      if (draft.values) {
        setValues({ ...INITIAL_VALUES, ...draft.values });
      }
      if (typeof draft.agreed === 'boolean') setAgreed(draft.agreed);
      if (typeof draft.furthest === 'number') {
        setFurthest(Math.min(Math.max(draft.furthest, 0), APPLY_STEPS.length - 1));
      }
      if (typeof draft.step === 'number') {
        setStep(Math.min(Math.max(draft.step, 0), APPLY_STEPS.length - 1));
      }
    } catch {
      /* corrupt or unavailable storage: start fresh */
    } finally {
      hydrated.current = true;
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  React.useEffect(() => {
    if (!hydrated.current) return;
    try {
      window.sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ values, agreed, step, furthest })
      );
    } catch {
      /* storage full or disabled: the form still works */
    }
  }, [values, agreed, step, furthest]);

  // ---- helpers -----------------------------------------------------------

  const setValue = React.useCallback((name: string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
    setFormError(null);
  }, []);

  const focusFirstError = React.useCallback((nextErrors: Errors) => {
    const firstField = Object.keys(nextErrors)[0];
    if (!firstField) return;

    window.requestAnimationFrame(() => {
      const element = document.getElementById(firstField);
      element?.focus({ preventScroll: false });
    });
  }, []);

  function validateStep(index: number): boolean {
    const schema = applicationStepSchemas[index];
    if (!schema) return true;

    const payload: Record<string, unknown> =
      index === 3
        ? { agreeToRules: agreed, rulesVersion }
        : Object.fromEntries(
            (STEP_FIELDS[index] ?? []).map((field) => [
              field.name,
              values[field.name] ?? '',
            ])
          );

    const result = schema.safeParse(payload);
    if (result.success) {
      setErrors({});
      return true;
    }

    const nextErrors = fieldErrors(result.error);
    setErrors(nextErrors);
    focusFirstError(nextErrors);
    return false;
  }

  /**
   * Moves to a step.
   *
   * `preserveErrors` matters: when we jump to a step *because* validation
   * failed there, clearing the errors on the way would wipe the very message
   * that explains why nothing happened.
   */
  function goTo(index: number, options?: { preserveErrors?: boolean }) {
    setStep(index);
    if (!options?.preserveErrors) {
      setErrors({});
      setFormError(null);
    }
    window.requestAnimationFrame(() => {
      headingRef.current?.focus();
      headingRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  }

  function handleNext() {
    if (!validateStep(step)) return;
    const next = Math.min(step + 1, APPLY_STEPS.length - 1);
    setFurthest((current) => Math.max(current, next));
    goTo(next);
  }

  function handleBack() {
    goTo(Math.max(step - 1, 0));
  }

  // ---- submission --------------------------------------------------------

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    // Re-validate every step, not just the visible one.
    for (let index = 0; index < APPLY_STEPS.length; index += 1) {
      if (!validateStep(index)) {
        setFurthest((current) => Math.max(current, index));
        goTo(index, { preserveErrors: true });
        return;
      }
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          agreeToRules: agreed,
          rulesVersion,
          website,
          startedAt: startedAt.current,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            ok: boolean;
            data?: { reference: string; status: string; submittedAt: string };
            error?: { message?: string; details?: Errors };
          }
        | null;

      if (!response.ok || !payload?.ok || !payload.data) {
        const details = payload?.error?.details;

        if (details && Object.keys(details).length > 0) {
          setErrors(details);
          const earliest = Math.min(
            ...Object.keys(details).map((key) => FIELD_STEP[key] ?? 0)
          );
          setFurthest((current) => Math.max(current, earliest));
          goTo(earliest, { preserveErrors: true });
          focusFirstError(details);
        }

        const message =
          payload?.error?.message ??
          'Something went wrong. Please try again in a moment.';

        setFormError(message);
        toast.error('Application not submitted', { description: message });
        return;
      }

      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
        window.sessionStorage.setItem(
          SUBMISSION_KEY,
          JSON.stringify(payload.data)
        );
      } catch {
        /* the confirmation page has a fallback for this */
      }

      router.push('/apply/submitted');
    } catch {
      const message =
        'We could not reach the server. Check your connection and try again.';
      setFormError(message);
      toast.error('Application not submitted', { description: message });
    } finally {
      setSubmitting(false);
    }
  }

  const activeStep = APPLY_STEPS[step];
  const isFinal = step === APPLY_STEPS.length - 1;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StepIndicator
        steps={APPLY_STEPS}
        current={step}
        furthest={furthest}
        onSelect={goTo}
      />

      <div className="mt-12 rounded-xs border border-ink-50/10 bg-ink-925 p-6 sm:p-9 lg:p-12">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-semibold tracking-tight text-bone focus:outline-none sm:text-2xl"
        >
          {activeStep?.label}
        </h2>
        <p className="mt-2 text-[0.9375rem] text-ink-400">
          {activeStep?.description}
        </p>

        <div className="mt-10">
          {isFinal ? (
            <FinalStep
              agreed={agreed}
              onAgreedChange={(next) => {
                setAgreed(next);
                setErrors((current) => {
                  if (!current.agreeToRules) return current;
                  const copy = { ...current };
                  delete copy.agreeToRules;
                  return copy;
                });
              }}
              error={errors.agreeToRules?.[0]}
            />
          ) : (
            <div className="grid gap-7 sm:grid-cols-2">
              {(STEP_FIELDS[step] ?? []).map((field) => (
                <ApplicationField
                  key={field.name}
                  field={field}
                  value={values[field.name] ?? ''}
                  error={errors[field.name]}
                  onChange={(value) => setValue(field.name, value)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Honeypot. Off-screen rather than display:none, which naive bots
            treat as "not a real field" and skip. Never announced, never
            focusable. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0"
          style={{ left: '-9999px', top: 0 }}
        >
          <label htmlFor="website">Website (leave this empty)</label>
          <input
            id="website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </div>

        {formError ? (
          <div
            role="alert"
            className="mt-8 flex items-start gap-3 rounded-xs border border-status-rejected/40 bg-status-rejected/[0.07] px-4 py-3.5"
          >
            <TriangleAlert
              className="mt-0.5 size-4 shrink-0 text-status-rejected"
              aria-hidden="true"
            />
            <p className="text-[0.875rem] leading-relaxed text-ink-150">
              {formError}
            </p>
          </div>
        ) : null}

        {/* Navigation --------------------------------------------------- */}
        <div className="mt-10 flex flex-col-reverse gap-3 border-t border-ink-50/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <Button
            variant="ghost"
            size="lg"
            onClick={handleBack}
            disabled={step === 0 || submitting}
            className={cn(step === 0 && 'invisible')}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back
          </Button>

          {isFinal ? (
            <Button
              type="submit"
              size="lg"
              loading={submitting}
              loadingText="Submitting…"
              className="sm:min-w-52"
            >
              <Send className="size-4" aria-hidden="true" />
              Submit Application
            </Button>
          ) : (
            <Button
              size="lg"
              onClick={handleNext}
              disabled={submitting}
              className="sm:min-w-40"
            >
              Continue
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      <p className="mt-6 text-center text-[0.8125rem] text-ink-500">
        Already applied?{' '}
        <Link
          href="/application-status"
          className="rounded-xs text-ink-200 underline decoration-ink-50/30 underline-offset-4 transition-colors hover:text-bone hover:decoration-bone"
        >
          Check your application status
        </Link>
        .
      </p>
    </form>
  );
}

/* -------------------------------------------------------------------------- */

function ApplicationField({
  field,
  value,
  error,
  onChange,
}: {
  field: FieldConfig;
  value: string;
  error?: string[];
  onChange: (value: string) => void;
}) {
  const counter =
    field.counter && field.minChars
      ? value.length < field.minChars
        ? `${value.length} / ${field.minChars} min`
        : `${value.length} / ${field.maxLength}`
      : undefined;

  return (
    <Field
      id={field.name}
      label={field.label}
      hint={field.hint}
      error={error}
      required
      adornment={counter}
      className={cn(field.wide && 'sm:col-span-2')}
    >
      {(aria) =>
        field.kind === 'textarea' ? (
          <Textarea
            {...aria}
            name={field.name}
            value={value}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            invalid={Boolean(error)}
            rows={6}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : field.kind === 'select' ? (
          <Select
            {...aria}
            name={field.name}
            value={value}
            invalid={Boolean(error)}
            onChange={(event) => onChange(event.target.value)}
          >
            <option value="" disabled>
              Select an option
            </option>
            {field.options?.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        ) : (
          <Input
            {...aria}
            name={field.name}
            type={field.kind === 'email' ? 'email' : 'text'}
            value={value}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            autoComplete={field.autoComplete}
            inputMode={field.inputMode}
            invalid={Boolean(error)}
            onChange={(event) => onChange(event.target.value)}
            // Paste a profile URL and see it become the bare handle, so what
            // is displayed is what actually gets submitted.
            onBlur={
              field.name === 'instagramUsername'
                ? (event) => {
                    const normalised = normalizeInstagramHandle(
                      event.target.value
                    );
                    if (normalised !== event.target.value) onChange(normalised);
                  }
                : undefined
            }
          />
        )
      }
    </Field>
  );
}

/* -------------------------------------------------------------------------- */

function FinalStep({
  agreed,
  onAgreedChange,
  error,
}: {
  agreed: boolean;
  onAgreedChange: (value: boolean) => void;
  error?: string;
}) {
  return (
    <div>
      <p className="eyebrow text-ink-500">Community rules</p>

      <ol className="mt-6 divide-y divide-ink-50/10 border-y border-ink-50/10">
        {communityRules.map((rule, index) => (
          <li key={rule.title} className="flex gap-4 py-5 sm:gap-6">
            <span className="mt-0.5 font-mono text-[0.6875rem] tracking-[0.18em] text-ink-500 tabular-nums">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div>
              <h3 className="text-[0.9375rem] font-semibold tracking-tight text-bone">
                {rule.title}
              </h3>
              <p className="mt-1.5 text-[0.875rem] leading-relaxed text-ink-400">
                {rule.body}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <div
        className={cn(
          'mt-8 rounded-xs border p-5 transition-colors duration-200',
          error
            ? 'border-status-rejected/50 bg-status-rejected/[0.06]'
            : agreed
              ? 'border-ink-50/30 bg-ink-900'
              : 'border-ink-50/12 bg-ink-900/60'
        )}
      >
        <div className="flex items-start gap-4">
          <Checkbox
            id="agreeToRules"
            checked={agreed}
            onCheckedChange={(checked) => onAgreedChange(checked === true)}
            aria-describedby={error ? 'agreeToRules-error' : undefined}
            aria-invalid={error ? true : undefined}
            className="mt-0.5"
          />
          <label
            htmlFor="agreeToRules"
            className="cursor-pointer text-[0.9375rem] leading-relaxed text-ink-150 select-none"
          >
            I have read and agree to the V1 Spotting community rules, and I
            confirm that everything I have written in this application is
            true.
          </label>
        </div>

        {error ? (
          <p
            id="agreeToRules-error"
            role="alert"
            className="mt-3 pl-9 text-[0.8125rem] text-status-rejected"
          >
            {error}
          </p>
        ) : null}
      </div>

      <p className="mt-5 text-[0.8125rem] leading-relaxed text-ink-500">
        Your application is read by a person, not scored by a machine. You will
        get a reference number immediately so you can check where it stands at
        any time.
      </p>
    </div>
  );
}
