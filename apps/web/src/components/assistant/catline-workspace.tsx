'use client';

import {
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Menu,
} from 'lucide-react';
import {
  getAgentName,
  getAgentSuggestions,
  toAssistantAgentId,
} from '@/components/assistant/catline-agents';
import {
  CatlineChat,
} from '@/components/assistant/catline-chat';
import {
  CatlineSidebar,
} from '@/components/assistant/catline-sidebar';
import {
  askCatline,
} from '@/lib/assistant/client';
import type {
  AssistantAgentId,
  AssistantChatMessage,
} from '@/lib/assistant/types';
import {
  type CatlineConversation,
  type CatlineStoredMessage,
  buildConversationTitle,
  createId,
  loadConversations,
  saveConversations,
} from '@/lib/catline-history';

type CatlineWorkspaceProps = {
  userName: string;
};

const MAX_REQUEST_MESSAGES = 12;
const ATTACHMENTS_NOT_SUPPORTED = [
  'Catline cannot read attachments yet.',
  'Please type your question so I can help.',
].join(' ');

function buildRequestMessages(
  messages: CatlineStoredMessage[],
): AssistantChatMessage[] {
  return messages
    .filter((message) => {
      return message.text.trim().length > 0;
    })
    .slice(-MAX_REQUEST_MESSAGES)
    .map((message) => {
      return {
        role: message.role,
        content: message.text.trim(),
      };
    });
}

function rateLimitMessage(message: string, retryAfterSeconds: number): string {
  if (retryAfterSeconds <= 0) {
    return message;
  }

  const wait = retryAfterSeconds === 1
    ? '1 second'
    : `${retryAfterSeconds} seconds`;

  return `${message} Try again in about ${wait}.`;
}

export function CatlineWorkspace({
  userName,
}: CatlineWorkspaceProps) {
  const [conversations, setConversations] = useState<
    CatlineConversation[]
  >([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [agentId, setAgentId] = useState<AssistantAgentId>(
    'customer-service',
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const sendingRef = useRef(false);

  useEffect(() => {
    const stored = loadConversations()
      .map((conversation) => {
        return {
          ...conversation,
          agentId: toAssistantAgentId(conversation.agentId),
        };
      });
    const first = stored[0];

    setConversations(stored);
    setActiveId(first?.id ?? null);
    setAgentId(toAssistantAgentId(first?.agentId ?? 'customer-service'));
  }, []);

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeId,
  );

  function persist(next: CatlineConversation[]) {
    setConversations(next);
    saveConversations(next);
  }

  function updateConversations(
    update: (current: CatlineConversation[]) => CatlineConversation[],
  ) {
    setConversations((current) => {
      const next = update(current);

      saveConversations(next);
      return next;
    });
  }

  async function handleSend(text: string, attachments: string[]) {
    const trimmed = text.trim();

    if (sendingRef.current) {
      return;
    }

    if (!trimmed && attachments.length === 0) {
      return;
    }

    sendingRef.current = true;
    setIsSending(true);

    const now = Date.now();
    const userMessage: CatlineStoredMessage = {
      id: createId(),
      role: 'user',
      text: trimmed,
      ...(attachments.length > 0 ? {
        attachments,
      } : {
      }),
    };
    const requestAgentId = toAssistantAgentId(agentId);
    const conversationId = activeConversation?.id ?? createId();
    const requestMessages = buildRequestMessages([
      ...(activeConversation?.messages ?? []),
      userMessage,
    ]);
    const baseConversation: CatlineConversation = activeConversation
      ? {
        ...activeConversation,
        agentId: requestAgentId,
        updatedAt: now,
        messages: [
          ...activeConversation.messages,
          userMessage,
        ],
      }
      : {
        id: conversationId,
        title: buildConversationTitle(trimmed || attachments[0] || ''),
        agentId: requestAgentId,
        updatedAt: now,
        messages: [
          userMessage,
        ],
      };

    updateConversations((current) => {
      return [
        baseConversation,
        ...current.filter((item) => item.id !== baseConversation.id),
      ];
    });

    if (!activeConversation) {
      setActiveId(conversationId);
    }

    let assistantText: string;

    try {
      if (requestMessages.length === 0) {
        assistantText = ATTACHMENTS_NOT_SUPPORTED;
      } else {
        const result = await askCatline({
          agentId: requestAgentId,
          messages: requestMessages,
        });

        if (result.ok) {
          assistantText = result.reply;
        } else if (result.code === 'RATE_LIMITED') {
          assistantText = rateLimitMessage(
            result.message,
            result.retryAfterSeconds,
          );
        } else {
          assistantText = result.message;
        }
      }
    } catch {
      assistantText = [
        'Catline is unavailable right now.',
        'Check your connection and try again.',
      ].join(' ');
    }

    const assistantMessage: CatlineStoredMessage = {
      id: createId(),
      role: 'assistant',
      text: assistantText,
    };
    const finishedAt = Date.now();

    updateConversations((current) => {
      const target = current.find((item) => item.id === conversationId);

      if (!target) {
        return current;
      }

      const updated: CatlineConversation = {
        ...target,
        updatedAt: finishedAt,
        messages: [
          ...target.messages,
          assistantMessage,
        ],
      };

      return [
        updated,
        ...current.filter((item) => item.id !== conversationId),
      ];
    });

    sendingRef.current = false;
    setIsSending(false);
  }

  function handleClear() {
    if (!activeConversation) {
      return;
    }

    persist(
      conversations.filter(
        (conversation) => conversation.id !== activeConversation.id,
      ),
    );
    setActiveId(null);
  }

  function handleNewChat() {
    setActiveId(null);
    setSidebarOpen(false);
  }

  function handleSelect(conversationId: string) {
    const conversation = conversations.find(
      (item) => item.id === conversationId,
    );

    setActiveId(conversationId);

    if (conversation) {
      setAgentId(toAssistantAgentId(conversation.agentId));
    }

    setSidebarOpen(false);
  }

  function handleAgentChange(nextId: string) {
    const normalizedId = toAssistantAgentId(nextId);

    setAgentId(normalizedId);

    if (activeConversation) {
      persist(conversations.map((conversation) =>
        conversation.id === activeConversation.id
          ? {
            ...conversation,
            agentId: normalizedId,
          }
          : conversation));
    }
  }

  function handleRename(conversationId: string, title: string) {
    persist(conversations.map((conversation) =>
      conversation.id === conversationId
        ? {
          ...conversation,
          title,
        }
        : conversation));
  }

  function handleDelete(conversationId: string) {
    persist(
      conversations.filter(
        (conversation) => conversation.id !== conversationId,
      ),
    );

    if (activeId === conversationId) {
      setActiveId(null);
    }
  }

  return (
    <>
      <button
        aria-expanded={sidebarOpen}
        aria-label="Open Catline menu"
        className="catline-sidebar-toggle"
        onClick={() => setSidebarOpen(true)}
        type="button"
      >
        <Menu aria-hidden="true" />
      </button>
      <div className="catline-workspace">
        <CatlineSidebar
          activeId={activeId}
          agentId={agentId}
          conversations={conversations}
          onAgentChange={handleAgentChange}
          onClose={() => setSidebarOpen(false)}
          onDelete={handleDelete}
          onNewChat={handleNewChat}
          onRename={handleRename}
          onSelect={handleSelect}
          open={sidebarOpen}
          userName={userName}
        />
        <div className="catline-main">
          <CatlineChat
            agentName={getAgentName(agentId)}
            isSending={isSending}
            messages={activeConversation?.messages ?? []}
            onClear={handleClear}
            onSend={handleSend}
            suggestions={getAgentSuggestions(agentId)}
          />
        </div>
      </div>
    </>
  );
}
