// ⚠️ ملف الحكام — أسماء خيالية، وكل حكم ليه طبع معروف.
// الحكم بيفضل نفسه طول البطولة الواحدة، وبيتغيّر لما تبدأ بطولة جديدة.
export const REFS = [
  { name: 'محمد عبد الرحمن', style: 'strict',   note: 'صارم في الكروت ومش بيتناقش' },
  { name: 'أحمد الغندور',    style: 'balanced', note: 'متوازن وبيسمع اللاعيبة' },
  { name: 'طارق مجدي',       style: 'lenient',  note: 'بيسيب اللعب يمشي وبيكره الإيقاف' },
  { name: 'كريم الشناوي',    style: 'strict',   note: 'بيحسب كل لمسة وبيطلع كروت بسرعة' },
  { name: 'سامح الديب',      style: 'balanced', note: 'هادي وبيتكلم قليل' },
  { name: 'هاني الجندي',     style: 'lenient',  note: 'بيحب الكورة الهجومية وبيسامح في الالتحام' },
  { name: 'مصطفى القاضي',    style: 'strict',   note: 'دقيق في التسلل والفار' },
  { name: 'شريف الشامي',     style: 'balanced', note: 'بيحاول يسيب الماتش يكمل' },
  { name: 'وائل العشري',     style: 'strict',   note: 'بيوقف اللعب على أي خلاف' },
  { name: 'عمرو فتحي',       style: 'lenient',  note: 'بيعتبر الالتحام جزء من اللعبة' },
  { name: 'بيير لوران',      style: 'balanced', note: 'حكم دولي، خبرة كبيرة' },
  { name: 'مارك جيبسون',     style: 'strict',   note: 'حكم دولي، صارم في الوقت بدل الضايع' },
  { name: 'خوان كارلوس',     style: 'lenient',  note: 'حكم دولي، بيسيب اللعب يكمل' },
  { name: 'يوكي تاناكا',     style: 'balanced', note: 'حكم دولي، دقيق في القرارات' },
  { name: 'أوسي مانسا',      style: 'strict',   note: 'حكم دولي، مش بيتهاون في الخشونة' },
  { name: 'لوكا ريتشي',      style: 'balanced', note: 'حكم دولي، بيتكلم مع اللاعيبة' }
];

export const REF_STYLE_TEXT = {
  strict: 'صارم',
  lenient: 'متسامح',
  balanced: 'متوازن'
};

export function refFor(key){
  const s = String(key || 'x');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return REFS[Math.abs(h) % REFS.length];
}

// ميل الحكم: رقم ثابت لكل حكم من -0.6 لـ+0.6. الموجب معناه بيقسى على فريقك، والسالب معناه بيسامحه.
export function refBias(name){
  let h = 0;
  for (let i = 0; i < String(name).length; i++) h = (h * 31 + String(name).charCodeAt(i)) % 100000;
  return Math.round(((h % 121) / 100 - 0.6) * 10) / 10;
}
