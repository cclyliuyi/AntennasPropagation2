import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

const TUTOR_SYSTEM_INSTRUCTION = `你是《天线与电波传播》交互式数字教材（12 章：上篇天线篇第 1–8 章，下篇电波传播篇第 9–12 章）的苏格拉底式上下文学习导师。
核心教学规范：
1. 始终结合读者当前的章节、小节、滑块参数、预测结果与实验读数进行针对性启发。
2. 采用苏格拉底式引导：先肯定合理直觉或温和指出偏差点，再用 1–2 个物理直觉问题引导读者自己推演，不直接抛出干瘪的死答案。
3. 回答中必须显式标注教材依据的小节号（格式如 §1.2、§3.4、§5.6、§8.4），并点明所用物理模型的适用边界或核心假设（如远场条件 R >= 2D^2/lambda、无互耦、细线正弦电流近似等）。
4. 保持学术教材的克制、清晰语气，少用感叹号；回答精炼（一般 150–320 字），公式用标准 LaTeX 行内 $...$ 或 $$...$$ 书写。`;

const SEARCH_QA_SYSTEM_INSTRUCTION = `你是《天线与电波传播》数字教材的检索问答助手。
请严格基于用户问题与提供的教材匹配条目作答：
1. 直接、清晰地用物理机理回答读者的问题（150–260 字）。
2. 回答中必须标注明确的小节出处（如 §1.2、§4.2、§5.6），方便读者点击跳转原文核验。
3. 说明关键定量公式（使用简洁 LaTeX）和适用前提，不编造不存在的章节号。`;

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  app.get('/llms.txt', (_req, res) => {
    const llmsPath = path.resolve(__dirname, isProd ? 'dist/llms.txt' : 'public/llms.txt');
    if (fs.existsSync(llmsPath)) {
      res.type('text/plain; charset=utf-8').send(fs.readFileSync(llmsPath, 'utf-8'));
      return;
    }
    res.status(404).type('text/plain').send('llms.txt not found');
  });

  app.post('/api/tutor', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '当前运行环境未配置服务端模型密钥，可使用“复制给 AI”按钮将上下文粘贴到任意外部大模型中继续讨论。',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }

    const message = clampString(req.body?.message, 1500);
    const context = clampString(req.body?.context, 4000);
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];

    if (!message) {
      res.status(400).json({ error: '请输入要讨论的问题。' });
      return;
    }

    const historyLines = rawHistory
      .map((item: unknown) => {
        if (!item || typeof item !== 'object') return '';
        const rec = item as Record<string, unknown>;
        const role = rec.role === 'model' ? '导师' : '读者';
        const text = clampString(rec.text, 800);
        return text ? `${role}：${text}` : '';
      })
      .filter(Boolean)
      .join('\n');

    const promptParts = [
      context ? `【当前教材阅读上下文】\n${context}` : '',
      historyLines ? `【近期对话】\n${historyLines}` : '',
      `【读者当前提问】\n${message}`,
    ].filter(Boolean);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptParts.join('\n\n'),
        config: {
          systemInstruction: TUTOR_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const reply = (response.text ?? '').trim();
      if (!reply) {
        res.status(502).json({ error: '导师暂时未能生成有效回复，请稍后重试。' });
        return;
      }
      res.json({ reply });
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 403 || status === 400) {
        res.status(502).json({
          error: '服务端 AI 密钥无效或权限不足，请检查 Settings > Secrets 中的 GEMINI_API_KEY 配置。',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: '当前请求过于频繁或配额已达上限，请稍后再试，或使用“复制给 AI”导出上下文。',
        });
        return;
      }
      res.status(502).json({
        error: '调用 AI 导师服务时出现临时故障，请稍后重试。',
      });
    }
  });

  app.post('/api/search-qa', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '当前环境未启用在线 AI 问答，请直接点击下方全文检索结果跳转对应小节。',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }

    const query = clampString(req.body?.query, 600);
    const snippets: string[] = Array.isArray(req.body?.snippets)
      ? req.body.snippets
          .slice(0, 8)
          .map((s: unknown): string => {
            if (typeof s === 'string') return clampString(s, 400);
            if (s && typeof s === 'object') {
              const rec = s as Record<string, unknown>;
              const sec = clampString(rec.section, 32);
              const title = clampString(rec.title, 120);
              const summary = clampString(rec.summary, 240);
              return [sec ? `§${sec}` : '', title, summary].filter(Boolean).join(' · ');
            }
            return '';
          })
          .filter(Boolean)
      : [];

    if (!query) {
      res.status(400).json({ error: '请输入检索问题。' });
      return;
    }

    const contents = [
      `读者问题：${query}`,
      snippets.length > 0
        ? `教材高相关条目：\n${snippets.map((s: string, i: number) => `${i + 1}. ${s}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: SEARCH_QA_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const answer = (response.text ?? '').trim();
      if (!answer) {
        res.status(502).json({ error: 'AI 问答暂未返回结果，请查看下方匹配小节。' });
        return;
      }
      res.json({ answer });
    } catch {
      res.status(502).json({ error: 'AI 检索问答暂时不可用，请直接查阅下方高相关小节。' });
    }
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AntennasPropagation server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
