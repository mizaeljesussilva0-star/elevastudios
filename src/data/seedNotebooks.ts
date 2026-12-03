import type { StudyNotebook } from '../types/study';

export interface StarterTrack {
  id: string;
  title: string;
  subject: string;
  description: string;
  prompt: string;
  mode: 'mentor' | 'feynman' | 'code' | 'practice' | 'summary';
  imageUrl?: string;
}

export const STARTER_TRACKS: StarterTrack[] = [
  {
    id: 'track-feynman-science',
    title: 'Como funciona a fotossíntese e por que ela sustenta a vida',
    subject: 'Biologia & Química',
    description: 'Explicação visual passo a passo sem decoreba, com diagrama e vídeos.',
    prompt:
      'Me explique como funciona a fotossíntese de um jeito impossível de não entender, mostrando a analogia real, as duas fases principais e um diagrama visual.',
    mode: 'feynman',
    imageUrl: '/src/assets/images/track_science_visual_1795257290410.jpg',
  },
  {
    id: 'track-code-algorithms',
    title: 'Algoritmos de busca, grafos e complexidade Big-O na prática',
    subject: 'Engenharia & Código',
    description: 'Código limpo, comparação visual e resolução de problemas complexos.',
    prompt:
      'Preciso dominar busca binária e busca em largura (BFS) em grafos. Me ensine a intuição, escreva um código limpo com casos de borda e crie uma visualização HTML interativa simples.',
    mode: 'code',
    imageUrl: '/src/assets/images/track_code_architecture_1795257289991.jpg',
  },
  {
    id: 'track-math-calculus',
    title: 'Derivadas e Integrais: o significado geométrico real',
    subject: 'Matemática & Física',
    description: 'Intuição física de taxa de variação e área sob a curva com equações.',
    prompt:
      'Sempre travei em Cálculo. O que é exatamente uma derivada e uma integral na vida real? Use velocidade de um carro e fórmulas claras para eu nunca mais esquecer.',
    mode: 'mentor',
  },
  {
    id: 'track-career-writing',
    title: 'Estrutura de redação nota máxima e argumentação sólida',
    subject: 'Redação & Carreira',
    description: 'Como conectar repertório, tese e proposta de intervenção com clareza.',
    prompt:
      'Me ensine a montar uma argumentação irrefutável em redações dissertativas e apresentações profissionais, com um modelo prático passo a passo.',
    mode: 'practice',
  },
];

export function createEmptyNotebook(mode: StudyNotebook['mode'] = 'mentor'): StudyNotebook {
  const now = Date.now();
  return {
    id: `nb-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'Novo Estudo',
    subject: 'Estudo Geral',
    mode,
    createdAt: now,
    updatedAt: now,
    messages: [],
    notes: '',
    watchedVideoIds: [],
    completedQuizIds: [],
    pinned: false,
    focusMinutes: 0,
  };
}

export function createInitialNotebooks(): StudyNotebook[] {
  const now = Date.now();
  return [
    createEmptyNotebook('mentor'),
    {
      id: 'nb-seed-astronomy',
      title: 'Buracos Negros e Relatividade Geral',
      subject: 'Física & Astrofísica',
      mode: 'feynman',
      createdAt: now - 86400_000,
      updatedAt: now - 3600_000,
      notes: 'Revisar horizonte de eventos e dilatação temporal gravitacional antes da prova de sexta.',
      watchedVideoIds: [],
      completedQuizIds: [],
      pinned: true,
      focusMinutes: 25,
      messages: [
        {
          id: 'seed-u1',
          role: 'user',
          content: 'Por que o tempo passa mais devagar perto de um buraco negro? Explique de forma simples.',
          createdAt: now - 3700_000,
          mode: 'feynman',
        },
        {
          id: 'seed-a1',
          role: 'assistant',
          createdAt: now - 3650_000,
          mode: 'feynman',
          content: `Pense no espaço-tempo como um trampolim bem esticado. Quando você coloca uma bola de boliche pesada no centro, a lona afunda bastante. A **gravidade** não é uma força invisível puxando à distância — ela é justamente essa curvatura no tecido do espaço e do tempo.

### 1. A intuição com a luz
Imagine que você tem um relógio que marca o tempo usando um feixe de luz subindo e descendo entre dois espelhos.
- Longe de qualquer planeta, o caminho é curto e reto: o relógio bate rápido.
- Perto de uma massa gigantesca como um buraco negro, o tecido do espaço-tempo está tão esticado que a luz precisa percorrer um caminho mais longo e "subir ladeira acima" para escapar da curvatura.

Como a velocidade da luz ($c$) nunca muda para nenhum observador, se o percurso efetivo aumenta, o intervalo entre um "tique" e outro também aumenta:

$$\\Delta t_{\\text{observador}} = \\frac{\\Delta t_0}{\\sqrt{1 - \\frac{2GM}{rc^2}}}$$

### 2. O que realmente acontece para você vs. quem olha de fora
| Perspectiva | O que sente no relógio | Por quê |
| :--- | :--- | :--- |
| **Você perto do buraco negro** | Seu relógio parece normal | Seu corpo, seu cérebro e seus átomos desaceleram juntos |
| **Amigo observando de longe** | Vê você em câmera lenta extrema | Os sinais de luz chegam cada vez mais espaçados |

No limite exato chamado **Horizonte de Eventos** ($r = \\frac{2GM}{c^2}$), o denominador zera e, para quem olha de fora, o seu tempo parece congelar.`,
          sources: [
            {
              title: 'Dilatação do tempo gravitacional — Wikipédia',
              url: 'https://pt.wikipedia.org/wiki/Dilata%C3%A7%C3%A3o_do_tempo_gravitacional',
              domain: 'pt.wikipedia.org',
            },
          ],
          flashcards: [
            {
              id: 'seed-fc-1',
              front: 'O que é a gravidade segundo a Relatividade Geral?',
              back: 'A curvatura no tecido do espaço-tempo causada pela presença de massa e energia.',
              hint: 'Lembre da analogia do trampolim com a bola de boliche.',
            },
            {
              id: 'seed-fc-2',
              front: 'O que acontece com o relógio de quem está perto de um buraco negro?',
              back: 'Para quem está lá, parece normal; para quem observa de longe, o tempo passa muito mais devagar por causa da dilatação gravitacional.',
              hint: 'Compare as duas perspectivas na tabela.',
            },
          ],
          suggestions: [
            'O que acontece se eu cair dentro do horizonte de eventos?',
            'Como o filme Interestelar calculou isso na prática?',
            'Me dê um quiz rápido sobre relatividade',
          ],
        },
      ],
    },
  ];
}
