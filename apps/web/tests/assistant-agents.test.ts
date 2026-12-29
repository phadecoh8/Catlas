import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  CATLINE_AGENTS,
  getAgentName,
  getAgentSuggestions,
  toAssistantAgentId,
} from '@/components/assistant/catline-agents';

describe('Catline agents', () => {
  it('offers customer service and general assistant agents', () => {
    expect(CATLINE_AGENTS).toEqual([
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
    ]);
  });

  it('maps old stored agent ids to customer service', () => {
    expect(toAssistantAgentId('assistant')).toBe('customer-service');
    expect(toAssistantAgentId('learn')).toBe('customer-service');
    expect(toAssistantAgentId('support')).toBe('customer-service');
    expect(toAssistantAgentId('general')).toBe('general');
    expect(toAssistantAgentId('unknown')).toBe('customer-service');
  });

  it('resolves agent names and suggested prompts', () => {
    expect(getAgentName('customer-service')).toBe('Customer service');
    expect(getAgentName('general')).toBe('General assistant');
    expect(getAgentName('support')).toBe('Customer service');
    expect(getAgentSuggestions('customer-service')).toContain(
      'What is Catlas?',
    );
    expect(getAgentSuggestions('general')).toContain(
      'What is the capital of Nigeria?',
    );
  });
});
