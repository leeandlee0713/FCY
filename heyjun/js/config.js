// 서버 연결 설정.
// 두 값이 비어 있으면 사이트는 "데모 모드"로 동작한다(이 브라우저에만 저장).
// Supabase 프로젝트를 만든 뒤 Project URL과 publishable(anon) key를 넣으면 실제 로그인·저장·권한이 켜진다.
// publishable key는 공개되어도 되는 값이다. service_role 키나 관리자 비밀번호는 절대 여기에 넣지 않는다.
export const SUPABASE_URL = 'https://reccmjdcnmpqkplagiiz.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_LzmCX5Qxv4Eh7qEdq_ng_g_xmZeZk1K';

// 수업내용정리(Gemini). 모델은 여기서 기본값을 바꾸고, 사용자는 화면의 「Gemini 설정」에서 바꿀 수 있다.
export const GEMINI_MODEL = 'gemini-3.8-flash';
export const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
// false: 각 사용자가 「Gemini 설정」에 입력한 API 키(이 브라우저 localStorage)로 직접 호출한다.
// true: Supabase Edge Function `lesson-summary`(서버 환경변수 GEMINI_API_KEY)를 거쳐 호출한다.
//       supabase/functions/lesson-summary를 배포하고 시크릿을 넣은 뒤에만 true로 바꾼다(README 참고).
export const GEMINI_PROXY = false;
