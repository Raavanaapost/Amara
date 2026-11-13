import { z } from 'zod';
import { clockTime, partialDate, uuid } from '../common/schemas.js';

export const CAUSE_CATEGORIES = [
  'natural_old_age',
  'heart_disease',
  'stroke',
  'cancer',
  'infection',
  'respiratory',
  'kidney_liver',
  'diabetes',
  'road_accident',
  'other_accident',
  'conflict',
  'other',
  'prefer_not_to_say',
] as const;

export const CAUSE_LABELS: Record<(typeof CAUSE_CATEGORIES)[number], string> = {
  natural_old_age: 'Natural causes in old age',
  heart_disease: 'Heart disease',
  stroke: 'Stroke',
  cancer: 'Cancer',
  infection: 'Infection or illness',
  respiratory: 'Lung or breathing illness',
  kidney_liver: 'Kidney or liver illness',
  diabetes: 'Diabetes',
  road_accident: 'Road accident',
  other_accident: 'Other accident',
  conflict: 'War or conflict',
  other: 'Other',
  prefer_not_to_say: 'Prefer not to say',
};

const text = (max: number) => z.string().trim().max(max);
/** Optional on create; on update, null clears the field. */
const clearable = <T extends z.ZodType>(schema: T) => schema.nullable().optional();

export const causeOfDeathSchema = z.object({
  category: z.enum(CAUSE_CATEGORIES),
  detail: text(2000).optional(),
  visibility: z.enum(['private', 'family', 'public']).default('private'),
  consent: z.literal(true, { error: 'Please confirm you have the family’s consent' }),
});

const memorialFields = {
  fullName: z.string().trim().min(2, 'Please enter their name').max(160),
  nameTamil: clearable(text(160)),
  nickname: clearable(text(80)),
  maidenName: clearable(text(120)),
  gender: z.enum(['female', 'male', 'other', 'unspecified']),
  birthDate: clearable(partialDate),
  deathDate: partialDate,
  deathTime: clearable(clockTime),
  birthPlaceId: clearable(uuid),
  deathPlaceId: clearable(uuid),
  restingPlaceId: clearable(uuid),
  restingPlaceNote: clearable(text(300)),
  nativePlaceId: clearable(uuid),
  kulaDeivam: clearable(text(120)),
  gothram: clearable(text(80)),
  nakshatram: clearable(z.number().int().min(1).max(27)),
  bio: clearable(text(20000)),
  visibility: z.enum(['public', 'unlisted']),
};

function datesInOrder(m: { birthDate?: string | null; deathDate?: string }, ctx: z.RefinementCtx): void {
  const today = new Date().toISOString().slice(0, 10);
  if (m.deathDate && m.deathDate.localeCompare(today) > 0 && m.deathDate.length === 10) {
    ctx.addIssue({ code: 'custom', message: 'The date of death is in the future', path: ['deathDate'] });
  }
  if (m.birthDate && m.deathDate && m.birthDate.slice(0, 4) > m.deathDate.slice(0, 4)) {
    ctx.addIssue({ code: 'custom', message: 'The date of birth is after the date of death', path: ['birthDate'] });
  }
}

export const createMemorialSchema = z
  .object({
    ...memorialFields,
    gender: memorialFields.gender.default('unspecified'),
    visibility: memorialFields.visibility.default('public'),
    obituary: text(20000).optional(),
    ritesPlaceId: uuid.optional(),
    causeOfDeath: causeOfDeathSchema.optional(),
  })
  .superRefine(datesInOrder);

export const updateMemorialSchema = z
  .object({
    ...memorialFields,
    fullName: memorialFields.fullName.optional(),
    gender: memorialFields.gender.optional(),
    deathDate: memorialFields.deathDate.optional(),
    visibility: memorialFields.visibility.optional(),
  })
  .superRefine(datesInOrder);

export const lifeEventSchema = z.object({
  kind: z.enum(['born', 'lived', 'studied', 'worked', 'married', 'migrated', 'died', 'rested', 'other']),
  title: z.string().trim().min(2).max(160),
  placeId: uuid.nullable().optional(),
  year: z.number().int().min(1800).max(2100).nullable().optional(),
  story: text(5000).nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
});

export const noticeSchema = z.object({
  kind: z.enum(['obituary', 'remembrance', 'thank_you', 'funeral']),
  title: z.string().trim().min(2).max(200),
  body: z.string().trim().min(2).max(20000),
  eventAt: z.iso.datetime({ offset: true }).nullable().optional(),
  venue: text(200).nullable().optional(),
  address: text(400).nullable().optional(),
  livestreamUrl: z.url().max(500).nullable().optional(),
});

export const ruleSchema = z.object({
  calendar: z.enum(['tamil_solar', 'gregorian']),
  thithiAt: z.enum(['aparahna', 'sunrise']),
  whenTwice: z.enum(['second', 'first']),
  ritesPlaceId: uuid.nullable(),
});

export type CreateMemorialInput = z.infer<typeof createMemorialSchema>;
export type UpdateMemorialInput = z.infer<typeof updateMemorialSchema>;
export type LifeEventInput = z.infer<typeof lifeEventSchema>;
export type NoticeInput = z.infer<typeof noticeSchema>;
export type CauseOfDeathInput = z.infer<typeof causeOfDeathSchema>;
