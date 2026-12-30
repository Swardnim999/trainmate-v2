/**
 * TrainMate v2 — Messages API Client
 */

import { apiClient } from './client';
import { Message, SendMessageInput } from './types';

// Base64 adds ~33% overhead. Keep room for JSON, message text and metadata.
export const MAX_INLINE_ATTACHMENT_BYTES = 700 * 1024;

export const messagesApi = {
  async getMessages(conversationId: string, limit = 50, before?: string): Promise<Message[]> {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (before) params.set('before', before);
    const query = params.toString() ? `?${params.toString()}` : '';
    return apiClient<Message[]>(`/conversations/${conversationId}/messages${query}`);
  },

  async sendMessage(conversationId: string, input: SendMessageInput): Promise<Message> {
    const body = JSON.stringify({
      text: input.text || '',
      attachmentUrl: input.attachmentUrl || input.attachment_url,
      attachmentType: input.attachmentType || input.attachment_type,
      attachmentName: input.attachmentName || input.attachment_name,
      attachmentSize: input.attachmentSize !== undefined ? input.attachmentSize : input.attachment_size,
    });
    if (new TextEncoder().encode(body).length > 1024 * 1024) {
      throw new Error('Message is too large for the API. Choose a smaller attachment.');
    }
    return apiClient<Message>(`/conversations/${conversationId}/messages`, { method: 'POST', body });
  },

  async getUnreadCount(conversationId: string): Promise<number> {
    const res = await apiClient<{ count: number }>(`/conversations/${conversationId}/messages/unread-count`);
    return res.count;
  },

  async getLastRead(conversationId: string, userId: string): Promise<string | null> {
    try {
      const res = await apiClient<{ timestamp: string | null }>(`/conversations/${conversationId}/last-read/${userId}`);
      return res.timestamp;
    } catch {
      return null;
    }
  },

  async markAsRead(conversationId: string): Promise<{ timestamp: string | null }> {
    return apiClient<{ timestamp: string | null }>(`/conversations/${conversationId}/last-read`, {
      method: 'PUT',
    });
  },

  async uploadAttachment(file: File): Promise<{
    url: string;
    type: string;
    name: string;
    size: number;
  }> {
    if (file.size > MAX_INLINE_ATTACHMENT_BYTES) {
      throw new Error('Maximum file size is 700 KB for inline attachments.');
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          url: reader.result as string,
          type: file.type,
          name: file.name,
          size: file.size,
        });
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  },
};
