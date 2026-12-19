// 수업내용정리 서버 프록시: 브라우저에 키를 두지 않고 서버 시크릿 GEMINI_API_KEY로 Gemini를 호출한다.
// 배포: supabase secrets set GEMINI_API_KEY=... && supabase functions deploy lesson-summary
// 그다음 heyjun/js/config.js의 GEMINI_PROXY를 true로 바꾼다.
// 강사와 수업실이 연결된 학생만 호출할 수 있다(일반 회원·방문자는 거절).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const MAX_BYTES = 20 * 1024 * 1024;
const json = (status: number, message: string) =>
  new Response(JSON.stringify({ error: { message } }), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, 'POST only');

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json(503, 'GEMINI_API_KEY is not configured on the server');

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json(401, 'Please log in');
  const { data: profile } = await sb.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (!profile || !['teacher', 'student'].includes(profile.role)) return json(403, 'Only the teacher and students can use this');

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return json(413, 'Request too large');
  let body: { model?: string; request?: Record<string, unknown> };
  try { body = JSON.parse(raw); } catch { return json(400, 'Invalid JSON'); }
  const model = String(body.model || '').replace(/^models\//, '');
  if (!/^gemini-[\w.-]{1,72}$/.test(model)) return json(400, 'Invalid model');
  const { systemInstruction, contents, generationConfig } = body.request ?? {};
  if (!Array.isArray(contents) || (generationConfig as { responseMimeType?: string })?.responseMimeType !== 'application/json') {
    return json(400, 'Invalid request');
  }

  const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ systemInstruction, contents, generationConfig }),
  });
  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
});
