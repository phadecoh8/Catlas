import type {
  AssistantAgentId,
} from '@/lib/assistant/types';

export type CatlineAgent = {
  id: AssistantAgentId;
  name: string;
  description: string;
};

export const CATLINE_AGENTS: CatlineAgent[] = [
  {
    id: 'customer-service',
    name: 'Customer service',
    description: 'Answers questions about Catlas',
  },
  {
    id: 'general',
    name: 'General assistant',
    description: 'Answers any other question',
  },
];

const LEGACY_AGENT_IDS: Record<string, AssistantAgentId> = {
  assistant: 'customer-service',
  learn: 'customer-service',
  support: 'customer-service',
};

const AGENT_SUGGESTIONS: Record<AssistantAgentId, string[]> = {
  'customer-service': [
    'What is Catlas?',
    'How do I find a building or office?',
    'I forgot my password. What do I do?',
  ],
  general: [
    'Explain photosynthesis in simple terms',
    'What is the capital of Nigeria?',
    'Help me draft a short study plan',
  ],
};

export function getAgentName(agentId: string): string {
  const id = toAssistantAgentId(agentId);

  return (
    CATLINE_AGENTS.find((agent) => agent.id === id)?.name
    ?? 'Customer service'
  );
}

export function toAssistantAgentId(agentId: string): AssistantAgentId {
  const known = CATLINE_AGENTS.find((agent) => agent.id === agentId);

  if (known) {
    return known.id;
  }

  return LEGACY_AGENT_IDS[agentId] ?? 'customer-service';
}

export function getAgentSuggestions(agentId: string): string[] {
  return AGENT_SUGGESTIONS[toAssistantAgentId(agentId)];
}
