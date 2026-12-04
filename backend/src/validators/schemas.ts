import { z } from 'zod';
import {
  WORKSHOP_CATEGORIES,
  WORKSHOP_ELIGIBILITIES,
  WORKSHOP_MODES,
} from '../constants/domain.js';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one digit');

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: passwordSchema,
  roleIntent: z.enum(['student', 'participant', 'organizer']).default('student'),
  institutionId: z.string().optional(),
  institutionName: z.string().trim().max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const tokenBodySchema = z.object({
  token: z.string().min(10),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  newPassword: passwordSchema,
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{7,15}$/.test(v), 'Phone must be 7-15 digits')
    .optional(),
  institutionName: z.string().trim().max(120).optional(),
  courseYear: z.string().trim().max(80).optional(),
  remindersEnabled: z.boolean().optional(),
});

export const organizationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(80).default('Pilot City'),
  type: z.enum(['club', 'institution', 'other']),
  institutionId: z.string().optional(),
  description: z.string().trim().max(1000).optional().default(''),
  contactEmail: z.string().trim().email().toLowerCase(),
});

export const workshopCreateSchema = z
  .object({
    title: z.string().trim().min(5).max(120),
    description: z.string().trim().max(5000).default(''),
    category: z.enum(WORKSHOP_CATEGORIES),
    eligibility: z.enum(WORKSHOP_ELIGIBILITIES).default('Open to All'),
    mode: z.enum(WORKSHOP_MODES).default('In-person'),
    meetingLink: z.string().trim().max(500).optional(),
    startIso: z.string().datetime(),
    endIso: z.string().datetime(),
    regCloseIso: z.string().datetime().optional(),
    venue: z.string().trim().min(2).max(200),
    venueDetail: z.string().trim().max(300).optional().default(''),
    capacity: z.number().int().min(1).max(1000),
    waitlistEnabled: z.boolean().default(true),
    waitlistOfferHours: z.number().int().min(1).max(72).default(24),
    waitlistLimit: z.number().int().min(1).max(500).default(50),
    whatWeProvide: z.string().trim().max(1000).optional(),
    whatToBring: z.string().trim().max(1000).optional(),
    agenda: z
      .array(
        z.object({
          time: z.string().trim().min(1).max(40),
          title: z.string().trim().min(1).max(120),
          subtitle: z.string().trim().max(200).optional().default(''),
        })
      )
      .max(20)
      .optional()
      .default([]),
    customQuestions: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(40),
          label: z.string().trim().min(1).max(200),
          required: z.boolean().default(false),
        })
      )
      .max(5)
      .optional()
      .default([]),
  })
  .refine((d) => new Date(d.endIso) > new Date(d.startIso), {
    message: 'End time must be later than start time',
    path: ['endIso'],
  })
  .refine(
    (d) => !d.regCloseIso || new Date(d.regCloseIso) <= new Date(d.startIso),
    {
      message: 'Registration close time cannot be later than start time',
      path: ['regCloseIso'],
    }
  );

export const workshopUpdateSchema = z.object({
  version: z.number().int().min(1),
  title: z.string().trim().min(5).max(120).optional(),
  description: z.string().trim().max(5000).optional(),
  category: z.enum(WORKSHOP_CATEGORIES).optional(),
  eligibility: z.enum(WORKSHOP_ELIGIBILITIES).optional(),
  mode: z.enum(WORKSHOP_MODES).optional(),
  meetingLink: z.string().trim().max(500).optional(),
  startIso: z.string().datetime().optional(),
  endIso: z.string().datetime().optional(),
  regCloseIso: z.string().datetime().optional(),
  venue: z.string().trim().min(2).max(200).optional(),
  venueDetail: z.string().trim().max(300).optional(),
  capacity: z.number().int().min(1).max(1000).optional(),
  waitlistEnabled: z.boolean().optional(),
  waitlistOfferHours: z.number().int().min(1).max(72).optional(),
  whatWeProvide: z.string().trim().max(1000).optional(),
  whatToBring: z.string().trim().max(1000).optional(),
  agenda: z
    .array(
      z.object({
        time: z.string().trim().min(1).max(40),
        title: z.string().trim().min(1).max(120),
        subtitle: z.string().trim().max(200).optional().default(''),
      })
    )
    .max(20)
    .optional(),
  customQuestions: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        label: z.string().trim().min(1).max(200),
        required: z.boolean().default(false),
      })
    )
    .max(5)
    .optional(),
});

export const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const capacityAdjustSchema = z.object({
  capacity: z.number().int().min(1).max(1000),
});

export const registerWorkshopSchema = z.object({
  customAnswers: z.record(z.string(), z.string()).optional(),
  idempotencyKey: z.string().trim().max(100).optional(),
});

export const manualRegistrantSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
});

export const broadcastSchema = z.object({
  audience: z.enum(['all', 'Confirmed', 'Waitlisted', 'Offered']).default('all'),
  message: z.string().trim().min(2).max(2000),
});

export const teamInviteSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  role: z.enum(['committee', 'volunteer']),
  assignedWorkshopIds: z.array(z.string()).optional().default([]),
  canRemoveRegistrants: z.boolean().optional().default(false),
});

export const checkInScanSchema = z.object({
  code: z.string().trim().min(2).max(100),
  method: z.enum(['code', 'qr', 'search']).default('code'),
});

export const facultyDecisionSchema = z
  .object({
    decision: z.enum(['approve', 'reject']),
    note: z.string().trim().max(500).optional().default(''),
  })
  .refine((d) => d.decision === 'approve' || d.note.trim().length >= 3, {
    message: 'Rejection requires a reason',
    path: ['note'],
  });

export const institutionCreateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  city: z.string().trim().min(2).max(80),
  facultyApprovalRequired: z.boolean().default(false),
  facultyApproverName: z.string().trim().max(100).optional().default(''),
});

export const supportTicketSchema = z.object({
  workshopId: z.string().optional(),
  description: z.string().trim().min(5).max(2000),
});

export const planConfigUpdateSchema = z.object({
  freeMonthlyPublishLimit: z.number().int().min(1).max(100).optional(),
  freeMaxSeatsPerWorkshop: z.number().int().min(1).max(1000).optional(),
  freeMaxTeamMembers: z.number().int().min(0).max(50).optional(),
  defaultWaitlistLimit: z.number().int().min(1).max(500).optional(),
  defaultOfferWindowHours: z.number().int().min(1).max(72).optional(),
});
