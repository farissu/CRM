export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'AGENT';

export interface Company {
  id: string;
  name: string;
  brand?: string;
  address?: string;
  businessEntities?: string;
  businessType?: string;
  email?: string;
  phone?: string;
  logo?: string;
  webhookUrl?: string;
  webhookCallbackUrl?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AgentStatus = 'ACTIVE' | 'OFFLINE';
export type StatusChangeSource = 'AUTO' | 'MANUAL';

export interface Agent {
  id: string;
  email: string;
  name: string;
  role: Role;
  companyId: string;
  company?: {
    id: string;
    name: string;
  };
  avatar?: string;
  phone?: string;
  isActive?: boolean;
  isBot?: boolean;
  mustChangePassword?: boolean;
  status?: AgentStatus;
  statusUpdatedAt?: string;
  createdAt?: string;
}

export interface AgentStatusSummary {
  id: string;
  name: string;
  status: AgentStatus;
  statusUpdatedAt: string;
}

export interface AgentStatusLog {
  id: string;
  status: AgentStatus;
  source: StatusChangeSource;
  startedAt: string;
  endedAt: string | null;
}

export interface AgentStatusHistoryResponse {
  logs: AgentStatusLog[];
  total: number;
  page: number;
  limit: number;
}

export interface Label {
  id: string;
  name: string;
  color: string;
  _count?: {
    contacts: number;
  };
}

export interface QuickReply {
  id: string;
  title: string;
  text: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AutoReplySettings {
  isEnabled: boolean;
  message: string;
  workingDays: number[];
  startTime: string;
  endTime: string;
  updatedAt: string | null;
}

export interface AutoFollowUpSettings {
  isEnabled: boolean;
  templateId: string | null;
  enabledAt: string | null;
  updatedAt: string | null;
  template: Pick<MessageTemplate, 'id' | 'name' | 'language' | 'status' | 'category'> | null;
}

export type Channel = 'WHATSAPP' | 'INSTAGRAM';

export interface Contact {
  id: string;
  phoneNumber: string;
  channel: Channel;
  name?: string;
  email?: string;
  labels?: Label[];
}

export type ConversationStatus = 'OPEN' | 'RESOLVED' | 'PENDING';
export type MessageDirection = 'INBOUND' | 'OUTBOUND';
export type MessageType = 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'AUDIO' | 'STICKER';
export type MessageStatus = 'SENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | 'RECEIVED';

export interface Conversation {
  id: string;
  contactId: string;
  assignedAgentId?: string;
  status: ConversationStatus;
  unreadCount: number;
  lastMessageAt: string;
  lastMessageText?: string;
  lastMessageDirection?: MessageDirection;
  createdAt: string;
  updatedAt: string;
  contact: Contact;
  assignedAgent?: Agent;
  messages?: Message[];
}

export interface Message {
  id: string;
  conversationId: string;
  externalId?: string | null;
  direction: MessageDirection;
  text: string | null;
  messageType: MessageType;
  status?: MessageStatus | null;
  senderId?: string;
  timestamp: string;
  createdAt: string;
  updatedAt: string;
  sender?: Agent;
  mediaUrl?: string | null;
  mediaType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  caption?: string | null;
  metadata?: {
    interactive?: {
      type?: 'cta_url' | 'buttons';
      buttonText?: string;
      buttonUrl?: string;
      buttons?: Array<{ id: string; title: string }>;
    };
  } | null;
  reactions?: Array<{ emoji: string; by: 'AGENT' | 'CONTACT'; agentName?: string }> | null;
  quotedMessageId?: string | null;
  quotedMessage?: {
    id: string;
    text: string | null;
    caption?: string | null;
    messageType: MessageType;
    direction: MessageDirection;
    sender?: { id: string; name: string } | null;
  } | null;
}

export type TemplateCategory = 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
export type TemplateStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAUSED' | 'DISABLED';

export interface TemplateButton {
  type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER';
  text: string;
  url?: string;
  phone_number?: string;
}

export interface TemplateComponent {
  type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS' | 'CAROUSEL';
  format?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  text?: string;
  example?: { header_handle?: string[]; body_text?: string[][] };
  buttons?: TemplateButton[];
  cards?: Array<{ components: TemplateComponent[] }>;
}

export interface MessageTemplate {
  id: string;
  companyId: string;
  name: string;
  language: string;
  category: TemplateCategory;
  status: TemplateStatus;
  metaTemplateId?: string | null;
  qualityScore?: string | null;
  rejectedReason?: string | null;
  components: TemplateComponent[];
  createdAt: string;
  updatedAt: string;
}

export interface Complaint {
  type: string;
  url: string;
}

export type BroadcastStatus =
  | 'SCHEDULED'
  | 'PREPARING'
  | 'ON_QUEUE'
  | 'SENDING'
  | 'FINISHED'
  | 'UNFINISHED'
  | 'FAILED'
  | 'CANCELED';

export type BroadcastAudienceType = 'SINGLE_NUMBER' | 'CSV' | 'CONDITION';
export type BroadcastRecipientStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

export interface BroadcastRecipient {
  id: string;
  broadcastId: string;
  phoneNumber: string;
  name?: string | null;
  variables?: Record<string, string> | null;
  status: BroadcastRecipientStatus;
  messageId?: string | null;
  message?: { metadata?: { waMessageId?: string } | null } | null;
  error?: string | null;
  sentAt?: string | null;
  createdAt: string;
}

export interface Broadcast {
  id: string;
  companyId: string;
  name: string;
  label?: string | null;
  templateId: string;
  template?: { name: string; category: TemplateCategory };
  audienceType: BroadcastAudienceType;
  status: BroadcastStatus;
  scheduledAt?: string | null;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  createdAt: string;
  updatedAt: string;
  recipients?: BroadcastRecipient[];
}

export interface BroadcastsResponse {
  broadcasts: Broadcast[];
  total: number;
  page: number;
  totalPages: number;
}

export interface ConversationStatusCounts {
  served: number;
  unread: number;
  awaitingReply: number;
  resolved: number;
  all: number;
}

export interface ConversationLabelCounts {
  unlabeled: number;
  byLabel: Record<string, number>;
}

export interface ConversationsResponse {
  conversations: Conversation[];
  total: number;
  page: number;
  totalPages: number;
  // Only present when the request opted in via `includeCounts` — computing these is
  // extra DB work that only the sidebar's first page load actually needs.
  statusCounts?: ConversationStatusCounts;
  labelCounts?: ConversationLabelCounts;
}

export interface MessagesResponse {
  messages: Message[];
  total: number;
  page: number;
  totalPages: number;
}

/** Inclusive calendar dates in the business timezone, 'YYYY-MM-DD'. */
export interface DashboardDateRange {
  startDate: string;
  endDate: string;
}

export interface DashboardSlaKpi {
  targetHours: number;
  met: number;
  total: number;
  prevMet: number;
  prevTotal: number;
}

export interface DashboardTopAgent {
  id: string;
  name: string;
  avatar: string | null;
  resolved: number;
  avgResponseMinutes: number | null;
}

export interface DashboardAlerts {
  failedMessages: number;
  problemTemplateCount: number;
  problemTemplates: Array<{ id: string; name: string; status: string }>;
  failedBroadcasts: number;
  failedBroadcastRecipients: number;
}

export interface DashboardStats {
  range: { days: number; startDate: string; endDate: string; start: string; end: string };
  kpis: {
    avgResponseMinutes: number | null;
    prevAvgResponseMinutes: number | null;
    resolvedConversations: number;
    prevResolvedConversations: number;
    activeConversations: number;
    sla: DashboardSlaKpi;
    agents: { online: number; total: number };
  };
  messageTrend: Array<{ date: string; inbound: number; outbound: number }>;
  channelDistribution: Array<{ channel: Channel; conversations: number }>;
  awaitingReply: { total: number; unassigned: number };
  topAgents: DashboardTopAgent[];
  alerts: DashboardAlerts;
  peakHours: Array<{ hour: string; messages: number }>;
  labelDistribution: Array<{ id: string; name: string; color: string; value: number }>;
  contacts: { total: number; newInRange: number };
}

export type DashboardPeriod = 'today' | 'week' | 'month' | 'custom';

export interface AgentPerformanceRow {
  id: string;
  name: string;
  role: Role;
  avatar: string | null;
  isBot: boolean;
  status: AgentStatus;
  statusUpdatedAt: string | null;
  openConversations: number;
  resolvedConversations: number;
  totalConversations: number;
  messagesSent: number;
  messagesSentTotal: number;
  avgResponseMinutes: number | null;
  activeMinutes: number;
}

export interface AgentPerformanceStats {
  range: { start: string; end: string };
  summary: {
    totalAgents: number;
    activeNow: number;
    messagesSent: number;
    messagesSentByBot: number;
    messagesSentByHuman: number;
    resolvedInRange: number;
    avgResponseMinutes: number | null;
    totalActiveHours: number;
  };
  agents: AgentPerformanceRow[];
}

// ---- Contact insights (inbox "Info pelanggan" side panel) ----

export type ContactSource = 'BROADCAST' | 'CUSTOMER' | 'AGENT' | 'UNKNOWN';

export type BroadcastDeliveryStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

export type ContactActivityKind =
  | 'CONTACT_CREATED'
  | 'FIRST_CHAT'
  | 'LAST_INBOUND'
  | 'CONVERSATION_STARTED'
  | 'CONVERSATION_RESOLVED'
  | 'BROADCAST_RECEIVED'
  | 'BROADCAST_FAILED'
  | 'LABEL_ADDED';

export interface ContactActivity {
  id: string;
  kind: ContactActivityKind;
  at: string;
  title: string;
  detail: string | null;
}

export interface ContactBroadcastEntry {
  id: string;
  broadcastId: string;
  broadcastName: string;
  templateName: string;
  status: BroadcastDeliveryStatus;
  at: string;
  error: string | null;
}

export interface ContactInsights {
  contact: {
    id: string;
    name: string | null;
    phoneNumber: string;
    email: string | null;
    channel: Channel;
    createdAt: string;
  };
  source: ContactSource;
  session: {
    isActive: boolean;
    lastInboundAt: string | null;
    expiresAt: string | null;
  };
  assignedAgent: { id: string; name: string } | null;
  stats: {
    conversations: number;
    inboundMessages: number;
    outboundMessages: number;
  };
  broadcasts: ContactBroadcastEntry[];
  activities: ContactActivity[];
}
