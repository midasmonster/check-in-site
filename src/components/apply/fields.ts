import {
  PHOTOGRAPHY_EXPERIENCE_OPTIONS,
  SPOTTING_EXPERIENCE_OPTIONS,
} from '@/lib/validation';
import type { StepMeta } from '@/components/apply/step-indicator';

/**
 * Declarative description of the application form.
 *
 * Field names match the Zod schema in `src/lib/validation.ts` exactly, so a
 * server-side field error maps straight onto the input that produced it.
 */

export type FieldConfig = {
  name: string;
  label: string;
  kind: 'text' | 'email' | 'select' | 'textarea';
  hint?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'email' | 'url';
  options?: readonly string[];
  maxLength: number;
  /** Shows a live character counter. Used on the long-form answers. */
  counter?: boolean;
  minChars?: number;
  /** Full width in the two-column grid. */
  wide?: boolean;
};

export const APPLY_STEPS: StepMeta[] = [
  {
    id: 'personal',
    label: 'Personal',
    description: 'Who you are and where we can reach you.',
  },
  {
    id: 'aviation',
    label: 'Aviation',
    description: 'Your spotting and photography background.',
  },
  {
    id: 'about',
    label: 'About you',
    description: 'The part a person actually reads.',
  },
  {
    id: 'final',
    label: 'Final',
    description: 'The community rules, and submit.',
  },
];

export const STEP_FIELDS: FieldConfig[][] = [
  [
    {
      name: 'fullName',
      label: 'Full name',
      kind: 'text',
      placeholder: 'Alex Mokoena',
      autoComplete: 'name',
      maxLength: 120,
    },
    {
      name: 'email',
      label: 'Email address',
      kind: 'email',
      hint: 'Used to confirm your application and to check its status later. Nothing else.',
      placeholder: 'you@example.com',
      autoComplete: 'email',
      inputMode: 'email',
      maxLength: 254,
    },
    {
      name: 'instagramUsername',
      label: 'Instagram username',
      kind: 'text',
      hint: 'Paste your handle or your profile link — either works.',
      placeholder: '@yourhandle',
      autoComplete: 'username',
      maxLength: 200,
    },
    {
      name: 'location',
      label: 'Location',
      kind: 'text',
      hint: 'City or region is plenty. We never ask for an address.',
      placeholder: 'Johannesburg, South Africa',
      autoComplete: 'address-level2',
      maxLength: 120,
    },
  ],
  [
    {
      name: 'spottingExperience',
      label: 'How long have you been spotting?',
      kind: 'select',
      options: SPOTTING_EXPERIENCE_OPTIONS,
      maxLength: 120,
    },
    {
      name: 'photographyExperience',
      label: 'Photography experience',
      kind: 'select',
      options: PHOTOGRAPHY_EXPERIENCE_OPTIONS,
      maxLength: 120,
    },
    {
      name: 'favouriteAirport',
      label: 'Favourite airport',
      kind: 'text',
      hint: 'Name or ICAO/IATA code — FAOR, JNB, Heathrow, all fine.',
      placeholder: 'FAOR / OR Tambo',
      maxLength: 120,
    },
    {
      name: 'favouriteAircraft',
      label: 'Favourite aircraft',
      kind: 'text',
      placeholder: 'Boeing 747-400',
      maxLength: 120,
    },
    {
      name: 'equipment',
      label: 'Camera or phone equipment',
      kind: 'text',
      hint: 'A phone is a perfectly good answer. We care about the eye, not the badge.',
      placeholder: 'Canon R6 II + RF 100-500mm',
      maxLength: 200,
      wide: true,
    },
  ],
  [
    {
      name: 'aboutYou',
      label: 'Tell us about yourself',
      kind: 'textarea',
      hint: 'How you got into aviation, what you shoot, where you spot.',
      placeholder:
        'I have been spotting at OR Tambo since 2019, mostly early mornings on the eastern side...',
      maxLength: 2000,
      minChars: 40,
      counter: true,
      wide: true,
    },
    {
      name: 'whyJoin',
      label: 'Why do you want to join V1 Spotting?',
      kind: 'textarea',
      placeholder: 'What you are hoping to get out of the community...',
      maxLength: 2000,
      minChars: 40,
      counter: true,
      wide: true,
    },
    {
      name: 'contribution',
      label: 'What can you bring to the community?',
      kind: 'textarea',
      hint: 'Photographs, movement information, local knowledge, help for newer spotters — anything genuine.',
      placeholder: 'I am at the airport most weekends and happy to share movements...',
      maxLength: 2000,
      minChars: 20,
      counter: true,
      wide: true,
    },
  ],
  [],
];

export const INITIAL_VALUES: Record<string, string> = {
  fullName: '',
  email: '',
  instagramUsername: '',
  location: '',
  spottingExperience: '',
  photographyExperience: '',
  favouriteAirport: '',
  favouriteAircraft: '',
  equipment: '',
  aboutYou: '',
  whyJoin: '',
  contribution: '',
};

/** Which step a given field belongs to, for routing server-side errors. */
export const FIELD_STEP: Record<string, number> = Object.fromEntries(
  STEP_FIELDS.flatMap((fields, stepIndex) =>
    fields.map((field) => [field.name, stepIndex])
  )
);
FIELD_STEP.agreeToRules = 3;
