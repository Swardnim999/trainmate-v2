import { z } from 'zod';

export const blockUserSchema = z.object({
  blocked_id: z.guid({ message: 'Invalid blocked_id UUID' }),
});

export const unblockParamsSchema = z.object({
  blockedId: z.guid({ message: 'Invalid blockedId UUID' }),
});

export const reportUserSchema = z.object({
  reported_id: z.guid({ message: 'Invalid reported_id UUID' }),
  reason: z
    .string()
    .max(2000, { message: 'Reason must not exceed 2000 characters' })
    .optional()
    .nullable(),
});
