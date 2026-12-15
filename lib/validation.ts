import { z } from "zod";

const uuid = z.uuid();
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");

const optionalUuid = z
  .union([uuid, z.literal(""), z.null(), z.undefined()])
  .transform((v) => (v ? v : null));

/** An HH or MM box: empty means 0. */
const timePart = (max: number, label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{0,3}$/, `${label}: numbers only`)
    .transform((v) => (v === "" ? 0 : Number(v)))
    .refine((n) => n <= max, `${label}: up to ${max}`);

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;

/** The Add / Edit task form. Shared by the client form and the Server Action. */
export const taskSchema = z
  .object({
    title: z.string().trim().min(1, "Give the task a title").max(120, "Up to 120 characters"),
    categoryId: uuid.or(z.literal("")).refine((v) => v !== "", "Pick a category"),
    subcategoryId: optionalUuid,
    description: z
      .string()
      .trim()
      .max(2000, "Up to 2000 characters")
      .optional()
      .transform((v) => (v ? v : null)),
    plannedDate: dateStr,
    status: z.enum(TASK_STATUSES),
    estimateHours: timePart(24, "Hours"),
    estimateMinutes: timePart(59, "Minutes"),
    /** Only on Add: time already spent. It becomes one manual session. */
    actualHours: timePart(24, "Hours").optional(),
    actualMinutes: timePart(59, "Minutes").optional(),
  })
  .superRefine((v, ctx) => {
    const estimate = v.estimateHours * 60 + v.estimateMinutes;
    if (estimate < 1 || estimate > 1440) {
      ctx.addIssue({ code: "custom", path: ["estimateHours"], message: "Estimate must be between 0:01 and 24:00" });
    }
    const actual = (v.actualHours ?? 0) * 60 + (v.actualMinutes ?? 0);
    if (actual > 1440) {
      ctx.addIssue({ code: "custom", path: ["actualHours"], message: "Actual time can be up to 24:00" });
    }
  })
  .transform(({ estimateHours, estimateMinutes, actualHours, actualMinutes, ...rest }) => ({
    ...rest,
    estimate: estimateHours * 60 + estimateMinutes,
    actual: (actualHours ?? 0) * 60 + (actualMinutes ?? 0),
  }));
export type TaskFormInput = z.input<typeof taskSchema>;
export type TaskFormValues = z.output<typeof taskSchema>;

export const sessionEditSchema = z.object({
  sessionId: uuid,
  startedAt: z.string().min(1, "Pick a start"),
  /** Empty only for the running session: it keeps running from the new start. */
  endedAt: z.string(),
});
export type SessionEditInput = z.input<typeof sessionEditSchema>;

export const sessionAddSchema = z.object({
  taskId: uuid,
  startedAt: z.string().min(1, "Pick a start"),
  endedAt: z.string().min(1, "Pick an end"),
});
export type SessionAddInput = z.input<typeof sessionAddSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60, "Up to 60 characters"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a color"),
});

export const subcategorySchema = z.object({
  categoryId: uuid,
  name: z.string().trim().min(1, "Enter a name").max(60, "Up to 60 characters"),
});

export const JOB_STATUSES = ["preli", "written", "viva", "practical", "not_appeared"] as const;
export const JOB_RESULTS = ["pass", "fail"] as const;
export const JOB_GRADES = Array.from({ length: 12 }, (_, i) => i + 9); // 9–20

const jobText = (label: string) =>
  z.string().trim().min(1, `Enter the ${label}`).max(160, "Up to 160 characters");

/** The Add / Edit job application form. */
export const jobSchema = z.object({
  title: jobText("title"),
  organization: jobText("organization name"),
  postName: jobText("post name"),
  /** The post number from the circular, e.g. "12" (011_job_post_no_emotions.sql). Optional. */
  postNo: z
    .string()
    .trim()
    .max(40, "Up to 40 characters")
    .optional()
    .transform((v) => (v ? v : null)),
  /** Study category for the exam (013_job_prep_category.sql). Optional. */
  prepCategoryId: z
    .union([z.uuid(), z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
  grade: z
    .string()
    .refine((v) => v === "" || JOB_GRADES.includes(Number(v)), "Pick a grade from 9 to 20")
    .transform((v) => (v === "" ? null : Number(v))),
  applyDate: dateStr,
  status: z.enum(JOB_STATUSES),
  result: z
    .union([z.enum(JOB_RESULTS), z.literal("")])
    .transform((v) => (v === "" ? null : v)),
  /** The next exam (for the current stage). Optional. */
  examDate: z
    .union([dateStr, z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
  circularUrl: z
    .string()
    .trim()
    .max(500, "Up to 500 characters")
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Paste a full link starting with https://")
    .optional()
    .transform((v) => (v ? v : null)),
  notes: z
    .string()
    .trim()
    .max(1000, "Up to 1000 characters")
    .optional()
    .transform((v) => (v ? v : null)),
});
export type JobFormInput = z.input<typeof jobSchema>;
export type JobFormValues = z.output<typeof jobSchema>;

export const idSchema = uuid;
export const statusSchema = z.enum(["todo", "in_progress", "done"]);
export const dateSchema = dateStr;
