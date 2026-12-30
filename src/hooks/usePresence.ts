import { useState, useEffect } from 'react';
import { socketManager } from '@/integrations/sockets/socket';
import { useAuth } from '@/hooks/useAuth';

interface PresenceState {
  [key: string]: {
    online: boolean;
    lastSeen?: string;
  };
}

export const usePresence = (conversationId?: string) => {
  const { user } = useAuth();
  const [onlineUsers, setOnlineUsers] = useState<PresenceState>({});
  const [typingUsers, setTypingUsers] = useState<string[]>([]);

  useEffect(() => {
    if (!user || !conversationId) {
      setOnlineUsers({});
      setTypingUsers([]);
      return;
    }

    // The chat hook owns conversation room membership.
    setOnlineUsers({});
    setTypingUsers([]);
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    const unsubSync = socketManager.onPresenceSync((payload) => {
      if (payload.conversationId === conversationId) {
        setOnlineUsers(payload.users);
      }
    });

    const unsubJoin = socketManager.onPresenceJoin(({ conversationId: roomId, userId }) => {
      if (roomId !== conversationId) return;
      setOnlineUsers((prev) => ({ ...prev, [userId]: { online: true } }));
    });

    const unsubLeave = socketManager.onPresenceLeave(({ conversationId: roomId, userId, lastSeen }) => {
      if (roomId !== conversationId) return;
      setOnlineUsers((prev) => ({ ...prev, [userId]: { online: false, lastSeen } }));
      clearTimeout(timers.get(userId));
      timers.delete(userId);
      setTypingUsers((prev) => prev.filter((id) => id !== userId));
    });

    const unsubTyping = socketManager.onTyping((payload) => {
      if (payload.conversationId !== conversationId || payload.userId === user.id) return;
      const { userId } = payload;
      setTypingUsers((prev) => prev.includes(userId) ? prev : [...prev, userId]);
      clearTimeout(timers.get(userId));
      timers.set(userId, setTimeout(() => {
        timers.delete(userId);
        setTypingUsers((prev) => prev.filter((id) => id !== userId));
      }, 3000));
    });

    return () => {
      unsubSync();
      unsubJoin();
      unsubLeave();
      unsubTyping();
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, [user, conversationId]);

  const sendTypingIndicator = async () => {
    if (!user || !conversationId) return;
    socketManager.sendTyping(conversationId);
  };

  const isUserOnline = (userId: string) => onlineUsers[userId]?.online ?? false;

  return { onlineUsers, typingUsers, sendTypingIndicator, isUserOnline };
};
