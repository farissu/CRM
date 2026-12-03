import { z } from 'zod';
import { inclusiveDayCount, isValidIsoDate, jakartaToday } from '../utils/jakarta-date.util';
import { MAX_RANGE_DAYS } from '../services/dashboard.service';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const sendMessageSchema = z
  .object({
    conversationId: z.string().min(1, 'conversationId is required'),
    text: z.string().optional(),
    senderId: z.string().min(1, 'senderId is required'),
    messageType: z.enum(['text', 'image', 'video', 'document', 'audio']).optional(),
    mediaUrl: z.string().min(1).optional(),
    mediaType: z.string().optional(),
    fileName: z.string().optional(),
    fileSize: z.number().int().nonnegative().optional(),
    caption: z.string().optional(),
    quotedMessageId: z.string().min(1).optional(),
  })
  .refine((data) => Boolean(data.text?.trim()) || Boolean(data.mediaUrl), {
    message: 'text or mediaUrl is required',
    path: ['text'],
  });

const quickReplyButtonSchema = z.object({
  id: z.string().min(1).max(256),
  title: z.string().min(1).max(20, 'title must be 20 characters or fewer'),
});

export const sendExternalMessageSchema = z
  .object({
    to: z.string().min(1, 'to is required'),
    text: z.string().optional(),
    contactName: z.string().optional(),
    mediaUrl: z.string().min(1).optional(),
    mediaType: z.string().optional(),
    messageType: z.enum(['text', 'image', 'video', 'document', 'audio', 'interactive_buttons']).optional(),
    caption: z.string().optional(),
    fileName: z.string().optional(),
    buttons: z.array(quickReplyButtonSchema).min(1).max(3).optional(),
  })
  .refine((data) => Boolean(data.text?.trim()) || Boolean(data.mediaUrl), {
    message: 'text or mediaUrl is required',
    path: ['text'],
  })
  .refine((data) => data.messageType !== 'interactive_buttons' || Boolean(data.buttons?.length), {
    message: 'buttons is required when messageType is interactive_buttons',
    path: ['buttons'],
  });

export const reactMessageSchema = z.object({
  emoji: z.string().max(8, 'emoji must be a single emoji'),
});

export const createLabelSchema = z.object({
  name: z.string().min(1).max(50),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'color must be a hex value e.g. #FF0000'),
});

export const updateLabelSchema = createLabelSchema.partial();

export const assignLabelSchema = z.object({
  contactId: z.string().min(1),
  labelId: z.string().min(1),
});

export const createQuickReplySchema = z.object({
  title: z.string().min(1).max(100),
  text: z.string().min(1).max(2000),
  isActive: z.boolean().optional(),
});

export const updateQuickReplySchema = createQuickReplySchema.partial();

export const assignLabelByPhoneSchema = z.object({
  phoneNumber: z.string().min(1, 'phoneNumber is required'),
  labelId: z.string().min(1, 'labelId is required'),
});

export const createAgentSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1).max(100),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'AGENT']).optional(),
  companyId: z.string().optional(),
  phone: z.string().optional(),
  avatar: z.string().url().optional(),
  isBot: z.boolean().optional(),
});

export const updateAgentSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  avatar: z.string().url().optional(),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'AGENT']).optional(),
  companyId: z.string().optional(),
  isActive: z.boolean().optional(),
  isBot: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

export const updateStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'OFFLINE']),
});

const timeStringSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Must be in HH:MM format');

export const updateAutoReplySettingsSchema = z.object({
  isEnabled: z.boolean(),
  message: z.string().max(4096),
  workingDays: z.array(z.number().int().min(0).max(6)).max(7),
  startTime: timeStringSchema,
  endTime: timeStringSchema,
});

export const updateAutoFollowUpSettingsSchema = z.object({
  isEnabled: z.boolean(),
  templateId: z.string().uuid().nullable(),
});

export const createComplaintSchema = z.object({
  conversationId: z.string().min(1, 'conversationId is required'),
  type: z.string().min(1, 'type is required'),
});

// Both dates or neither (the controller then defaults to the last 30 days); inclusive
// Jakarta calendar dates, not in the future, at most MAX_RANGE_DAYS long.
export const dashboardStatsQuerySchema = z
  .object({
    startDate: z.string().refine(isValidIsoDate, 'startDate must be a valid YYYY-MM-DD date').optional(),
    endDate: z.string().refine(isValidIsoDate, 'endDate must be a valid YYYY-MM-DD date').optional(),
  })
  .refine((q) => Boolean(q.startDate) === Boolean(q.endDate), {
    message: 'startDate and endDate must be provided together',
    path: ['startDate'],
  })
  .refine((q) => !q.startDate || !q.endDate || q.startDate <= q.endDate, {
    message: 'startDate must be on or before endDate',
    path: ['startDate'],
  })
  .refine((q) => !q.startDate || q.startDate <= jakartaToday(), {
    message: 'startDate cannot be in the future',
    path: ['startDate'],
  })
  .refine((q) => !q.startDate || !q.endDate || inclusiveDayCount(q.startDate, q.endDate) <= MAX_RANGE_DAYS, {
    message: `Date range cannot exceed ${MAX_RANGE_DAYS} days`,
    path: ['endDate'],
  });

export const createComplaintExternalSchema = z.object({
  phoneNumber: z.string().min(1, 'phoneNumber is required'),
  name: z.string().optional(),
  type: z.string().min(1, 'type is required'),
});

export const contactIdParamsSchema = z.object({
  id: z.string().uuid(),
});
