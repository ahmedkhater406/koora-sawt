// حاجات برة الماتش: أكاديمية الشباب، المؤتمر الصحفي، الجمهور والتذاكر، خزانة البطولات، وتحدي اليوم.
import { CLUB_BY_ID } from './data.js';

export function ensure(S){
  S.academy = S.academy || [];
  S.trophies = S.trophies || [];
  if (S.fans == null) S.fans = 60;
  if (S.boardRel == null) S.boardRel = 60;
  S.daily = S.daily || null;
  S.attendance = S.attendance || 0;
  S.ticketIncome = S.ticketIncome || 0;
  return S;
}

export function moneyText(n){
  const m = n / 1000000;
  return (Math.round(m * 10) / 10) + ' مليون جنيه';
}

// ---------- أكاديمية الشباب ----------
const YF = ['زياد','يوسف','مروان','أدهم','سيف','حاتم','مالك','أنس','نور','رامي','بدر','تميم','حمزة','إياد','كريم','طه'];
const YL = ['الشامي','الديب','منصور','الجندي','الطحاوي','الشرقاوي','الهواري','سالم','بدوي','النجار','الزيادي','عبد الرحمن','الشاذلي','قنديل'];

export function youthTick(S){
  ensure(S);
  const grown = [];
  for (const p of S.academy){
    if (p.rating < p.potential){
      p.rating = Math.min(p.potential, p.rating + 1);
      grown.push(p.name);
    }
  }
  let added = null;
  if (S.academy.length < 4 && Math.random() < 0.6){
    const roles = [['GK','حارس'],['DEF','مدافع'],['MID','وسط'],['ATT','مهاجم']];
    const [role, roleLabel] = roles[Math.floor(Math.random() * roles.length)];
    const age = 16 + Math.floor(Math.random() * 4);
    const rating = 57 + Math.floor(Math.random() * 9);
    const potential = Math.min(94, rating + 8 + Math.floor(Math.random() * 14));
    added = {
      id: 'youth-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: YF[Math.floor(Math.random() * YF.length)] + ' ' + YL[Math.floor(Math.random() * YL.length)],
      role, roleLabel, age, rating, potential, number: 0
    };
    S.academy.push(added);
  }
  return { added, grown };
}

export function promoteYouth(S, id){
  ensure(S);
  const i = S.academy.findIndex(p => p.id === id);
  if (i < 0) return { ok: false, msg: 'اللاعب مش في الأكاديمية.' };
  const p = S.academy[i];
  S.squad = S.squad || [];
  S.academy.splice(i, 1);
  S.squad.push({ id: p.id, name: p.name, role: p.role, roleLabel: p.roleLabel, number: S.squad.length + 1, rating: p.rating, stamina: 100, youth: true });
  return { ok: true, msg: `${p.name} طلع من الأكاديمية للفريق الأول بتقييم ${p.rating}.` };
}

export function releaseYouth(S, id){
  ensure(S);
  const i = S.academy.findIndex(p => p.id === id);
  if (i < 0) return { ok: false, msg: 'اللاعب مش في الأكاديمية.' };
  const p = S.academy.splice(i, 1)[0];
  return { ok: true, msg: `سيبت ${p.name} يمشي من الأكاديمية.` };
}

// ---------- المؤتمر الصحفي ----------
export const PRESS = [
  { id: 'g1', q: 'إيه رأيك في أداء الفريق النهاردة؟', opts: [
    { t: 'الفريق لعب بشجاعة وأنا فخور بيهم', fans: 6, board: 2, say: 'الجمهور حب الكلام ده، والمدرجات بقت أسخن.' },
    { t: 'في أخطاء ولازم نصلحها بسرعة', fans: -2, board: 5, say: 'المجلس حب إنك صريح، لكن الجمهور مش مبسوط من التشاؤم.' },
    { t: 'الحكم هو اللي ظلمنا', fans: 2, board: -6, say: 'الجمهور ضحك ووافق، لكن المجلس مش بيحب الكلام عن الحكام.' }
  ]},
  { id: 'g2', q: 'إيه خطتك للماتش الجاي؟', opts: [
    { t: 'هنلعب على الفوز من أول دقيقة', fans: 5, board: 3, say: 'التصريح الهجومي رفع سقف التوقعات، والجمهور مستني.' },
    { t: 'نقطة نقطة وبنبني على المدى الطويل', fans: -1, board: 4, say: 'المجلس مرتاح للعقلانية، لكن الجمهور عايز وعود أكبر.' },
    { t: 'مش هقول حاجة للخصم', fans: 1, board: 1, say: 'رد هادي، والصحافة كتبت إنك بتخبي أوراقك.' }
  ]},
  { id: 'g3', q: 'فيه كلام إن نادي كبير عايز ياخدك، إيه ردك؟', opts: [
    { t: 'أنا مرتاح هنا ومكمل مع الفريق', fans: 8, board: 6, say: 'الجمهور والمجلس ارتاحوا جدًا للوفاء ده.' },
    { t: 'كل مدرب بيحلم بمشروع أكبر', fans: -6, board: -5, say: 'الجمهور زعل، والمجلس بدأ يشك في ولاءك.' },
    { t: 'مش وقته الكلام ده', fans: 2, board: 2, say: 'رد دبلوماسي عدّى على خير.' }
  ]},
  { id: 'g4', q: 'الجمهور بيشتم في المدرجات، إيه موقفك؟', opts: [
    { t: 'الجمهور عايز الفوز وده حقه', fans: 6, board: 1, say: 'الجمهور حس إنك فاهمه.' },
    { t: 'مش مقبول وأنا محتاج دعمهم', fans: -4, board: 3, say: 'كلامك اتقرا كإنك بتخاصم المدرجات.' },
    { t: 'أنا مسؤول عن النتيجة بس', fans: 0, board: 2, say: 'رد بارد، والصحافة عدّتها بسرعة.' }
  ]},
  { id: 'g5', q: 'فيه لاعيبة كبار على الدكة، ليه؟', opts: [
    { t: 'اللي بيلعب هو اللي يستاهل في التدريب', fans: 3, board: 5, say: 'المجلس حب مبدأ الاستحقاق.' },
    { t: 'محتاج وقت لحد ما يرجعوا لمستواهم', fans: 2, board: 2, say: 'رد متوازن وعدّى.' },
    { t: 'فيه حاجات جوه الفريق مش هقولها', fans: -5, board: -3, say: 'الغموض ده فتح باب الشكوك.' }
  ]},
  { id: 'g6', q: 'لو خسرت الماتش الجاي، إيه اللي هيحصل؟', opts: [
    { t: 'مش بفكر في الخسارة قبل الماتش', fans: 4, board: 2, say: 'رد واثق، والجمهور حبه.' },
    { t: 'أنا مسؤول والنتائج هي اللي بتحكم', fans: 1, board: 4, say: 'المجلس قدّر تحملك للمسؤولية.' },
    { t: 'المجلس هو اللي يقرر مستقبلي', fans: -3, board: -4, say: 'الرد ده اتقرا كضعف، والمجلس مش مبسوط.' }
  ]},
  { id: 'g7', q: 'إيه رأيك في خصم النهاردة؟', opts: [
    { t: 'فريق محترم وصعب، وأنا بحترمه', fans: 2, board: 3, say: 'الرد الرياضي عجب الصحافة والمجلس.' },
    { t: 'كانوا أضعف من اللي توقعته', fans: 4, board: -2, say: 'الجمهور حب الثقة، لكن المجلس شايفها استهتار.' },
    { t: 'مش مهتم بالخصم، بمصلحتي بس', fans: -3, board: -2, say: 'الرد ده اتقرا كتعالي.' }
  ]},
  { id: 'g8', q: 'الموسم قصير والبطولات سريعة، ده بيساعد ولا بيضر؟', opts: [
    { t: 'بيساعدنا، كل بطولة فرصة جديدة', fans: 4, board: 4, say: 'الجمهور والمجلس حبوا الروح دي.' },
    { t: 'محتاج وقت أطول لبناء الفريق', fans: -2, board: 1, say: 'الرد مقبول بس حجّة.' },
    { t: 'أنا بفكر في البطولة اللي في إيدي بس', fans: 3, board: 2, say: 'تركيز على الحاضر، وعدّت على خير.' }
  ]},
  { id: 'g9', q: 'الجمهور بيطلب صفقات، هتجيب مين؟', opts: [
    { t: 'هنجيب اللي الفريق محتاجه فعلًا', fans: 3, board: 5, say: 'المجلس ارتاح للعقلانية في الصرف.' },
    { t: 'مش هتكلم عن لاعيبة مش بتاعتنا', fans: 1, board: 3, say: 'رد محترف، والصحافة ما لقتش حاجة تكتبها.' },
    { t: 'الفلوس مش موجودة، مش أنا اللي بحدد', fans: -4, board: -3, say: 'الرد ده ضايق المجلس جدًا.' }
  ]},
  { id: 'g10', q: 'مين أحسن لاعب في الفريق من وجهة نظرك؟', opts: [
    { t: 'كلهم رجالة، ومش هفرد حد', fans: 5, board: 3, say: 'روح الفريق عجبت الكل.' },
    { t: 'الأرقام هي اللي بتحكم', fans: 0, board: 2, say: 'رد تحليلي، وعدّى.' },
    { t: 'فيه واحد بس مش بيلتزم', fans: -4, board: 1, say: 'الرد ده فتح باب المشاكل في غرفة الملابس.' }
  ]},
  { id: 'g11', q: 'إيه أصعب حاجة في شغلك دلوقتي؟', opts: [
    { t: 'الإصابات، بنلعب بقالنا فترة ناقصين', fans: 4, board: 3, say: 'الجمهور حس بالمعاناة.' },
    { t: 'الضغط الجماهيري، وده طبيعي', fans: 2, board: 2, say: 'رد صريح ومتوازن.' },
    { t: 'مفيش صعوبات، إحنا كويسين', fans: -2, board: -2, say: 'الرد ده اتقرا كإنك مش شايف المشاكل.' }
  ]},
  { id: 'g12', q: 'هتدي فرصة للشباب في الفريق الأول؟', opts: [
    { t: 'الشباب هيلعبوا لو استحقوا', fans: 4, board: 5, say: 'المجلس بيحب سياسة الشباب.' },
    { t: 'المصلحة الأول، مش السن', fans: 2, board: 2, say: 'رد منطقي وعدّى.' },
    { t: 'الشباب مش جاهزين للمستوى ده', fans: -3, board: -1, say: 'الجمهور مش مقتنع بالكلام ده.' }
  ]},
  { id: 'g13', q: 'إيه رأيك في تحكيم الماتش؟', opts: [
    { t: 'الحكام بيجتهدوا وأنا بحترم قراراتهم', fans: 1, board: 5, say: 'المجلس حب الاحترام ده.' },
    { t: 'في قرارات أثّرت علينا', fans: 3, board: -4, say: 'الجمهور وافقك، والمجلس قلّب.' },
    { t: 'مش هتكلم عن التحكيم', fans: 0, board: 2, say: 'رد محايد وعدّى.' }
  ]},
  { id: 'g14', q: 'لو الجمهور طلب تغيير خطة، هتسمع كلامه؟', opts: [
    { t: 'الجمهور شريك، وبسمع رأيه', fans: 7, board: 0, say: 'الجمهور حس إنه جزء من القرار.' },
    { t: 'القرار الفني مسؤوليتي أنا', fans: -2, board: 4, say: 'المجلس حب الحسم، والجمهور مش مبسوط.' },
    { t: 'بسمع وبعدين أقرر', fans: 3, board: 2, say: 'رد متوازن عجب الكل.' }
  ]},
  { id: 'g15', q: 'إيه اللي محتاجه من مجلس الإدارة؟', opts: [
    { t: 'دعم ووقت، وهنجيب نتايج', fans: 3, board: 4, say: 'المجلس وعد بالدعم.' },
    { t: 'صفقات، الفريق ناقص مركزين', fans: 4, board: -2, say: 'الجمهور وافقك، والمجلس اتحرج من الكلام.' },
    { t: 'مفيش حاجة، كل حاجة تمام', fans: -1, board: 2, say: 'رد آمن وعدّى.' }
  ]},
  { id: 'g16', q: 'إيه رسالتك للجمهور بعد الماتش؟', opts: [
    { t: 'أوعدكم إننا هنحارب على كل كورة', fans: 8, board: 2, say: 'الجمهور هتف على الوعد ده.' },
    { t: 'سامحوني على اللي حصل النهاردة', fans: 5, board: -1, say: 'الاعتذار لمس الجمهور.' },
    { t: 'اللي مش عاجبه ميتفرجش', fans: -8, board: -2, say: 'الرد ده كان كارثة على العلاقة بالجمهور.' }
  ]}
];

// أسئلة بتتولد من اللي حصل في الماتش نفسه
function contextual(S, c){
  const out = [];
  const my = c.myShort || 'فريقي';
  const opp = c.oppShort || 'الخصم';
  if (c.won && c.bigWin){
    out.push({ id: 'c-bigwin-' + c.gf + '-' + c.conceded, q: `${c.gf} مقابل ${c.conceded}، فوز كبير على ${opp}. الفريق بقى مرشح للبطولة؟`, opts: [
      { t: 'النتيجة كبيرة بس مش هنطير، كل ماتش حكايته', fans: 4, board: 4, say: 'المجلس حب التواضع ده.' },
      { t: 'إحنا أحسن فريق في البطولة، ودي حقيقة', fans: 7, board: -2, say: 'الجمهور اتجنن، والمجلس خاف من الكلام الكبير.' },
      { t: 'الفضل للاعيبة، أنا بس بوظّفهم صح', fans: 5, board: 3, say: 'الجمهور والمجلس حبوا إسناد الفضل للاعيبة.' }
    ]});
  }
  if (c.won && !c.bigWin){
    out.push({ id: 'c-win-' + c.gf + '-' + c.conceded, q: `فزت ${c.gf} مقابل ${c.conceded} على ${opp}. إيه أكتر حاجة عجبتك؟`, opts: [
      { t: 'الروح، الفريق قاتل لحد آخر كورة', fans: 6, board: 3, say: 'الجمهور حب كلمة الروح دي.' },
      { t: c.scorer ? `${c.scorer} كان الفرق النهاردة` : 'الجماعة كلهم كانوا في يومهم', fans: 5, board: 2, say: 'الجمهور وافق على الاختيار.' },
      { t: 'النتيجة كانت ممكن تكون أكبر', fans: -1, board: 3, say: 'المجلس حب الطموح، والجمهور شايفك مش مبسوط من فوز.' }
    ]});
  }
  if (c.drew){
    out.push({ id: 'c-draw-' + c.gf, q: `تعادل ${c.gf} مقابل ${c.conceded} مع ${opp}. نقطة مكسب ولا خسارة؟`, opts: [
      { t: 'نقطة مكسب، والخصم كان صعب', fans: 2, board: 3, say: 'المجلس حب القراءة الواقعية.' },
      { t: 'خسارة نقطتين، كان لازم نكسب', fans: 4, board: 1, say: 'الجمهور حس بالطموح ده.' },
      { t: 'الحكم كان ممكن يحتسب لينا حاجة', fans: 1, board: -4, say: 'المجلس مش بيحب الحديث عن الحكام.' }
    ]});
  }
  if (c.lost){
    out.push({ id: 'c-loss-' + c.gf + '-' + c.conceded, q: `خسرت ${c.gf} مقابل ${c.conceded} من ${opp}. إيه اللي حصل؟`, opts: [
      { t: 'أنا المسؤول، واللاعيبة عملوا اللي يقدروا عليه', fans: 5, board: 4, say: 'الجمهور والمجلس قدّروا تحملك للمسؤولية.' },
      { t: 'أخطاء فردية كلفتنا الماتش', fans: -3, board: 1, say: 'الجمهور شافك بتحمّل اللاعيبة، والمجلس عدّاها.' },
      { t: 'هنشتغل ونصحح، واللي جاي أحسن', fans: 3, board: 3, say: 'رد عملي عجب الكل.' }
    ]});
  }
  if (c.cleanSheet && c.won){
    out.push({ id: 'c-clean', q: 'شبكة نظيفة النهاردة، إيه سر الدفاع ده؟', opts: [
      { t: 'الدفاع كله رجالة، ومن غيرهم مكنتش كسبت', fans: 5, board: 3, say: 'المدافعين حسوا بالتقدير.' },
      { t: 'الخطة كانت قفل المساحات من الأول', fans: 3, board: 4, say: 'المجلس حب إن فيه خطة واضحة.' },
      { t: 'الحظ كان معانا شوية', fans: -2, board: 1, say: 'الجمهور مش بيحب كلمة حظ.' }
    ]});
  }
  if (c.appealFiled === 'them'){
    out.push({ id: 'c-appeal-them-' + (c.gf || 0), q: `${opp} قدّم استئناف لإعادة الماتش بعد الفوز الكبير. إيه موقفك؟`, opts: [
      { t: 'النتيجة اتلعبت على الأرض، والاستئناف مش هيغيّر حاجة', fans: 5, board: 2, say: 'الجمهور حب الثقة دي.' },
      { t: 'لو القانون بيسمح بإعادة، إحنا جاهزين نلعب تاني', fans: 3, board: 4, say: 'المجلس حب الهدوء والاحترام.' },
      { t: 'ده مش استئناف، ده غضب إنهم خسروا', fans: 6, board: -3, say: 'الجمهور ضحك، والمجلس خاف من الكلام.' }
    ]});
  }
  if (c.appealFiled === 'mine'){
    out.push({ id: 'c-appeal-mine-' + (c.conceded || 0), q: `ناديك قدّم استئناف على خسارة الديربي. تتوقع القرار؟`, opts: [
      { t: 'أتمنى العدالة، وأنا مع النادي في أي قرار', fans: 4, board: 4, say: 'المجلس حب وقوفك مع النادي.' },
      { t: 'الأهم نتعلّم من اللي حصل ونشتغل', fans: 2, board: 3, say: 'رد عملي مقبول.' },
      { t: 'الماتش خلص، والاستئناف مش هيرجّع النقط', fans: -2, board: 1, say: 'الجمهور حس ببرود شوية.' }
    ]});
  }
  if (c.closedDoors){
    out.push({ id: 'c-closed', q: 'الماتش اتلعب من غير جمهور. إيه أثر ده على الفريق؟', opts: [
      { t: 'الجمهور هو اللاعب رقم 12، وغيابه بان', fans: 6, board: 1, say: 'الجمهور حب الكلمة دي.' },
      { t: 'اللاعيبة لازم تتعوّد تلعب في أي ظرف', fans: -2, board: 4, say: 'المجلس حب الاحترافية.' },
      { t: 'القرار كان لازم يتاخد، وإحنا اتحملناه', fans: 2, board: 3, say: 'رد متوازن.' }
    ]});
  }
  if (c.wageDemand){
    out.push({ id: 'c-wage', q: 'فيه لاعيبة طالبة زيادة رواتب. هتتعامل إزاي؟', opts: [
      { t: 'اللي بيستاهل هياخد، واللي مش بيستاهل هيفهم', fans: 3, board: 4, say: 'المجلس حب المنطق ده.' },
      { t: 'الفلوس مش كل حاجة، فيه نادي بيلعب له', fans: 5, board: -2, say: 'الجمهور حبها، والمجلس مش مرتاح.' },
      { t: 'هدفي إن الفريق يفضل مرتاح ومستقر', fans: 2, board: 3, say: 'رد مطمّن.' }
    ]});
  }
  if (c.red){
    out.push({ id: 'c-red', q: 'الكارت الأحمر غيّر الماتش. إيه رأيك في القرار؟', opts: [
      { t: 'قرار صح، واللاعب اتحمل مسؤوليته', fans: 3, board: 5, say: 'المجلس حب الانضباط ده.' },
      { t: 'قرار ظالم وكسر الماتش', fans: 5, board: -5, say: 'الجمهور وافقك، والمجلس مش مبسوط.' },
      { t: 'مش هعلّق على قرارات الحكم', fans: 1, board: 2, say: 'رد دبلوماسي وعدّى.' }
    ]});
  }
  if (c.streak >= 3 && c.streakKind === 'L'){
    out.push({ id: 'c-streak-' + c.streak, q: `دي ${c.streak} خساير ورا بعض. إنت خايف على شغلك؟`, opts: [
      { t: 'أنا واثق في شغلي والفريق هيرجع', fans: 4, board: 3, say: 'الثقة دي عجبت المجلس.' },
      { t: 'النتايج هي اللي بتحكم، وأنا عارف', fans: 1, board: 4, say: 'المجلس قدّر الواقعية.' },
      { t: 'الفريق مش بيلعب ليا، وده واضح', fans: -5, board: -3, say: 'الرد ده فتح باب المشاكل.' }
    ]});
  }
  if (c.streak >= 3 && c.streakKind === 'W'){
    out.push({ id: 'c-wstreak-' + c.streak, q: `${c.streak} انتصارات ورا بعض. إيه سر الاستمرارية دي؟`, opts: [
      { t: 'اللاعيبة بقت تصدق في الفكرة', fans: 6, board: 4, say: 'الجمهور والمجلس حبوا الكلام ده.' },
      { t: 'التدريب والتفاصيل الصغيرة', fans: 3, board: 3, say: 'رد عملي وعدّى.' },
      { t: 'الخصوم كانوا ضعاف', fans: -3, board: -1, say: 'الرد ده قلل من إنجاز الفريق.' }
    ]});
  }
  if (c.scorer && c.goalsByScorer >= 2){
    out.push({ id: 'c-hero-' + c.scorer, q: `${c.scorer} سجل ${c.goalsByScorer} النهاردة. هيفضل معاك؟`, opts: [
      { t: 'مش هسيبه يمشي بأي تمن', fans: 6, board: 4, say: 'الجمهور ارتاح للوعد ده.' },
      { t: 'كل لاعب ليه تمن، وده مش بيدي لوحده', fans: -2, board: 2, say: 'الرد ده قلقل الجمهور.' },
      { t: 'هو سعيد هنا، وأنا مرتاح', fans: 4, board: 3, say: 'رد مطمئن وعدّى.' }
    ]});
  }
  if (c.atHome && c.attendance){
    out.push({ id: 'c-crowd-' + c.attendance, q: `النهاردة كان في ${c.attendance} متفرج. الجمهور بيسندك؟`, opts: [
      { t: 'الجمهور هو اللاعب رقم 12، ومن غيرهم مكناش نقدر', fans: 7, board: 2, say: 'الجمهور حس إنك بتشكره فعلًا.' },
      { t: 'عايز المدرجات تكون مليانة أكتر في الماتش الجاي', fans: 2, board: 3, say: 'النداء وصل، والمجلس شايفه تسويق كويس.' },
      { t: 'النتايج هي اللي هتجيب الجمهور', fans: 1, board: 3, say: 'رد واقعي وعدّى.' }
    ]});
  }
  return out;
}

export function pressQuestions(S, ctx = {}, n = 2){
  ensure(S);
  S.pressSeen = S.pressSeen || [];
  const special = contextual(S, ctx);
  const all = [...special, ...PRESS];
  let fresh = all.filter(x => !S.pressSeen.includes(x.id));
  if (fresh.length < n){ S.pressSeen = []; fresh = all.slice(); }
  const picked = [];
  // سؤال من اللي حصل في الماتش الأول لو موجود
  const spec = fresh.filter(x => x.id.startsWith('c-'));
  if (spec.length && n > 0) picked.push(spec[Math.floor(Math.random() * spec.length)]);
  const rest = fresh.filter(x => !picked.includes(x));
  for (let i = rest.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  for (const x of rest){
    if (picked.length >= n) break;
    picked.push(x);
  }
  S.pressSeen.push(...picked.map(x => x.id));
  if (S.pressSeen.length > 30) S.pressSeen = S.pressSeen.slice(-30);
  return picked;
}

export function applyPressAnswer(S, opt){
  ensure(S);
  S.fans = Math.max(0, Math.min(100, S.fans + (opt.fans || 0)));
  S.boardRel = Math.max(0, Math.min(100, S.boardRel + (opt.board || 0)));
  return opt.say || 'الرد اتسجل.';
}

// ---------- الجمهور والتذاكر ----------
export function capacityOf(clubId){
  const c = CLUB_BY_ID[clubId];
  if (!c) return 20000;
  const pow = c.att + c.mid + c.def;
  return Math.round((8000 + Math.max(0, pow - 215) * 800) / 500) * 500;
}

export function homeGate(S, clubId, pos, size){
  ensure(S);
  const cap = capacityOf(clubId);
  const mood = (S.fans || 60) / 100;
  let fill = 0.32 + mood * 0.5;
  if (pos && size && pos <= Math.max(2, Math.round(size / 3))) fill += 0.12;
  if (pos && size && pos > size - 3) fill -= 0.12;
  fill = Math.max(0.15, Math.min(0.98, fill * (0.9 + Math.random() * 0.2)));
  const att = Math.round(cap * fill / 100) * 100;
  const income = Math.round(att * 70 / 100000) * 100000;
  S.attendance = att;
  S.ticketIncome = (S.ticketIncome || 0) + income;
  S.budget = (S.budget || 0) + income;
  return { att, cap, income };
}

// ---------- خزانة البطولات ----------
export function addTrophy(S, name, kind, note){
  ensure(S);
  const t = { name, kind: kind || 'بطولة', note: note || '', when: Date.now() };
  S.trophies.push(t);
  return t;
}

export function trophyLine(t){
  return `${t.name}${t.note ? ' — ' + t.note : ''}`;
}

// ---------- سجل المواجهات مع كل خصم ----------
export function updateH2H(S, oppId, gf, ga){
  ensure(S);
  S.h2h = S.h2h || {};
  if (!oppId) return;
  const r = S.h2h[oppId] || (S.h2h[oppId] = { w: 0, d: 0, l: 0, gf: 0, ga: 0, last: 0 });
  r.gf += gf; r.ga += ga;
  if (gf > ga) r.w++; else if (gf < ga) r.l++; else r.d++;
  r.last = Date.now();
  return r;
}

export function h2hLines(S, nameOf, limit = 8){
  ensure(S);
  const rows = Object.keys(S.h2h || {}).map(id => ({ id, ...S.h2h[id] }))
    .sort((a, b) => (b.w + b.d + b.l) - (a.w + a.d + a.l));
  const lines = [];
  if (!rows.length) return ['لسه ما لعبتش ماتشات، فمفيش سجل مواجهات.'];
  let w = 0, d = 0, l = 0, gf = 0, ga = 0;
  for (const r of rows){ w += r.w; d += r.d; l += r.l; gf += r.gf; ga += r.ga; }
  lines.push(`إجمالي مواجهاتك: ${w + d + l} ماتش، ${w} فوز و${d} تعادل و${l} خسارة، سجلت ${gf} وجالك ${ga}.`);
  rows.slice(0, limit).forEach(r => {
    lines.push(`مع ${nameOf(r.id)}: ${r.w} فوز و${r.d} تعادل و${r.l} خسارة، ${r.gf} مقابل ${r.ga}.`);
  });
  const byEdge = rows.slice().sort((a, b) => (a.w - a.l) - (b.w - b.l));
  const tough = byEdge[0];
  if (tough && tough.l > 0) lines.push(`أصعب خصم ليك: ${nameOf(tough.id)} — ${tough.l} خسارة مقابل ${tough.w} فوز.`);
  const easy = byEdge[byEdge.length - 1];
  if (easy && easy !== tough && easy.w > 0) lines.push(`أسهل خصم ليك: ${nameOf(easy.id)} — ${easy.w} فوز و${easy.l} خسارة.`);
  return lines;
}

// ---------- السجلات والإنجازات ----------
export const ACHIEVEMENTS = [
  { id: 'firstWin',   name: 'أول فوز',              note: 'اكسب أول ماتش ليك' },
  { id: 'streak3',    name: '3 انتصارات ورا بعض',   note: 'اكسب 3 ماتشات متتالية' },
  { id: 'streak5',    name: '5 انتصارات ورا بعض',   note: 'اكسب 5 ماتشات متتالية' },
  { id: 'bigWin',     name: 'فوز كبير',             note: 'اكسب بفارق 3 أهداف أو أكتر' },
  { id: 'thrash',     name: 'خماسية',               note: 'سجل 5 أهداف في ماتش واحد' },
  { id: 'cleanSheet', name: 'شبكة نظيفة',           note: 'اكسب من غير ما ياخدوا منك هدف' },
  { id: 'cupWinner',  name: 'بطل كأس',              note: 'اكسب أي كأس' },
  { id: 'leagueTitle',name: 'بطل الدوري',           note: 'خد لقب دوري' },
  { id: 'worldCup',   name: 'بطل العالم',           note: 'اكسب كأس العالم مع المنتخب' },
  { id: 'goals100',   name: '100 هدف',              note: 'سجل 100 هدف في مسيرتك' },
  { id: 'matches50',  name: '50 ماتش',              note: 'العب 50 ماتش' },
  { id: 'academyStar',name: 'نجم من الأكاديمية',    note: 'طلّع موهبة من الأكاديمية للفريق الأول' }
];

export function ensureRecords(S){
  ensure(S);
  S.records = S.records || {};
  const r = S.records;
  if (!r.biggestWin) r.biggestWin = null;
  if (r.longestStreak == null) r.longestStreak = 0;
  if (r.totalGoals == null) r.totalGoals = 0;
  if (r.cleanSheets == null) r.cleanSheets = 0;
  if (r.matches == null) r.matches = 0;
  if (!r.topScorer) r.topScorer = null;
  S.achievements = S.achievements || {};
  return r;
}

// بعد كل ماتش: نحدّث السجلات ونشوف إنجازات جديدة
export function afterMatchRecords(S, res){
  ensureRecords(S);
  const r = S.records;
  r.matches = (r.matches || 0) + 1;
  r.totalGoals = (r.totalGoals || 0) + (res.gf || 0);
  if (res.won && (res.conceded || 0) === 0) r.cleanSheets = (r.cleanSheets || 0) + 1;
  if (res.won && (res.diff || 0) >= 0){
    const diff = res.gf - res.conceded;
    if (!r.biggestWin || diff > r.biggestWin.diff || (diff === r.biggestWin.diff && res.gf > r.biggestWin.gf)){
      r.biggestWin = { diff, gf: res.gf, conceded: res.conceded, opp: res.oppShort || '', when: Date.now() };
    }
  }
  const st = res.winStreak || 0;
  if (st > (r.longestStreak || 0)) r.longestStreak = st;
  const sc = S.scorers || {};
  let best = null;
  for (const n of Object.keys(sc)) if (!best || sc[n].goals > sc[best].goals) best = n;
  if (best) r.topScorer = { name: best, goals: sc[best].goals };
  return r;
}

export function unlock(S, id){
  ensureRecords(S);
  if (S.achievements[id]) return null;
  S.achievements[id] = Date.now();
  const a = ACHIEVEMENTS.find(x => x.id === id);
  return a ? a.name : id;
}

export function checkAchievements(S, res){
  ensureRecords(S);
  const r = S.records;
  const got = [];
  const tryUnlock = (id, cond) => { if (cond){ const n = unlock(S, id); if (n) got.push(n); } };
  tryUnlock('firstWin', res.won);
  tryUnlock('streak3', (res.winStreak || 0) >= 3);
  tryUnlock('streak5', (res.winStreak || 0) >= 5);
  tryUnlock('bigWin', res.won && (res.gf - res.conceded) >= 3);
  tryUnlock('thrash', (res.gf || 0) >= 5);
  tryUnlock('cleanSheet', res.won && (res.conceded || 0) === 0);
  tryUnlock('goals100', (r.totalGoals || 0) >= 100);
  tryUnlock('matches50', (r.matches || 0) >= 50);
  return got;
}

export function recordsLines(S){
  ensureRecords(S);
  const r = S.records;
  const lines = [];
  const got = Object.keys(S.achievements || {});
  const unlocked = ACHIEVEMENTS.filter(a => got.includes(a.id));
  const locked = ACHIEVEMENTS.filter(a => !got.includes(a.id));
  lines.push(unlocked.length ? `إنجازاتك (${unlocked.length} من ${ACHIEVEMENTS.length}): ${unlocked.map(a => a.name).join('، و')}.` : 'لسه مفيش إنجازات. أول فوز هيفتح أول إنجاز.');
  if (locked.length) lines.push(`الباقي: ${locked.slice(0, 4).map(a => `${a.name} (${a.note})`).join('، و')}.`);
  lines.push(`السجلات: ${r.matches || 0} ماتش لعبتهم، وسجلت ${r.totalGoals || 0} هدف، و${r.cleanSheets || 0} ماتش بشبكة نظيفة.`);
  if (r.biggestWin) lines.push(`أكبر فوز: ${r.biggestWin.gf} مقابل ${r.biggestWin.conceded} على ${r.biggestWin.opp}.`);
  if (r.longestStreak) lines.push(`أطول سلسلة انتصارات: ${r.longestStreak}.`);
  if (r.topScorer) lines.push(`أكثر هداف في مسيرتك: ${r.topScorer.name} بـ${r.topScorer.goals} هدف.`);
  return lines;
}

// ---------- تحدي اليوم ----------
export function todayKey(){
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  } catch(e){ return new Date().toISOString().slice(0, 10); }
}

const DAILY = [
  { id: 'win', text: 'اكسب أي ماتش', reward: 3000000, check: r => r.won },
  { id: 'win2', text: 'اكسب ماتش بفارق هدفين أو أكتر', reward: 4500000, check: r => r.won && r.diff >= 2 },
  { id: 'clean', text: 'اكسب ماتش من غير ما ياخدوا منك هدف', reward: 4500000, check: r => r.won && r.conceded === 0 },
  { id: 'score3', text: 'سجل 3 أهداف في ماتش واحد', reward: 4000000, check: r => r.gf >= 3 },
  { id: 'draw', text: 'اخرج بتعادل أو أحسن في ماتش صعب', reward: 2000000, check: r => r.won || r.drawn }
];

export function ensureDaily(S){
  ensure(S);
  const key = todayKey();
  if (!S.daily || S.daily.key !== key){
    const pick = DAILY[Math.floor(Math.random() * DAILY.length)];
    S.daily = { key, id: pick.id, text: pick.text, reward: pick.reward, done: false };
  }
  return S.daily;
}

export function dailyCheck(S, res){
  const d = ensureDaily(S);
  if (d.done) return null;
  const def = DAILY.find(x => x.id === d.id);
  if (def && def.check(res)){
    d.done = true;
    S.budget = (S.budget || 0) + d.reward;
    return d;
  }
  return null;
}

export function dailyText(S){
  const d = ensureDaily(S);
  return d.done ? `تحدي النهاردة خلص: ${d.text}، وخدت ${moneyText(d.reward)}.` : `تحدي النهاردة: ${d.text}، وجايزته ${moneyText(d.reward)}.`;
}
