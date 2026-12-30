import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { validateBody } from '../../src/middleware/validate.js';
import { createJourneySchema, journeyIdParamSchema } from '../../src/validation/journey.schemas.js';
import {
  listMessagesQuerySchema,
  sendMessageSchema,
} from '../../src/validation/message.schemas.js';
import { profileParamsSchema, updateProfileSchema } from '../../src/validation/profile.schemas.js';
import { updateRequestStatusSchema } from '../../src/validation/request.schemas.js';

describe('Zod 4 migration compatibility regression tests', () => {
  it('errorHandler preserves 400 VALIDATION_ERROR envelope with flattenError details', async () => {
    const app = express();
    app.use(express.json());
    app.patch('/status', validateBody(updateRequestStatusSchema), (_req, res) => {
      res.json({ ok: true });
    });
    app.use(errorHandler);

    const res = await request(app).patch('/status').send({ status: 'invalid' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toBe('Invalid request data');
    expect(Array.isArray(res.body.error.details.formErrors)).toBe(true);
    expect(res.body.error.details.fieldErrors.status).toEqual([
      "Status must be either 'accepted' or 'rejected'",
    ]);
  });

  it('preserves permissive 8-4-4-4-12 UUID acceptance via z.guid', () => {
    expect(journeyIdParamSchema.parse({ id: '00000000-0000-0000-0000-000000000001' }).id).toBe(
      '00000000-0000-0000-0000-000000000001',
    );
    expect(
      profileParamsSchema.parse({ userId: '550e8400-e29b-41d4-a716-446655440000' }).userId,
    ).toBe('550e8400-e29b-41d4-a716-446655440000');
    expect(journeyIdParamSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
  });

  it('preserves URL and ISO offset datetime semantics', () => {
    expect(
      sendMessageSchema.safeParse({
        text: '',
        attachmentUrl: 'https://example.com/file.pdf',
        attachmentType: 'application/pdf',
      }).success,
    ).toBe(true);
    expect(
      sendMessageSchema.safeParse({
        text: '',
        attachmentUrl: 'data:image/png;base64,iVBORw0KGgo=',
        attachmentType: 'image/png',
      }).success,
    ).toBe(true);
    expect(
      sendMessageSchema.safeParse({
        text: '',
        attachmentUrl: 'not-a-url',
      }).success,
    ).toBe(false);

    expect(listMessagesQuerySchema.safeParse({ before: '2026-08-24T12:00:00Z' }).success).toBe(
      true,
    );
    expect(listMessagesQuerySchema.safeParse({ before: '2026-08-24T17:30:00+05:30' }).success).toBe(
      true,
    );
    expect(listMessagesQuerySchema.safeParse({ before: '2026-08-24T12:00:00' }).success).toBe(
      false,
    );
  });

  it('preserves custom enum error messages across migrated schemas', () => {
    const journeyRes = createJourneySchema.safeParse({
      trainNumber: '12951',
      travelDate: '2026-09-01',
      gender: 'invalid',
    });
    expect(journeyRes.success).toBe(false);
    if (!journeyRes.success) {
      expect(journeyRes.error.issues[0]?.message).toBe('Invalid gender value');
    }

    const profileRes = updateProfileSchema.safeParse({ gender: 'invalid' });
    expect(profileRes.success).toBe(false);
    if (!profileRes.success) {
      expect(profileRes.error.issues[0]?.message).toBe('Invalid gender');
    }
  });
});
