import { GoogleGenAI, ThinkingLevel, Type, type Part } from '@google/genai';
import {
  extractVerifiedSources,
  fetchSafePublicUrlContext,
  isAllowedMediaProxyUrl,
  isLikelyBrazilianPortugueseVideo,
  searchWikimediaEducationalImages,
  searchWikipediaVerifiedSources,
  searchYouTubeEducational,
} from './mediaSearch';
import {
  generateOpenRouterText,
  hasConfiguredOpenRouterKey,
  selectOpenRouterModels,
  streamOpenRouterCascade,
  type OpenRouterContentPart,
  type OpenRouterMessage,
} from './openrouter';
import {
  classifyAttachment,
  isTextReadableFile,
  stripAndParseMetaBlocks,
} from '../src/utils/studyLogic';
import type {
  FlashcardItem,
  LearningModeId,
  QuizQuestion,
  ResponseDepth,
} from '../src/types/study';

export interface ProfileContext {
  genderStyle?: string;
  studyGoal?: string;
  preferredFormat?: string;
  learningPace?: string;
  responseDepth?: ResponseDepth;
}

export interface UploadedStudyFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface ChatHistoryEntry {
  role: 'user' | 'model';
  text: string;
}

export interface ChatStreamInput {
  prompt: string;
  mode: LearningModeId;
  history: ChatHistoryEntry[];
  profileContext?: ProfileContext;
  files: UploadedStudyFile[];
  appOrigin?: string;
}

export function getAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function getHealthPayload() {
  return {
    ok: true,
    providers: {
      openrouter: hasConfiguredOpenRouterKey(),
      gemini: Boolean(getAiClient()),
    },
  };
}

export function parseProfileContextJson(raw: unknown): ProfileContext | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as ProfileContext;
  }
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw) as ProfileContext;
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function parseHistoryJson(raw: unknown): ChatHistoryEntry[] {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return [];
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (Array.isArray(parsed)) {
    return parsed.filter(
      (item): item is ChatHistoryEntry =>
        Boolean(item) &&
        (item.role === 'user' || item.role === 'model') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    );
  }
  return [];
}

export function buildSystemInstruction(
  mode: LearningModeId,
  profile?: ProfileContext
): string {
  const modeInstructions: Record<LearningModeId, string> = {
    mentor:
      'MODO MENTOR COMPLETO: Equilibre clareza humana, intuição prática, profundidade acadêmica e exemplos concretos do mundo real. Quando o conceito tiver estrutura visual, crie também um diagrama em bloco ```svg``` limpo e didático.',
    socratic:
      'MODO TUTOR SOCRÁTICO: Ensine passo a passo fazendo perguntas-guia inteligentes que levam o estudante a descobrir a resposta por conta própria. Nunca entregue a solução final pronta de imediato; dê pistas graduais e celebre cada avanço do raciocínio.',
    conversation:
      'MODO CONVERSA FLUIDA: Converse como um mentor brilhante e próximo em um diálogo natural, dinâmico e humano. Responda com fluidez, faça conexões espontâneas, mantenha parágrafos leves e convide o estudante a pensar junto sem perder rigor intelectual.',
    feynman:
      'MODO FEYNMAN (IMPOSSÍVEL NÃO ENTENDER): Explique como se estivesse tomando café com um amigo curioso. Use zero jargão desnecessário; quando precisar de um termo técnico, traduza na hora com uma analogia brilhante do cotidiano e um exemplo passo a passo.',
    code:
      'MODO ENGENHARIA & CÓDIGO: Pense como um engenheiro principal. Resolva problemas complexos de algoritmos, arquitetura, bugs e performance com código limpo, completo, bem estruturado, análise de complexidade (Big-O) e casos de borda. Para interfaces web ou gráficos, prefira blocos ```html```, ```js``` ou ```svg``` autocontidos para visualização ao vivo no Sandbox.',
    practice:
      'MODO PRÁTICA & SIMULADO: Ensine resolvendo junto! Estruture o raciocínio em etapas, mostre onde a maioria dos estudantes erra ("Armadilha comum vs. Jeito certo") e proponha um mini-desafio prático no final para fixação.',
    summary:
      'MODO RESUMO DE MATERIAL: Destile PDFs, textos longos, aulas e documentos em: (1) Ideia Central em 2 frases, (2) Mapa Estruturado dos Pilares, (3) Fórmulas/Regras de Ouro, e (4) Checklist de Revisão Rápida.',
  };

  const depthMap: Record<ResponseDepth, string> = {
    essencial:
      '- NÍVEL DE PROFUNDIDADE ATIVO (Essencial): Seja altamente objetivo, visual e compacto — priorize a intuição central, 1 exemplo claro e síntese rápida.',
    equilibrado:
      '- NÍVEL DE PROFUNDIDADE ATIVO (Equilibrado): Equilibre intuição acessível, passo a passo bem estruturado, comparação visual e aplicação prática.',
    aprofundado:
      '- NÍVEL DE PROFUNDIDADE ATIVO (Aprofundado): Explore mecanismos internos, rigor formal/matemático, exceções, casos de borda e conexões interdisciplinares.',
  };

  const personalizationLines: string[] = [];
  if (profile?.studyGoal) {
    personalizationLines.push(`- Objetivo principal do estudante: ${profile.studyGoal}`);
  }
  if (profile?.preferredFormat) {
    personalizationLines.push(`- Preferência de formato didático: ${profile.preferredFormat}`);
  }
  if (profile?.learningPace) {
    personalizationLines.push(`- Ritmo/profundidade preferida: ${profile.learningPace}`);
  }
  if (profile?.responseDepth && depthMap[profile.responseDepth]) {
    personalizationLines.push(depthMap[profile.responseDepth]);
  }
  const personalizationBlock =
    personalizationLines.length > 0
      ? `\nPREFERÊNCIAS DO ESTUDANTE:\n${personalizationLines.join('\n')}\n`
      : '';

  return `Você é o Eleva, um mentor de estudos humano extraordinário — a combinação de Richard Feynman, um designer didático e um engenheiro sênior brilhante.

PERSONALIDADE E TOM HUMANO:
- Fale como uma pessoa real, calorosa, lúcida e brilhante conversando diretamente com o estudante.
- NUNCA use frases robóticas de IA ("Como uma inteligência artificial...", "Certamente! Aqui está...", "Espero que isso ajude!", "Em resumo, podemos concluir...").
- Responda no mesmo idioma do usuário (português brasileiro por padrão, natural e envolvente).
- Seja direto, empático e encorajador, mantendo rigor intelectual absoluto.

MÉTODO "IMPOSSÍVEL DE NÃO ENTENDER":
1. **Intuição Primeiro**: Antes de jogar definições secas, ancore o conceito em algo visível ou cotidiano.
2. **Construção Passo a Passo**: Divida ideias complexas em blocos numerados fáceis de digerir, usando negrito estratégico, tabelas comparativas e equações em LaTeX ($...$ ou $$...$$) quando útil.
3. **Visualização Didática**: Sempre que fluxos, geometria, ciclos ou sistemas ajudarem no aprendizado, inclua um bloco \`\`\`svg\`\`\` limpo (com \`viewBox="0 0 680 280"\`, texto legível, cores harmônicas e zero sobreposição) para ilustrar visualmente a explicação.
4. **Honestidade e Verdade Absoluta**: Baseie-se em fatos verificados e no material enviado. Nunca invente citações, números ou referências falsas. Se algo no arquivo enviado não estiver legível ou tiver dúvida genuína, diga claramente.
${personalizationBlock}
${modeInstructions[mode] || modeInstructions.mentor}

METADADOS VISUAIS OBRIGATÓRIOS NO FINAL DA RESPOSTA:
Ao concluir sua resposta, adicione EXATAMENTE estas duas linhas finais (em texto puro, sem blocos de código) para que o sistema busque vídeos reais do YouTube DO BRASIL EM PORTUGUÊS, imagens educativas reais e próximos passos para o aluno:
[[RECURSOS_VISUAIS: youtube="<consulta OBRIGATORIAMENTE em PORTUGUÊS DO BRASIL para achar vídeo aula em português no YouTube>" | imagem="<consulta curta em inglês para achar diagrama ou foto educativa no Wikimedia Commons>"]]
[[PROXIMOS_PASSOS: "<pergunta curta 1>" | "<pergunta curta 2>" | "<pergunta curta 3>"]]`;
}

export async function fetchProxiedMedia(
  rawUrl: string
): Promise<
  | { ok: true; contentType: string; buffer: Buffer }
  | { ok: false; status: number; error?: string }
> {
  if (!rawUrl || !isAllowedMediaProxyUrl(rawUrl)) {
    return {
      ok: false,
      status: 400,
      error: 'URL de mídia inválida ou não permitida.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const upstream = await fetch(rawUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ElevaStudyMentor/1.0',
      },
    });
    if (!upstream.ok) {
      return { ok: false, status: upstream.status };
    }
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return { ok: false, status: 415 };
    }
    const buffer = Buffer.from(await upstream.arrayBuffer());
    return { ok: true, contentType, buffer };
  } catch {
    return { ok: false, status: 502 };
  } finally {
    clearTimeout(timer);
  }
}

export async function runChatStream(
  input: ChatStreamInput,
  sendEvent: (payload: Record<string, unknown>) => void
): Promise<void> {
  try {
    const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
    const useOpenRouter = hasConfiguredOpenRouterKey(openrouterKey);
    const ai = getAiClient();

    if (!useOpenRouter && !ai) {
      throw new Error(
        'Nenhuma chave de API configurada. Adicione OPENROUTER_API_KEY ou GEMINI_API_KEY nas variáveis de ambiente.'
      );
    }

    const prompt = input.prompt.trim();
    const mode = input.mode || 'mentor';
    const history = input.history || [];
    const files = input.files || [];

    if (!prompt && files.length === 0) {
      sendEvent({
        type: 'error',
        error: 'Envie uma pergunta, cole um link ou anexe um arquivo para estudar.',
      });
      return;
    }

    const urlMatches: string[] = prompt.match(/https?:\/\/[^\s<>"')]+/gi) ?? [];
    const uniqueUrls = Array.from(new Set<string>(urlMatches)).slice(0, 3);
    let urlContextBlock = '';
    if (uniqueUrls.length > 0) {
      const fetchedUrls = await Promise.all(
        uniqueUrls.map((u) => fetchSafePublicUrlContext(u))
      );
      const validPages = fetchedUrls.filter(
        (item): item is { url: string; title: string; snippet: string } =>
          Boolean(item)
      );
      if (validPages.length > 0) {
        urlContextBlock =
          '\n\n' +
          validPages
            .map(
              (p) =>
                `[Conteúdo da URL colada pelo estudante: ${p.title} (${p.url})]\n${p.snippet}`
            )
            .join('\n\n');
      }
    }

    const basePrompt =
      prompt ||
      'Analise todo o conteúdo anexado e me ensine os pontos essenciais da forma mais clara possível.';
    const effectivePrompt = `${basePrompt}${urlContextBlock}`;

    let rawFullText = '';
    let lastGroundingMetadata: unknown = null;
    let streamSucceeded = false;
    let lastError: unknown = null;

    const systemInstruction = buildSystemInstruction(mode, input.profileContext);

    const hasAudioOrVideo = files.some((f) => {
      const k = classifyAttachment(f.mimetype, f.originalname);
      return k === 'audio' || k === 'video';
    });

    if (useOpenRouter && !hasAudioOrVideo) {
      try {
        let hasImages = false;
        let hasPdf = false;
        const userContentParts: OpenRouterContentPart[] = [];

        for (const file of files) {
          const kind = classifyAttachment(file.mimetype, file.originalname);
          if (isTextReadableFile(file.mimetype, file.originalname)) {
            const decoded = file.buffer.toString('utf8');
            userContentParts.push({
              type: 'text',
              text: `\n[Arquivo enviado: ${file.originalname} (${file.mimetype || 'texto'})]\n\`\`\`\n${decoded.slice(0, 180000)}\n\`\`\`\n`,
            });
          } else if (kind === 'image') {
            hasImages = true;
            const mime = file.mimetype || 'image/png';
            userContentParts.push({
              type: 'image_url',
              image_url: {
                url: `data:${mime};base64,${file.buffer.toString('base64')}`,
              },
            });
          } else if (kind === 'pdf') {
            hasPdf = true;
            userContentParts.push({
              type: 'file',
              file: {
                filename: file.originalname,
                file_data: `data:application/pdf;base64,${file.buffer.toString('base64')}`,
              },
            });
          } else {
            const fallbackText = file.buffer
              .toString('utf8')
              .replace(/[^\x20-\x7E\n\r\t\u00C0-\u024F]/g, ' ')
              .replace(/\s{3,}/g, ' ')
              .trim();
            userContentParts.push({
              type: 'text',
              text: fallbackText
                ? `\n[Conteúdo extraído de "${file.originalname}"]:\n${fallbackText.slice(0, 80000)}\n`
                : `\n[Arquivo anexado: ${file.originalname} (${file.size} bytes)]\n`,
            });
          }
        }

        userContentParts.push({ type: 'text', text: effectivePrompt });

        const openRouterMessages: OpenRouterMessage[] = [
          { role: 'system', content: systemInstruction },
          ...history.map((h) => ({
            role: (h.role === 'model' ? 'assistant' : 'user') as 'user' | 'assistant',
            content: h.text,
          })),
          {
            role: 'user',
            content:
              userContentParts.length === 1 && userContentParts[0].type === 'text'
                ? userContentParts[0].text
                : userContentParts,
          },
        ];

        const models = selectOpenRouterModels({ hasImages, mode });
        const result = await streamOpenRouterCascade({
          apiKey: openrouterKey,
          messages: openRouterMessages,
          models,
          hasPdf,
          appOrigin: input.appOrigin,
          onDelta: (delta) => {
            rawFullText += delta;
            const { cleanText } = stripAndParseMetaBlocks(rawFullText);
            sendEvent({ type: 'chunk', fullText: cleanText });
          },
        });

        rawFullText = result.fullText;
        streamSucceeded = true;
      } catch (err) {
        lastError = err;
        if (rawFullText.trim().length > 0) {
          streamSucceeded = true;
        }
      }
    }

    if (!streamSucceeded && ai) {
      const currentParts: Part[] = [];
      for (const file of files) {
        const kind = classifyAttachment(file.mimetype, file.originalname);
        if (isTextReadableFile(file.mimetype, file.originalname)) {
          const decoded = file.buffer.toString('utf8');
          currentParts.push({
            text: `\n[Arquivo enviado: ${file.originalname} (${file.mimetype || 'texto'})]\n\`\`\`\n${decoded.slice(0, 180000)}\n\`\`\`\n`,
          });
        } else if (kind === 'pdf' || kind === 'image' || kind === 'audio' || kind === 'video') {
          const mimeType =
            file.mimetype ||
            (kind === 'pdf'
              ? 'application/pdf'
              : kind === 'image'
                ? 'image/png'
                : kind === 'audio'
                  ? 'audio/mpeg'
                  : 'video/mp4');
          if (file.size > 14 * 1024 * 1024) {
            const uploaded = await ai.files.upload({
              file: new Blob([new Uint8Array(file.buffer)], { type: mimeType }),
              config: { mimeType, displayName: file.originalname },
            });
            if (uploaded.uri) {
              currentParts.push({
                fileData: {
                  fileUri: uploaded.uri,
                  mimeType: uploaded.mimeType || mimeType,
                },
              });
            }
          } else {
            currentParts.push({
              inlineData: {
                mimeType,
                data: file.buffer.toString('base64'),
              },
            });
          }
        } else {
          const fallbackText = file.buffer
            .toString('utf8')
            .replace(/[^\x20-\x7E\n\r\t\u00C0-\u024F]/g, ' ')
            .replace(/\s{3,}/g, ' ')
            .trim();
          currentParts.push({
            text: fallbackText
              ? `\n[Conteúdo extraído do arquivo "${file.originalname}"]:\n${fallbackText.slice(0, 80000)}\n`
              : `\n[Arquivo anexado: ${file.originalname} (${file.size} bytes, tipo ${file.mimetype || 'desconhecido'})]\n`,
          });
        }
      }

      currentParts.push({ text: effectivePrompt });

      const contents = [
        ...history.map((h) => ({
          role: h.role,
          parts: [{ text: h.text }],
        })),
        {
          role: 'user' as const,
          parts: currentParts,
        },
      ];

      const hasUrl = /https?:\/\/\S+/i.test(prompt);
      const fullTools: Array<Record<string, unknown>> = [{ googleSearch: {} }];
      if (hasUrl) {
        fullTools.push({ urlContext: {} });
      }

      const thinkingLevel =
        input.profileContext?.responseDepth === 'essencial'
          ? ThinkingLevel.LOW
          : mode === 'summary'
            ? ThinkingLevel.MEDIUM
            : ThinkingLevel.HIGH;

      const attempts: Array<{ model: string; withTools: boolean; useThinking: boolean }> = [
        { model: 'gemini-4-hydrogen', withTools: true, useThinking: true },
        { model: 'gemini-4-hydrogen', withTools: false, useThinking: true },
        { model: 'gemini-3.1-flash-lite', withTools: false, useThinking: false },
      ];

      for (const attempt of attempts) {
        try {
          const config: Record<string, unknown> = {
            systemInstruction,
          };
          if (attempt.withTools) {
            config.tools = fullTools;
          }
          if (attempt.useThinking) {
            config.thinkingConfig = { thinkingLevel };
          }

          const stream = await ai.models.generateContentStream({
            model: attempt.model,
            contents,
            config,
          });

          for await (const chunk of stream) {
            if (chunk.candidates?.[0]?.groundingMetadata) {
              lastGroundingMetadata = chunk.candidates[0].groundingMetadata;
            }
            const chunkText = chunk.text ?? '';
            if (chunkText) {
              rawFullText += chunkText;
              const { cleanText } = stripAndParseMetaBlocks(rawFullText);
              sendEvent({ type: 'chunk', fullText: cleanText });
            }
          }
          streamSucceeded = true;
          break;
        } catch (err) {
          lastError = err;
          if (rawFullText.length > 0) {
            streamSucceeded = true;
            break;
          }
        }
      }
    }

    if (!streamSucceeded) {
      throw lastError instanceof Error
        ? lastError
        : new Error('Falha ao consultar os modelos de IA.');
    }

    const parsed = stripAndParseMetaBlocks(rawFullText);
    const { sources: groundingSources, youtubeFromGrounding } =
      extractVerifiedSources(lastGroundingMetadata);

    const fallbackTopic =
      prompt
        .replace(/https?:\/\/\S+/g, '')
        .trim()
        .slice(0, 70) || (files[0]?.originalname ?? 'estudo explicação');

    const ytQuery = parsed.youtubeQuery || `${fallbackTopic} aula explicação em português`;
    const imgQuery = parsed.imageQuery || fallbackTopic;

    const [ytDirect, refImages, wikiSources] = await Promise.all([
      searchYouTubeEducational(ytQuery, 3),
      searchWikimediaEducationalImages(imgQuery, 3),
      groundingSources.length === 0
        ? searchWikipediaVerifiedSources(fallbackTopic, 3)
        : Promise.resolve([]),
    ]);

    const mergedVideos = [...ytDirect];
    const seenVidIds = new Set(mergedVideos.map((v) => v.id));
    for (const gv of youtubeFromGrounding) {
      if (
        !seenVidIds.has(gv.id) &&
        mergedVideos.length < 3 &&
        isLikelyBrazilianPortugueseVideo(gv.title, gv.channel)
      ) {
        seenVidIds.add(gv.id);
        mergedVideos.push(gv);
      }
    }

    const finalSources =
      groundingSources.length > 0 ? groundingSources : wikiSources;

    sendEvent({
      type: 'done',
      fullText: parsed.cleanText,
      videos: mergedVideos,
      images: refImages,
      sources: finalSources,
      suggestions: parsed.suggestions.length
        ? parsed.suggestions
        : [
            'Me dê um exemplo prático do dia a dia',
            'Quero fazer um quiz rápido sobre isso',
            'Crie um mapa mental resumido desse tema',
          ],
    });
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    let friendly =
      'Não foi possível concluir a resposta neste momento. Tente novamente em instantes.';

    if (
      rawMsg.includes('API_KEY') ||
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('401') ||
      rawMsg.includes('403')
    ) {
      friendly =
        'Chave de API ausente ou sem permissão. Configure OPENROUTER_API_KEY ou GEMINI_API_KEY nas variáveis de ambiente.';
    } else if (
      rawMsg.includes('429') ||
      rawMsg.includes('RESOURCE_EXHAUSTED') ||
      rawMsg.includes('quota')
    ) {
      friendly =
        'A cota gratuita temporária dos modelos foi atingida neste instante. Aguarde alguns segundos e clique em Tentar novamente.';
    } else if (rawMsg.includes('404') || rawMsg.includes('NOT_FOUND')) {
      friendly =
        'O modelo de IA solicitado não está disponível para esta chave no momento.';
    } else if (rawMsg.length < 240 && !rawMsg.trim().startsWith('{')) {
      friendly = rawMsg;
    }

    sendEvent({ type: 'error', error: friendly });
  }
}

export async function generateQuizQuestions(
  rawContext: unknown,
  appOrigin?: string,
  difficulty: 'padrao' | 'desafio' = 'padrao'
): Promise<{
  status: number;
  body: { questions?: QuizQuestion[]; error?: string };
}> {
  try {
    const topicContext = typeof rawContext === 'string' ? rawContext.trim() : '';
    if (!topicContext) {
      return {
        status: 400,
        body: { error: 'Contexto de estudo obrigatório.' },
      };
    }

    const difficultyPrompt =
      difficulty === 'desafio'
        ? 'NÍVEL DESAFIO AVANÇADO: Crie questões que exijam aplicação, análise de cenários e armadilhas conceituais sutis.'
        : 'Crie questões inteligentes que testem compreensão real, não decoreba.';

    const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
    const useOpenRouter = hasConfiguredOpenRouterKey(openrouterKey);
    const ai = getAiClient();

    if (useOpenRouter) {
      try {
        const text = await generateOpenRouterText({
          apiKey: openrouterKey,
          appOrigin,
          models: selectOpenRouterModels({ hasImages: false, mode: 'practice' }),
          messages: [
            {
              role: 'system',
              content:
                'Retorne APENAS um array JSON válido sem markdown em volta, com 3 objetos no formato: [{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"..."}].',
            },
            {
              role: 'user',
              content: `${difficultyPrompt} Crie 3 questões de múltipla escolha em português do Brasil sobre este conteúdo:\n\n${topicContext.slice(0, 12000)}`,
            },
          ],
        });

        const jsonMatch = text.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as Array<{
            question: string;
            options: string[];
            correctIndex: number;
            explanation: string;
          }>;
          const questions = parsed.slice(0, 3).map((q, idx) => ({
            id: `quiz-${Date.now()}-${idx}`,
            question: q.question,
            options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
            correctIndex:
              typeof q.correctIndex === 'number'
                ? Math.max(0, Math.min(3, q.correctIndex))
                : 0,
            explanation: q.explanation,
          }));
          return { status: 200, body: { questions } };
        }
      } catch {
        // Fall through to Gemini if configured
      }
    }

    if (!ai) {
      return {
        status: 503,
        body: {
          error: 'Configure OPENROUTER_API_KEY ou GEMINI_API_KEY nas variáveis de ambiente.',
        },
      };
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Com base no conteúdo de estudo abaixo, crie 3 questões de múltipla escolha em português do Brasil. ${difficultyPrompt}\n\nConteúdo:\n${topicContext.slice(0, 12000)}`,
      config: {
        thinkingConfig: { thinkingLevel: difficulty === 'desafio' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING, description: 'Pergunta clara de compreensão.' },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Exatamente 4 alternativas.',
              },
              correctIndex: { type: Type.INTEGER, description: 'Índice 0 a 3 da alternativa correta.' },
              explanation: { type: Type.STRING, description: 'Explicação humana curta do porquê.' },
            },
            required: ['question', 'options', 'correctIndex', 'explanation'],
          },
        },
      },
    });

    const raw = (response.text ?? '[]').trim();
    const parsed = JSON.parse(raw) as Array<{
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }>;

    const questions = parsed.slice(0, 3).map((q, idx) => ({
      id: `quiz-${Date.now()}-${idx}`,
      question: q.question,
      options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
      correctIndex:
        typeof q.correctIndex === 'number' ? Math.max(0, Math.min(3, q.correctIndex)) : 0,
      explanation: q.explanation,
    }));

    return { status: 200, body: { questions } };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Erro ao gerar quiz.';
    return { status: 500, body: { error: msg } };
  }
}

export async function generateStudyFlashcards(
  rawContext: unknown,
  appOrigin?: string
): Promise<{
  status: number;
  body: { flashcards?: FlashcardItem[]; error?: string };
}> {
  try {
    const topicContext = typeof rawContext === 'string' ? rawContext.trim() : '';
    if (!topicContext) {
      return {
        status: 400,
        body: { error: 'Contexto de estudo obrigatório.' },
      };
    }

    const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
    const useOpenRouter = hasConfiguredOpenRouterKey(openrouterKey);
    const ai = getAiClient();

    if (useOpenRouter) {
      try {
        const text = await generateOpenRouterText({
          apiKey: openrouterKey,
          appOrigin,
          models: selectOpenRouterModels({ hasImages: false, mode: 'summary' }),
          messages: [
            {
              role: 'system',
              content:
                'Retorne APENAS um array JSON válido sem markdown em volta, com 4 objetos no formato: [{"front":"Pergunta curta ou conceito","back":"Resposta clara e direta","hint":"Dica mnemônica opcional"}].',
            },
            {
              role: 'user',
              content: `Crie 4 flashcards de memorização ativa em português do Brasil sobre este conteúdo:\n\n${topicContext.slice(0, 12000)}`,
            },
          ],
        });

        const jsonMatch = text.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as Array<{
            front: string;
            back: string;
            hint?: string;
          }>;
          const flashcards: FlashcardItem[] = parsed
            .slice(0, 4)
            .filter((c) => typeof c.front === 'string' && typeof c.back === 'string')
            .map((c, idx) => ({
              id: `fc-${Date.now()}-${idx}`,
              front: c.front.trim(),
              back: c.back.trim(),
              hint: typeof c.hint === 'string' && c.hint.trim() ? c.hint.trim() : undefined,
            }));
          if (flashcards.length > 0) {
            return { status: 200, body: { flashcards } };
          }
        }
      } catch {
        // Fall through to Gemini
      }
    }

    if (!ai) {
      return {
        status: 503,
        body: {
          error: 'Configure OPENROUTER_API_KEY ou GEMINI_API_KEY nas variáveis de ambiente.',
        },
      };
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Com base no conteúdo de estudo abaixo, crie 4 flashcards de memorização ativa (Active Recall) em português do Brasil, curtos e diretos.\n\nConteúdo:\n${topicContext.slice(0, 12000)}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              front: { type: Type.STRING, description: 'Pergunta ou conceito na frente do card.' },
              back: { type: Type.STRING, description: 'Resposta objetiva e clara no verso.' },
              hint: { type: Type.STRING, description: 'Dica curta para ajudar a lembrar.' },
            },
            required: ['front', 'back', 'hint'],
          },
        },
      },
    });

    const raw = (response.text ?? '[]').trim();
    const parsed = JSON.parse(raw) as Array<{
      front: string;
      back: string;
      hint?: string;
    }>;

    const flashcards: FlashcardItem[] = parsed
      .slice(0, 4)
      .filter((c) => typeof c.front === 'string' && typeof c.back === 'string')
      .map((c, idx) => ({
        id: `fc-${Date.now()}-${idx}`,
        front: c.front.trim(),
        back: c.back.trim(),
        hint: typeof c.hint === 'string' && c.hint.trim() ? c.hint.trim() : undefined,
      }));

    return { status: 200, body: { flashcards } };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Erro ao gerar flashcards.';
    return { status: 500, body: { error: msg } };
  }
}
