/**
 * TrainMate v2 — Socket.IO Client Manager
 */

import { io, Socket } from 'socket.io-client';
import { getStoredSession } from '../../lib/api/client';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  PresenceSyncPayload,
  PresenceJoinPayload,
  PresenceLeavePayload,
  TypingPayload,
  LastReadUpdatePayload,
  ConversationUpdatedPayload,
  CompanionsUpdatedPayload,
} from './types';
import { Message, CompanionRequest } from '../../lib/api/types';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || 'http://localhost:3000';

class SocketManager {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
  private currentUserId: string | null = null;
  private readonly rooms = new Map<string, Set<() => void>>();

  connect(): Socket<ServerToClientEvents, ClientToServerEvents> | null {
    const session = getStoredSession();
    const token = session?.access_token || null;

    if (!token) {
      this.disconnect();
      return null;
    }

    if (this.socket && this.currentUserId === session?.user.id) {
      if (!this.socket.active) this.socket.connect();
      return this.socket;
    }

    if (this.socket) {
      this.disconnect();
    }

    this.currentUserId = session!.user.id;
    this.socket = io(SOCKET_URL, {
      auth: (callback) => {
        const latest = getStoredSession();
        callback({ token: latest && latest.user.id === this.currentUserId ? latest.access_token : null });
      },
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      for (const conversationId of this.rooms.keys()) {
        this.emitJoin(conversationId);
      }
    });
    return this.socket;
  }

  getSocket(): Socket<ServerToClientEvents, ClientToServerEvents> | null {
    return this.connect();
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.currentUserId = null;
    this.rooms.clear();
  }

  private emitJoin(conversationId: string): void {
    const listeners = this.rooms.get(conversationId);
    this.socket?.emit('join:conversation', { conversationId }, (result) => {
      if (result.success && this.rooms.get(conversationId) === listeners) {
        listeners?.forEach((listener) => listener());
      }
    });
  }

  joinConversation(conversationId: string, onJoined: () => void = () => {}): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    const listeners = this.rooms.get(conversationId) ?? new Set<() => void>();
    listeners.add(onJoined);
    this.rooms.set(conversationId, listeners);
    if (s.connected) this.emitJoin(conversationId);
    return () => {
      if (this.rooms.get(conversationId) !== listeners) return;
      listeners.delete(onJoined);
      if (listeners.size === 0) this.leaveConversation(conversationId);
    };
  }

  leaveConversation(conversationId: string): void {
    this.rooms.delete(conversationId);
    if (this.socket?.connected) this.socket.emit('leave:conversation', { conversationId });
  }

  onMessage(handler: (message: Message) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('message:new', handler);
    return () => {
      s.off('message:new', handler);
    };
  }

  onLastRead(handler: (payload: LastReadUpdatePayload) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('last-read:update', handler);
    return () => {
      s.off('last-read:update', handler);
    };
  }

  onConversationUpdated(handler: (payload: ConversationUpdatedPayload) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('conversation:updated', handler);
    return () => {
      s.off('conversation:updated', handler);
    };
  }

  onPresenceSync(handler: (payload: PresenceSyncPayload) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('presence:sync', handler);
    return () => {
      s.off('presence:sync', handler);
    };
  }

  onPresenceJoin(handler: (payload: PresenceJoinPayload) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('presence:join', handler);
    return () => {
      s.off('presence:join', handler);
    };
  }

  onPresenceLeave(handler: (payload: PresenceLeavePayload) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('presence:leave', handler);
    return () => {
      s.off('presence:leave', handler);
    };
  }

  sendTyping(conversationId: string): void {
    const s = this.getSocket();
    if (s?.connected) {
      s.emit('typing', { conversationId });
    }
  }

  onTyping(handler: (payload: TypingPayload) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('typing', handler);
    return () => {
      s.off('typing', handler);
    };
  }

  onRequestNew(handler: (request: CompanionRequest) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('request:new', handler);
    return () => {
      s.off('request:new', handler);
    };
  }

  onRequestUpdated(handler: (request: CompanionRequest) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('request:updated', handler);
    return () => {
      s.off('request:updated', handler);
    };
  }

  onCompanionsUpdated(handler: (payload?: CompanionsUpdatedPayload) => void): () => void {
    const s = this.getSocket();
    if (!s) return () => {};
    s.on('companions:updated', handler);
    return () => {
      s.off('companions:updated', handler);
    };
  }
}

export const socketManager = new SocketManager();
