import { escapeHtml as e } from '../http.ts';
import type { Lang } from './i18n.ts';
import { footer, langSwitch, lockup, notice, shell } from './layout.ts';
import type { PageCtx } from './layout.ts';

const COPY = {
  en: {
    title: 'Unlock the booth', password: 'Booth password', submit: 'Unlock', staff: 'Staff sign-in',
    intro: 'Ask a staff member to unlock this device for today.',
    unconfigured: 'The booth is not configured. Please ask a staff member.',
    wrong: 'That password did not match. Please try again.',
    wait: 'Too many attempts. Please wait before trying again.',
    locked: 'Please ask a staff member to unlock this booth for today.',
    quota: 'The booth has reached today’s diagram limit. Please ask a staff member for help.',
    leads: 'Booth leads',
  },
  ko: {
    title: '부스 잠금 해제', password: '부스 비밀번호', submit: '잠금 해제', staff: '스태프 로그인',
    intro: '스태프에게 오늘 사용할 기기의 잠금 해제를 요청해 주세요.',
    unconfigured: '부스 설정이 완료되지 않았습니다. 스태프에게 문의해 주세요.',
    wrong: '비밀번호가 일치하지 않습니다. 다시 입력해 주세요.',
    wait: '시도 횟수가 너무 많습니다. 잠시 후 다시 시도해 주세요.',
    locked: '스태프에게 오늘 사용할 부스의 잠금 해제를 요청해 주세요.',
    quota: '오늘 부스의 다이어그램 생성 한도에 도달했습니다. 스태프에게 문의해 주세요.',
    leads: '부스 상담 신청',
  },
  zh: {
    title: '解锁展台', password: '展台密码', submit: '解锁', staff: '工作人员登录',
    intro: '请工作人员为今天的使用解锁此设备。',
    unconfigured: '展台尚未配置完成，请联系工作人员。',
    wrong: '密码不正确，请重试。',
    wait: '尝试次数过多，请稍后再试。',
    locked: '请工作人员为今天的使用解锁此展台。',
    quota: '展台已达到今天的架构图生成上限，请联系工作人员。',
    leads: '展台咨询申请',
  },
  ja: {
    title: 'ブースのロックを解除', password: 'ブースのパスワード', submit: 'ロック解除', staff: 'スタッフログイン',
    intro: 'スタッフに、本日使用するこの端末のロック解除を依頼してください。',
    unconfigured: 'ブースの設定が完了していません。スタッフにお声がけください。',
    wrong: 'パスワードが一致しません。もう一度お試しください。',
    wait: '試行回数が上限に達しました。しばらくしてからもう一度お試しください。',
    locked: 'スタッフに、本日使用するこのブースのロック解除を依頼してください。',
    quota: 'ブースは本日の構成図の作成上限に達しました。スタッフにお声がけください。',
    leads: 'ブース相談依頼',
  },
} satisfies Record<Lang, Record<string, string>>;

export const boothCopy = (lang: Lang, key: keyof typeof COPY.en): string => COPY[lang][key];

export function boothPage(c: PageCtx, error?: 'unconfigured' | 'wrong' | 'wait'): string {
  const copy = COPY[c.lang];
  return shell(c, {
    title: copy.title, bodyClass: 'page page--centre',
    body: `<div class="util">${langSwitch(c)}</div>
<main class="centre" id="main">${lockup(c, 'landing')}
<section class="block"><h1 class="title">${e(copy.title)}</h1><p class="hint">${e(copy.intro)}</p>
${error ? notice('error', copy[error]) : ''}
${error === 'unconfigured' ? '' : `<form class="form form--auth" method="post" action="/booth">
<div class="field"><label class="label" for="password">${e(copy.password)}</label>
<input class="input" id="password" name="password" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="1024" required autofocus></div>
<button class="btn btn--primary btn--block" type="submit">${e(copy.submit)}</button></form>`}
<p class="alt"><a class="link-sm" href="/login">${e(copy.staff)}</a></p></section></main>${footer(c)}`,
  });
}
