// Gemini API로 수업 원고를 고정 JSON 구조(일차별 4개 섹션)로 정리한다.
// API 키는 코드에 넣지 않는다. 브라우저 설정(localStorage)의 키 또는 서버 프록시(Supabase Edge Function)를 쓴다.
import { GEMINI_MODEL } from './config.js';

/**
 * @typedef {{ title: string, explanation: string }} GrammarItem
 * @typedef {{ category: string, korean: string, meaning: string, extra?: string }} VocabItem
 * @typedef {{ topic: string, lines: string[] }} ExampleItem
 * @typedef {{ label: string, detail: string }} UsageNoteItem
 * @typedef {{ dayTitle: string, grammar: GrammarItem[], vocabulary: VocabItem[], examples: ExampleItem[], usageNotes: UsageNoteItem[] }} LessonDaySummary
 * @typedef {{ days: LessonDaySummary[] }} LessonSummaryResponse
 */

export const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    days: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          dayTitle: { type: 'STRING' },
          grammar: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { title: { type: 'STRING' }, explanation: { type: 'STRING' } },
              required: ['title', 'explanation'],
            },
          },
          vocabulary: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                category: { type: 'STRING' }, korean: { type: 'STRING' },
                meaning: { type: 'STRING' }, extra: { type: 'STRING' },
              },
              required: ['category', 'korean', 'meaning'],
            },
          },
          examples: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { topic: { type: 'STRING' }, lines: { type: 'ARRAY', items: { type: 'STRING' } } },
              required: ['topic', 'lines'],
            },
          },
          usageNotes: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { label: { type: 'STRING' }, detail: { type: 'STRING' } },
              required: ['label', 'detail'],
            },
          },
        },
        required: ['dayTitle', 'grammar', 'vocabulary', 'examples', 'usageNotes'],
      },
    },
  },
  required: ['days'],
};

export const SYSTEM_INSTRUCTION = `
당신은 외국인 대상 한국어 수업 노트를 정리하는 전문 한국어 교사입니다.
사용자가 제공한 수업 원고(단일 파일 또는 여러 파일/날짜가 구분선 '---'이나 파일명으로 구분된 텍스트)를 분석해,
원문의 모든 한국어 표현·영어 뜻·시제 변화·오류 교정 예시를 단 하나도 누락하지 말고
날짜/차시별(days 배열)로 다음 4개 고정 섹션에 구조화하세요:

1. grammar (핵심 문법 및 문형): 어순, 동사/형용사 시제 변화, 조사·어미·문형 패턴
2. vocabulary (주제별 어휘 및 표현): 주제(category), 한국어(korean), 영어 뜻(meaning), 과거형·반의어·부연(extra)
3. examples (실전 예문 및 회화): 주제별 예문과 Q&A 대화 (영어 해석 병기 유지)
4. usageNotes (표현 노트): 틀린 문장 교정(X → O), 다의어/관용 표현, 구어체 주의사항

규칙:
- 원문에 없는 내용을 임의로 지어내지 마세요.
- 원문에 '---' 구분선이나 [파일명] 헤더가 있으면 각각 별도의 day 객체로 분리하세요.
- day 객체의 dayTitle에는 원문의 날짜·차시·파일명을 살려 쓰세요.
- 해당 내용이 없는 섹션은 빈 배열([])로 반환하세요.
`;

export const endpointFor = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(String(model).replace(/^models\//, ''))}:generateContent`;

/** 원고(문자열 또는 Gemini parts 배열)로 generateContent 요청 본문을 만든다. */
export function buildRequest(content) {
  const parts = typeof content === 'string' ? [{ text: content }] : content;
  return {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [{ role: 'user', parts }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
  };
}

function apiError(status, body) {
  let message = '';
  try { message = JSON.parse(body)?.error?.message || ''; } catch { message = String(body || '').slice(0, 300); }
  const reason = /API[_ ]key|API_KEY_INVALID|permission/i.test(message) && (status === 400 || status === 403)
    ? '키가 올바르지 않거나 이 키로 Gemini API를 쓸 수 없습니다. Check your API key.'
    : status === 404 ? '모델 이름을 찾을 수 없습니다. 설정에서 모델을 확인해 주세요. Model not found.'
    : status === 429 ? '요청 한도를 넘었습니다. 잠시 뒤 다시 시도해 주세요. Rate limit reached.'
    : status === 401 ? '로그인이 만료되었습니다. 다시 로그인해 주세요. Please log in again.'
    : status === 413 ? '원고가 너무 큽니다. 파일을 나눠서 정리해 주세요. Too large.'
    : status === 503 && /not configured|GEMINI_API_KEY/i.test(message) ? '서버에 Gemini 키가 설정되지 않았습니다. Server key missing.'
    : status >= 500 ? 'Gemini 서버가 응답하지 않습니다. 잠시 뒤 다시 시도해 주세요. Gemini is unavailable.'
    : '';
  const error = new Error(`Gemini API 오류 (${status}): ${reason || message || '알 수 없는 오류'}${reason && message ? ` — ${message}` : ''}`);
  error.status = status;
  return error;
}

/**
 * @param {string | object[]} rawContent 원고 텍스트 또는 Gemini parts(PDF inlineData 포함)
 * @param {{ apiKey?: string, proxyUrl?: string, proxyHeaders?: Record<string,string>, model?: string, signal?: AbortSignal, fetchImpl?: typeof fetch }} options
 * @returns {Promise<LessonSummaryResponse>}
 */
export async function summarizeLessonsWithGemini(rawContent, options = {}) {
  const model = options.model || GEMINI_MODEL;
  const request = buildRequest(rawContent);
  const headers = { 'Content-Type': 'application/json' };
  let url, body;
  if (options.proxyUrl) {
    url = options.proxyUrl;
    Object.assign(headers, options.proxyHeaders || {});
    body = JSON.stringify({ model, request });
  } else {
    if (!options.apiKey) throw new Error('Gemini API 키가 설정되지 않았습니다. Set your Gemini API key first.');
    url = endpointFor(model);
    headers['x-goog-api-key'] = options.apiKey;
    body = JSON.stringify(request);
  }

  const res = await (options.fetchImpl || fetch)(url, { method: 'POST', headers, body, signal: options.signal });
  if (!res.ok) throw apiError(res.status, await res.text());

  const data = await res.json();
  const candidate = data?.candidates?.[0];
  if (data?.promptFeedback?.blockReason) throw new Error(`Gemini가 요청을 거절했습니다 (${data.promptFeedback.blockReason}).`);
  if (candidate?.finishReason === 'MAX_TOKENS') {
    throw new Error('정리 결과가 너무 길어 중간에 잘렸습니다. 파일을 나눠서 다시 정리해 주세요. The answer was cut off; try fewer files.');
  }
  const jsonText = (candidate?.content?.parts || []).map((p) => p.text || '').join('');
  if (!jsonText) throw new Error('Gemini API로부터 유효한 정리 결과를 받지 못했습니다. No result from Gemini.');
  let parsed;
  try { parsed = JSON.parse(jsonText); } catch { throw new Error('정리 결과(JSON)를 읽지 못했습니다. 다시 시도해 주세요. Could not read the result.'); }
  if (!Array.isArray(parsed?.days)) throw new Error('정리 결과에 days 배열이 없습니다. Unexpected result.');
  return parsed;
}
