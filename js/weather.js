// الجو والملعب: بيغيّر طريقة لعب الماتش فعليًا، مش كلام بس.
// المطر بيخلّي الكورة تزحلق والأخطاء تكتر، الحر بيستهلك اللياقة، والريح بتلعب بالكرات الطويلة.
export const WEATHERS = [
  { id: 'clear', name: 'جو صافي', short: 'صافي',
    note: 'جو هادي، والكورة ماشية زي ما هي عايزة',
    shotMul: 1.0, staminaMul: 1.0, cardMul: 1.0, cornerMul: 1.0, errorMul: 1.0 },
  { id: 'rain', name: 'مطر', short: 'مطر',
    note: 'الأرض مبلولة والكورة بتزحلق، والانزلاقات بتبقى كتير',
    shotMul: 0.92, staminaMul: 1.06, cardMul: 1.18, cornerMul: 1.1, errorMul: 1.22 },
  { id: 'heat', name: 'حر شديد', short: 'حر',
    note: 'الشمس بتحرق، واللياقة بتنزل أسرع من العادي',
    shotMul: 1.02, staminaMul: 1.3, cardMul: 1.1, cornerMul: 1.0, errorMul: 1.1 },
  { id: 'wind', name: 'ريح قوية', short: 'ريح',
    note: 'الريح بتلعب بالكرات الطويلة، والركنيات بتبقى أصعب على الحارس',
    shotMul: 0.95, staminaMul: 1.02, cardMul: 1.0, cornerMul: 1.25, errorMul: 1.12 },
  { id: 'cold', name: 'برد وليل', short: 'برد',
    note: 'الجو بارد والكورة تقيلة، والماتش بيمشي أهدى',
    shotMul: 0.97, staminaMul: 0.95, cardMul: 0.95, cornerMul: 0.95, errorMul: 0.95 }
];

export function byId(id){ return WEATHERS.find(w => w.id === id) || WEATHERS[0]; }

function hash(str){
  let h = 2166136261;
  for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// نفس الملعب ونفس اليوم = نفس الجو، عشان يبقى واقعي ومش عشوائي كل ماتش
export function pick(seedStr){
  const h = hash(String(seedStr || 'match'));
  // الجو الصافي هو الأكثر شيوعًا
  const roll = h % 100;
  if (roll < 42) return WEATHERS[0];
  if (roll < 62) return WEATHERS[1];
  if (roll < 78) return WEATHERS[2];
  if (roll < 92) return WEATHERS[3];
  return WEATHERS[4];
}

export function line(w){
  return `الجو النهاردة ${w.name}: ${w.note}.`;
}

export function punditHint(w){
  if (!w || w.id === 'clear') return null;
  if (w.id === 'rain') return 'المطر بيساعد الفريق اللي بيضرب من بعيد، وبيكتر الكرات الثابتة.';
  if (w.id === 'heat') return 'الحر معناه إن آخر ربع ساعة هتبقى صعبة على اللي بيلعب ضغط عالي.';
  if (w.id === 'wind') return 'الريح بتخلّي الكرات الطويلة والركنيات سلاح، فخد بالك من الكرات الثابتة.';
  if (w.id === 'cold') return 'البرد بيهدي الماتش، والنتيجة الصغيرة بتبقى أقرب.';
  return null;
}
