import {
  readFile,
} from 'node:fs/promises';
import path from 'node:path';
import type {
  AssistantAgentId,
} from './types';

const KNOWLEDGE_FILES: Record<AssistantAgentId, string[]> = {
  'customer-service': [
    'about-catlas.md',
    'how-to-use.md',
    'faq.md',
  ],
  general: [],
};

const KNOWLEDGE_DIR_CANDIDATES = [
  path.join(
    process.cwd(),
    '..',
    'api',
    'src',
    'modules',
    'assistant',
    'knowledge',
  ),
  path.join(
    process.cwd(),
    'apps',
    'api',
    'src',
    'modules',
    'assistant',
    'knowledge',
  ),
];

const fileCache = new Map<string, string>();
let knowledgeDirPromise: Promise<string | null> | null = null;

export type FaqEntry = {
  question: string;
  answer: string;
};

const STOP_WORDS = new Set([
  'a',
  'about',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'can',
  'do',
  'does',
  'for',
  'from',
  'how',
  'i',
  'in',
  'is',
  'it',
  'me',
  'my',
  'of',
  'on',
  'or',
  'please',
  'that',
  'the',
  'this',
  'to',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'will',
  'with',
  'you',
  'your',
]);

async function findKnowledgeDir(): Promise<string | null> {
  if (!knowledgeDirPromise) {
    knowledgeDirPromise = (async () => {
      for (const candidate of KNOWLEDGE_DIR_CANDIDATES) {
        try {
          await readFile(
            path.join(/*turbopackIgnore: true*/ candidate, 'faq.md'),
            'utf8',
          );
          return candidate;
        } catch {
          // Try the next candidate.
        }
      }

      return null;
    })();
  }

  return knowledgeDirPromise;
}

export async function loadKnowledgeFile(fileName: string): Promise<string> {
  const cached = fileCache.get(fileName);

  if (cached !== undefined) {
    return cached;
  }

  const directory = await findKnowledgeDir();

  if (!directory) {
    fileCache.set(fileName, '');
    return '';
  }

  try {
    const content = await readFile(
      path.join(/*turbopackIgnore: true*/ directory, fileName),
      'utf8',
    );

    fileCache.set(fileName, content);
    return content;
  } catch {
    fileCache.set(fileName, '');
    return '';
  }
}

export async function loadAgentKnowledge(
  agentId: AssistantAgentId,
): Promise<string> {
  const files = KNOWLEDGE_FILES[agentId];
  const parts = await Promise.all(files.map((fileName) => {
    return loadKnowledgeFile(fileName);
  }));

  return parts
    .filter((part) => part.trim().length > 0)
    .join('\n\n---\n\n');
}

export function parseFaqEntries(markdown: string): FaqEntry[] {
  const entries: FaqEntry[] = [];
  const lines = markdown.split(/\r?\n/);
  let question = '';
  let answerLines: string[] = [];

  function commitEntry() {
    if (!question) {
      return;
    }

    const answer = answerLines.join('\n')
      .trim();

    if (answer) {
      entries.push({
        question,
        answer,
      });
    }

    question = '';
    answerLines = [];
  }

  for (const line of lines) {
    if (line.startsWith('### ')) {
      commitEntry();
      question = line.slice(4)
        .trim();
      continue;
    }

    if (line.startsWith('## ')) {
      commitEntry();
      continue;
    }

    if (question) {
      answerLines.push(line);
    }
  }

  commitEntry();

  return entries;
}

function tokenize(text: string): string[] {
  return text.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => {
      return token.length > 1 && !STOP_WORDS.has(token);
    });
}

export function findFaqAnswer(
  faqMarkdown: string,
  query: string,
): string | null {
  const queryTokens = tokenize(query);

  if (queryTokens.length === 0) {
    return null;
  }

  let bestScore = 0;
  let bestAnswer: string | null = null;

  for (const entry of parseFaqEntries(faqMarkdown)) {
    const questionTokens = new Set(tokenize(entry.question));
    const answerTokens = new Set(tokenize(entry.answer));
    let score = 0;

    for (const token of new Set(queryTokens)) {
      if (questionTokens.has(token)) {
        score += 3;
        continue;
      }

      if (answerTokens.has(token)) {
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestAnswer = entry.answer;
    }
  }

  return bestScore >= 2
    ? bestAnswer
    : null;
}
