import { useEffect } from 'react';
import { markReceivedMessagesRead } from '../../lib/messages';
import type { Message } from '../../types';
import type { MessagingConversation } from '../../lib/messages';
import { MessageBubble } from './MessageBubble';
import { MessageInput } from './MessageInput';

type ChatThreadProps = {
  conversation: MessagingConversation | null;
  currentUserId: string | null;
  messages: Message[];
  disabledReason: string;
  onSend: (body: string) => Promise<void>;
};

function participantName(conversation: MessagingConversation | null): string {
  return conversation?.userProfile?.display_name?.trim() || 'Matched user';
}

export function ChatThread({
  conversation,
  currentUserId,
  messages,
  disabledReason,
  onSend
}: ChatThreadProps) {
  const canSend = Boolean(
    conversation &&
    currentUserId &&
    conversation.relationship.status === 'matched' &&
    conversation.conversation.status === 'open'
  );
  useEffect(() => {
    if (!conversation || !currentUserId || document.hidden) return;
    const ids = messages
      .filter((m) => !m.read_at && m.sender_id !== currentUserId)
      .map((m) => m.id);
    if (ids.length)
      void markReceivedMessagesRead(conversation.conversation.id, ids).catch(() => undefined);
  }, [conversation, currentUserId, messages]);
  const otherName = participantName(conversation);

  return (
    <div className="space-y-4">
      <div className="border-b border-blush-100 pb-4">
        <h2 className="font-display text-2xl font-semibold leading-none tracking-[-0.04em] text-merlot-900">
          {otherName === 'Matched user' ? 'Jared' : otherName}
        </h2>
      </div>
      <div className="min-h-48 space-y-3 py-2">
        {messages.length ? (
          messages.map((message) => {
            const own = message.sender_id === currentUserId;
            return (
              <MessageBubble
                key={message.id}
                message={message}
                own={own}
                senderLabel={own ? 'You' : otherName === 'Matched user' ? 'Jared' : otherName}
              />
            );
          })
        ) : (
          <div className="rounded-3xl border border-blush-100 bg-cream-50/80 p-5 text-sm leading-6 text-ink-600">
            <p className="font-bold text-ink-900">Start the conversation</p>
          </div>
        )}
      </div>
      <MessageInput
        disabled={!canSend}
        helperText={canSend ? '' : disabledReason}
        onSend={onSend}
      />
    </div>
  );
}
