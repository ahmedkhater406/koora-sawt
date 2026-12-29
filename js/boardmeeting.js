// اجتماع مجلس الإدارة قبل الماتش: ممكن يقرر إن الماتش يتأجل أو يتلعب من غير جمهور.
// السبب بيتقال بالصوت، والعواقب مكتوبة قبل ما يختار.
export const REASONS = [
  { id: 'money', text: 'أزمة مالية في النادي، ومجلس الإدارة مش عارف يغطي مصاريف الماتش' },
  { id: 'weather', text: 'الطقس وحش جدًا والأرضية مش آمنة على اللاعيبة' },
  { id: 'security', text: 'السلطات طلبت تأمين زيادة، ومجلس الإدارة شايف إن الوضع مش مستقر' },
  { id: 'fans', text: 'جمهور النادي غاضب وممكن يحصل شغب في المدرجات' }
];

export const OPTIONS = [
  { id: 'play', label: 'العب الماتش زي ما هو', note: 'هتلعب، بس المجلس مش مرتاح واللاعيبة تحت ضغط' },
  { id: 'postpone', label: 'أجّل الماتش', note: 'الماتش هيتحسب لوحده من غيرك، وهتخسر إيراد التذاكر' },
  { id: 'closed', label: 'العب من غير جمهور', note: 'هتلعب، بس من غير دعم المدرجات، وإيراد التذاكر هيضيع' }
];

export function maybeMeeting(S){
  if (!S || !S.clubId) return null;
  if (S.pendingMeeting) return S.pendingMeeting;
  if (Math.random() > 0.16) return null;
  const reason = REASONS[Math.floor(Math.random() * REASONS.length)];
  return { reason, when: Date.now(), options: OPTIONS };
}

export function introLines(m){
  if (!m) return [];
  return [
    'اجتماع مجلس الإدارة قبل الماتش.',
    `المجلس بيقول: ${m.reason.text}.`,
    'القرار في إيدك، وكل اختيار له نتيجة:',
    'الاختيار الأول: تلعب الماتش زي ما هو — بس المجلس مش مرتاح واللاعيبة تحت ضغط.',
    'الاختيار التاني: تأجّل الماتش — هيتحسب لوحده من غيرك، وهتخسر إيراد التذاكر.',
    'الاختيار التالت: تلعب من غير جمهور — من غير دعم المدرجات، وإيراد التذاكر هيضيع.'
  ];
}

export function resolve(S, m, key){
  const out = [];
  if (!m) return { mode: 'play', lines: [] };
  if (key === 'postpone'){
    S.fans = Math.max(0, (S.fans || 60) - 6);
    S.boardRel = Math.max(0, (S.boardRel || 50) - 2);
    out.push('قررت تأجيل الماتش. إيراد التذاكر ضاع، والجمهور اتضايق.');
    out.push('الماتش هيتحسب لوحده في نهاية الجولة، ومش هتقدر تتحكم في نتيجته.');
    S.matchEffect = null;
    return { mode: 'postpone', lines: out };
  }
  if (key === 'closed'){
    S.fans = Math.max(0, (S.fans || 60) - 8);
    S.matchEffect = 'closed';
    out.push('الماتش هيتلعب من غير جمهور. إيراد التذاكر ضاع، والفريق مش هياخد دعم المدرجات.');
    out.push('اللاعيبة هتحس بغياب الجمهور في الماتش.');
    return { mode: 'closed', lines: out };
  }
  S.boardRel = Math.max(0, (S.boardRel || 50) - 3);
  S.matchEffect = 'pressure';
  out.push('قررت تلعب الماتش رغم تحفظ المجلس. علاقتك بيه نزلت شوية، واللاعيبة تحت ضغط.');
  return { mode: 'play', lines: out };
}

export function consumeEffect(S){
  const e = S.matchEffect || null;
  S.matchEffect = null;
  return e;
}
