import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEARNING_MODES,
  RESPONSE_DEPTHS,
  buildContextWindow,
  classifyAttachment,
  computeStudyStats,
  cycleResponseDepth,
  deriveNotebookTitle,
  extractCodeArtifacts,
  formatFileSize,
  formatMessageTime,
  formatPomodoroTime,
  inferNotebookSubject,
  shouldShowScrollToBottom,
  stripAndParseMetaBlocks,
} from './studyLogic';
import type { StudyMessage, StudyNotebook } from '../types/study';

test('LEARNING_MODES and RESPONSE_DEPTHS include all required study modes and depth levels', () => {
  const ids = LEARNING_MODES.map((m) => m.id);
  assert.ok(ids.includes('mentor'));
  assert.ok(ids.includes('socratic'));
  assert.ok(ids.includes('conversation'));
  assert.ok(ids.includes('feynman'));
  assert.ok(ids.includes('code'));
  assert.ok(ids.includes('practice'));
  assert.ok(ids.includes('summary'));

  assert.deepEqual(
    RESPONSE_DEPTHS.map((d) => d.id),
    ['essencial', 'equilibrado', 'aprofundado']
  );
});

test('classifyAttachment identifies PDFs, code, images, audio, and spreadsheets', () => {
  assert.equal(classifyAttachment('application/pdf', 'calculus.pdf'), 'pdf');
  assert.equal(classifyAttachment('', 'algorithm.py'), 'code');
  assert.equal(classifyAttachment('image/png', 'diagram.png'), 'image');
  assert.equal(classifyAttachment('audio/mpeg', 'lecture.mp3'), 'audio');
  assert.equal(classifyAttachment('text/csv', 'dataset.csv'), 'spreadsheet');
  assert.equal(classifyAttachment('text/plain', 'notes.md'), 'text');
});

test('formatFileSize and formatPomodoroTime format values cleanly', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(3 * 1024 * 1024), '3.0 MB');

  assert.equal(formatPomodoroTime(1500), '25:00');
  assert.equal(formatPomodoroTime(65), '01:05');
  assert.equal(formatPomodoroTime(-5), '00:00');
});

test('formatMessageTime, shouldShowScrollToBottom, and cycleResponseDepth behave deterministically', () => {
  assert.equal(formatMessageTime(0), '');
  assert.equal(formatMessageTime(NaN), '');
  assert.match(formatMessageTime(new Date('2026-12-03T14:05:00').getTime()), /^\d{2}:\d{2}$/);

  assert.equal(shouldShowScrollToBottom(1000, 500, 500, 160), false);
  assert.equal(shouldShowScrollToBottom(1200, 900, 200, 160), false);
  assert.equal(shouldShowScrollToBottom(2000, 800, 600, 160), true);

  assert.equal(cycleResponseDepth('essencial'), 'equilibrado');
  assert.equal(cycleResponseDepth('equilibrado'), 'aprofundado');
  assert.equal(cycleResponseDepth('aprofundado'), 'essencial');
});

test('extractCodeArtifacts detects previewable HTML, SVG, and JS blocks', () => {
  const md = [
    'Veja o exemplo:',
    '```svg\n<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" /></svg>\n```',
    'E o script JS:',
    '```js\nconsole.log(2 + 2);\n```',
    'E o script Python:',
    '```python\nprint("hello")\n```',
  ].join('\n');

  const artifacts = extractCodeArtifacts(md, 'm1');
  assert.equal(artifacts.length, 3);
  assert.equal(artifacts[0].isPreviewable, true);
  assert.equal(artifacts[0].language, 'svg');
  assert.equal(artifacts[1].isPreviewable, true);
  assert.equal(artifacts[1].language, 'js');
  assert.equal(artifacts[2].isPreviewable, false);
  assert.equal(artifacts[2].language, 'python');
});

test('stripAndParseMetaBlocks extracts visual search queries and next steps cleanly', () => {
  const raw = `A fotossíntese converte luz em energia química.\n\n[[RECURSOS_VISUAIS: youtube="fotossíntese explicação simples" | imagem="chloroplast photosynthesis diagram"]]\n[[PROXIMOS_PASSOS: Fazer quiz rápido | Comparar com respiração celular | Ver equação balanceada]]`;

  const parsed = stripAndParseMetaBlocks(raw);
  assert.equal(parsed.cleanText, 'A fotossíntese converte luz em energia química.');
  assert.equal(parsed.youtubeQuery, 'fotossíntese explicação simples');
  assert.equal(parsed.imageQuery, 'chloroplast photosynthesis diagram');
  assert.deepEqual(parsed.suggestions, [
    'Fazer quiz rápido',
    'Comparar com respiração celular',
    'Ver equação balanceada',
  ]);
});

test('buildContextWindow compacts long histories and preserves notebook notes context', () => {
  const messages: StudyMessage[] = Array.from({ length: 20 }, (_, i) => ({
    id: `m-${i}`,
    role: i % 2 === 0 ? 'user' : 'assistant',
    content: `Mensagem número ${i}`,
    createdAt: i * 1000,
  }));

  const windowed = buildContextWindow(messages, 6, 'Focar em exemplos de Física.');
  assert.equal(windowed.length, 8);
  assert.match(windowed[0].text, /Anotações pessoais/);
  assert.match(windowed[1].text, /Resumo automático/);
  assert.equal(windowed[7].text, 'Mensagem número 19');
});

test('inferNotebookSubject classifies common subjects cleanly', () => {
  assert.equal(inferNotebookSubject('Como funciona busca em largura BFS em grafos?'), 'Engenharia & Código');
  assert.equal(inferNotebookSubject('Explique derivadas e integrais no cálculo'), 'Matemática');
  assert.equal(inferNotebookSubject('Qual o papel dos cloroplastos na fotossíntese?'), 'Biologia');
  assert.equal(inferNotebookSubject('Tema qualquer', 'code'), 'Engenharia & Código');
});

test('deriveNotebookTitle and computeStudyStats return deterministic metrics including quiz accuracy, flashcards, and focus minutes', () => {
  assert.equal(deriveNotebookTitle('   Explique integrais por partes passo a passo  '), 'Explique integrais por partes passo a passo');
  assert.equal(deriveNotebookTitle('', [{ name: 'apostila.pdf' }]), 'Estudo: apostila.pdf');

  const nowMs = new Date('2026-12-03T12:00:00Z').getTime();

  const notebooks: StudyNotebook[] = [
    {
      id: 'nb1',
      title: 'Física Quântica',
      subject: 'Física',
      mode: 'feynman',
      createdAt: nowMs - 3600_000,
      updatedAt: nowMs,
      notes: '',
      watchedVideoIds: ['v1', 'v2'],
      completedQuizIds: ['q1', 'q2'],
      focusMinutes: 50,
      messages: [
        {
          id: 'u1',
          role: 'user',
          content: 'O que é dualidade onda-partícula?',
          createdAt: nowMs - 1000,
          attachments: [{ id: 'a1', name: 'cap1.pdf', mimeType: 'application/pdf', size: 1000, kind: 'pdf' }],
        },
        {
          id: 'a1',
          role: 'assistant',
          content: 'Explicação...',
          createdAt: nowMs,
          quiz: [
            { id: 'q1', question: 'P1', options: ['A', 'B', 'C', 'D'], correctIndex: 1, explanation: 'E1' },
            { id: 'q2', question: 'P2', options: ['A', 'B', 'C', 'D'], correctIndex: 0, explanation: 'E2' },
          ],
          quizAnswers: { q1: 1, q2: 2 },
          flashcards: [
            { id: 'f1', front: 'F1', back: 'B1' },
            { id: 'f2', front: 'F2', back: 'B2' },
          ],
          flashcardRatings: { f1: 'easy', f2: 'hard' },
        },
      ],
    },
    {
      id: 'nb2',
      title: 'Bate-papo de História',
      subject: 'História',
      mode: 'conversation',
      createdAt: nowMs - 86400_000,
      updatedAt: nowMs - 86400_000,
      notes: '',
      watchedVideoIds: [],
      completedQuizIds: [],
      messages: [],
    },
  ];

  const stats = computeStudyStats(notebooks, nowMs);
  assert.equal(stats.totalNotebooks, 2);
  assert.equal(stats.totalQuestions, 1);
  assert.equal(stats.totalMaterials, 1);
  assert.equal(stats.totalVideosWatched, 2);
  assert.equal(stats.totalQuizzesCompleted, 2);
  assert.equal(stats.quizAnsweredCount, 2);
  assert.equal(stats.quizCorrectCount, 1);
  assert.equal(stats.quizAccuracyPercent, 50);
  assert.equal(stats.totalFlashcards, 2);
  assert.equal(stats.masteredFlashcards, 1);
  assert.equal(stats.totalFocusMinutes, 50);
  assert.equal(stats.dailyActivity.length, 7);
  assert.equal(stats.dailyActivity[6].interactions, 2);
  assert.equal(stats.modeBreakdown.feynman, 1);
  assert.equal(stats.modeBreakdown.conversation, 1);
});
