import type { SystemId, SystemInfo } from './types'

/**
 * The four systems from the project plan. Kept in one place so the selector,
 * the comparison view and the review harness all name them identically.
 */
export const SYSTEM_INFO: Record<SystemId, SystemInfo> = {
  B0: {
    id: 'B0',
    name: 'Zero-shot LLM',
    summary: 'Free-text answer from the transcript, no knowledge base, no retrieval.',
    output: 'Level only',
    model_version: 'b0-zeroshot-1.2',
    available: true,
  },
  B1: {
    id: 'B1',
    name: 'TF-IDF + SVM',
    summary: 'Classical text baseline over the transcript. Proves the easy cases are easy.',
    output: 'Level only',
    model_version: 'b1-tfidf-svm-0.9',
    available: true,
  },
  B2: {
    id: 'B2',
    name: 'Retrieval only',
    summary: 'Returns the level of the single best-matching KB rule, with no reasoning over it.',
    output: 'Level + rule ID',
    model_version: 'b2-bm25-embed-0.6',
    available: true,
  },
  B3: {
    id: 'B3',
    name: 'Retrieval + citation + abstention',
    summary:
      'Retrieves rules, reasons over them, checks the citation, calibrates confidence and hands off when the expected cost is too high.',
    output: 'Level + rule ID + confidence, or hand-off',
    model_version: 'b3-rag-cite-0.4.2',
    available: true,
  },
}

export const SYSTEM_ORDER: SystemId[] = ['B0', 'B1', 'B2', 'B3']
