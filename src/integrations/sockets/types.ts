/**
 * TrainMate v2 — Realtime Socket.IO Types
 */

import { Message, CompanionRequest } from '../../lib/api/types';

export interface PresenceSyncPayload {
  conversationId: string;
  users: Record<string, { online: boolean }>;
}

export interface PresenceJoinPayload {
  conversationId: string;
  userId: string;
}

export interface PresenceLeavePayload extends PresenceJoinPayload {
  lastSeen: string;
}

// The server sends a typing pulse; inactivity clears it on the client.
export interface TypingPayload {
  conversationId: string;
  userId: string;
}

export interface LastReadUpdatePayload {
  conversationId: string;
  userId: string;
  timestamp: string;
}

export interface ConversationUpdatedPayload {
  conversationId: string;
  lastMessage: string | null;
  lastMessageTime: string | null;
}

export interface CompanionsUpdatedPayload {
  requestId?: string;
  status?: string;
}

export interface ServerToClientEvents {
  'message:new': (message: Message) => void;
  'last-read:update': (payload: LastReadUpdatePayload) => void;
  'conversation:updated': (payload: ConversationUpdatedPayload) => void;
  'presence:sync': (payload: PresenceSyncPayload) => void;
  'presence:join': (payload: PresenceJoinPayload) => void;
  'presence:leave': (payload: PresenceLeavePayload) => void;
  typing: (payload: TypingPayload) => void;
  'request:new': (request: CompanionRequest) => void;
  'request:updated': (request: CompanionRequest) => void;
  'companions:updated': (payload?: CompanionsUpdatedPayload) => void;
}

export interface ClientToServerEvents {
  'join:conversation': (data: { conversationId: string }, ack?: (result: { success: boolean; error?: string }) => void) => void;
  'leave:conversation': (data: { conversationId: string }) => void;
  typing: (data: { conversationId: string }) => void;
}
