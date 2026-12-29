// @vitest-environment node
import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  findFaqAnswer,
  loadAgentKnowledge,
  loadKnowledgeFile,
  parseFaqEntries,
} from '@/lib/assistant/knowledge';

describe('assistant knowledge loading', () => {
  it('loads the full knowledge base for the customer service agent', async () => {
    const knowledge = await loadAgentKnowledge('customer-service');

    expect(knowledge.startsWith('# About Catlas')).toBe(true);
    expect(knowledge).toContain('\n# How to use Catlas');
    expect(knowledge).toContain('\n# Customer service FAQ');
  });

  it('loads no Catlas knowledge for the general assistant', async () => {
    const knowledge = await loadAgentKnowledge('general');

    expect(knowledge).toBe('');
  });

  it('returns an empty string for a missing knowledge file', async () => {
    const content = await loadKnowledgeFile('does-not-exist.md');

    expect(content).toBe('');
  });

  it('parses FAQ entries from markdown headings', () => {
    const entries = parseFaqEntries([
      '# FAQ',
      '',
      '## Section',
      '',
      '### First question?',
      '',
      'First answer.',
      '',
      '### Second question?',
      '',
      'Second answer.',
    ].join('\n'));

    expect(entries).toEqual([
      {
        question: 'First question?',
        answer: 'First answer.',
      },
      {
        question: 'Second question?',
        answer: 'Second answer.',
      },
    ]);
  });

  it('finds a matching FAQ answer and ignores unrelated text', async () => {
    const faq = await loadKnowledgeFile('faq.md');
    const match = findFaqAnswer(
      faq,
      'How do I create a student account?',
    );

    expect(match).toContain('Open the sign-up page');
    expect(
      findFaqAnswer(faq, 'zxqvbn plugh nonsense words'),
    ).toBeNull();
  });
});
