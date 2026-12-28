// ⚠️ ملف المنتخبات — كل الأسماء هنا في مكان واحد عشان تتغيّر بسهولة.
// الأسماء الحقيقية هنا أساطير تاريخية معروفة، ومش ادعاء إنهم لاعيبة حاليين.
// region: بيحدد مصدر أسماء اللاعيبة اللي بتتولد في اللعبة.

export const NAME_POOLS = {
  arab: {
    first: ['أحمد','محمد','مصطفى','ياسين','أمين','كريم','سفيان','زياد','حمزة','أنس','إلياس','بلال','عمر','سعد','نادر'],
    last: ['حسن','الشرقاوي','بلحاج','العمري','بن سعيد','الطيب','منصور','الدين','الخطيب','الزهراء','الغزالي','الفاسي','النجار','السوسي','الرمادي']
  },
  african: {
    first: ['صامويل','كواكو','إيمانويل','يوسف','ساديو','جون','أوسي','ديدييه','كريستيان','إيبا','نامدي','تشيدي','أوبافيمي','سيرج','بابا'],
    last: ['أدوبو','ماني','أوكوتشا','إيتو','كوليبالي','توريه','أوبيانج','سيسي','أديبايو','نكوسي','كيتا','دياوارا','أونيكا','مبابي','أومولو']
  },
  latin: {
    first: ['دييغو','غابرييل','لوكاس','ماتيوس','رافاييل','سانتياجو','إيميليانو','خافيير','بيدرو','أندريس','تياجو','باولو','روبرتو','كريستيان','فرناندو'],
    last: ['سيلفا','مورينو','كاردوزو','بيريرا','روميرو','دياز','ألفاريز','سانشيز','كاسترو','ريبيرو','فيريرا','مينديز','أكوستا','بينيديتي','غوميز']
  },
  euro: {
    first: ['لوكا','ماركو','توماس','جوليان','هوغو','أنطوان','أوليفييه','فيلكس','ماتياس','نيكلاس','بيرند','سيرجيو','لوران','دييغو','إيمري'],
    last: ['مولر','دوبوا','شنايدر','مارتينيز','بيريز','لوبيز','رومانيو','فان دايك','براون','روسي','كوفاتش','لوران','هيرنانديز','ش미트','بيليني']
  },
  asian: {
    first: ['كازو','تاكويا','هيرو','جون','مين','سون','يوتا','ريو','كاي','شين','داي','هوان','جين','سو','ريو'],
    last: ['تاناكا','كيم','لي','بارك','تشوي','ياماموتو','نوريتو','أوكادا','سونغ','جيون','هوندا','إيتو','جانغ','وو','شيميزو']
  }
};

export const NATIONS = [
  { id:'egypt', name:'منتخب مصر', short:'مصر', nick:'الفراعنة', region:'arab', city:'القاهرة', stadium:'استاد القاهرة الدولي', coach:'كابتن حسام البدري', chant:'drums', style:'balanced', att:84, mid:83, def:82, identity:'الفراعنة، صاحب الرقم القياسي في بطولات إفريقيا، وجمهور بيعشق المنتخب.', chair:'اتحاد الكورة المصري',
    legends:[{name:'محمد صلاح',pos:'ATT',rating:93},{name:'محمد أبو تريكة',pos:'MID',rating:90},{name:'عصام الحضري',pos:'GK',rating:88},{name:'أحمد حسن',pos:'MID',rating:89},{name:'محمد النني',pos:'MID',rating:85}] },
  { id:'morocco', name:'منتخب المغرب', short:'المغرب', nick:'أسود الأطلس', region:'arab', city:'الرباط', stadium:'استاد محمد الخامس', coach:'كابتن وليد الركراكي', chant:'horns', style:'pressing', att:85, mid:85, def:86, identity:'أسود الأطلس، أول فريق عربي يوصل لنصف نهائي كأس العالم.', chair:'الجامعة الملكية المغربية',
    legends:[{name:'نور الدين النيبت',pos:'DEF',rating:86},{name:'مصطفى حجي',pos:'MID',rating:85},{name:'عبد الرزاق خيري',pos:'ATT',rating:83}] },
  { id:'senegal', name:'منتخب السنغال', short:'السنغال', nick:'أسود التيرانجا', region:'african', city:'داكار', stadium:'استاد ليوبولد سيدار', coach:'كابتن أليو سيسي', chant:'drums', style:'attacking', att:84, mid:82, def:84, identity:'أسود التيرانجا، قوة بدنية وسرعة على الأطراف.', chair:'الاتحاد السنغالي',
    legends:[{name:'إل حاجي ضيوف',pos:'ATT',rating:87},{name:'صاديو ماني',pos:'ATT',rating:88},{name:'كاليدو كوليبالي',pos:'DEF',rating:86}] },
  { id:'nigeria', name:'منتخب نيجيريا', short:'نيجيريا', nick:'النسور الخضراء', region:'african', city:'أبوجا', stadium:'استاد أبوجا', coach:'كابتن أوغستين إيغوافون', chant:'clap', style:'attacking', att:83, mid:82, def:80, identity:'النسور الخضراء، فريق بيجري وبيحب الهجمات السريعة.', chair:'الاتحاد النيجيري',
    legends:[{name:'جاي جاي أوكوتشا',pos:'MID',rating:88},{name:'نوانكو كانو',pos:'ATT',rating:86},{name:'فنسنت إنياما',pos:'GK',rating:84}] },
  { id:'algeria', name:'منتخب الجزائر', short:'الجزائر', nick:'محاربو الصحراء', region:'arab', city:'الجزائر', stadium:'استاد 5 يوليو', coach:'كابتن جمال بلماضي', chant:'horns', style:'balanced', att:82, mid:83, def:81, identity:'محاربو الصحراء، كورة على الأرض وصبر في البناء.', chair:'الاتحاد الجزائري',
    legends:[{name:'رابح ماجر',pos:'MID',rating:87},{name:'رياض بودبوز',pos:'MID',rating:83},{name:'إسلام سليماني',pos:'ATT',rating:84}] },
  { id:'tunisia', name:'منتخب تونس', short:'تونس', nick:'نسور قرطاج', region:'arab', city:'رادس', stadium:'استاد رادس', coach:'كابتن منذر الكبير', chant:'clap', style:'defensive', att:79, mid:80, def:83, identity:'نسور قرطاج، دفاع منظم وصعب جدًا يتغلب عليهم.', chair:'الاتحاد التونسي',
    legends:[{name:'طرابلسي',pos:'MID',rating:83},{name:'وهبي الخزري',pos:'ATT',rating:84},{name:'أيمن المثلوثي',pos:'DEF',rating:82}] },
  { id:'cameroon', name:'منتخب الكاميرون', short:'الكاميرون', nick:'الأسود غير المروضة', region:'african', city:'ياوندي', stadium:'استاد أوليمبي', coach:'كابتن ريجوبير سونغ', chant:'drums', style:'pressing', att:81, mid:80, def:82, identity:'الأسود غير المروضة، قوة وتحدي من أول دقيقة.', chair:'الاتحاد الكاميروني',
    legends:[{name:'روجيه ميلا',pos:'ATT',rating:87},{name:'صامويل إيتو',pos:'ATT',rating:90},{name:'ريجوبير سونغ',pos:'DEF',rating:85}] },
  { id:'ghana', name:'منتخب غانا', short:'غانا', nick:'النجوم السوداء', region:'african', city:'أكرا', stadium:'استاد أكرا', coach:'كابتن أوتو أدو', chant:'horns', style:'balanced', att:80, mid:81, def:79, identity:'النجوم السوداء، وسط ملعب قوي وكورة سريعة.', chair:'الاتحاد الغاني',
    legends:[{name:'أبي دي بيليه',pos:'MID',rating:86},{name:'أسامواه جيان',pos:'ATT',rating:85},{name:'مايكل إيسيان',pos:'MID',rating:86}] },
  { id:'ivory', name:'منتخب كوت ديفوار', short:'كوت ديفوار', nick:'الأفيال', region:'african', city:'أبيدجان', stadium:'استاد فيليكس', coach:'كابتن باتريس بوميل', chant:'drums', style:'attacking', att:82, mid:81, def:80, identity:'الأفيال، هجوم قوي ونجوم كبار في كل خط.', chair:'الاتحاد الإيفواري',
    legends:[{name:'ديدييه دروغبا',pos:'ATT',rating:90},{name:'يايا توريه',pos:'MID',rating:89},{name:'كولو توريه',pos:'DEF',rating:85}] },
  { id:'saudi', name:'منتخب السعودية', short:'السعودية', nick:'الصقور الخضراء', region:'arab', city:'الرياض', stadium:'استاد الملك فهد', coach:'كابتن هيرفي رينار', chant:'clap', style:'balanced', att:78, mid:79, def:78, identity:'الصقور الخضراء، فريق منظم وبيحب يلعب على المرتدات.', chair:'الاتحاد السعودي',
    legends:[{name:'سعيد العويران',pos:'ATT',rating:85},{name:'ماجد عبد الله',pos:'ATT',rating:86},{name:'محمد الدعيع',pos:'GK',rating:84}] },
  { id:'japan', name:'منتخب اليابان', short:'اليابان', nick:'الساموراي الأزرق', region:'asian', city:'طوكيو', stadium:'استاد طوكيو', coach:'كابتن هاجيمي مورياسو', chant:'clap', style:'pressing', att:80, mid:82, def:80, identity:'الساموراي الأزرق، انضباط تكتيكي وجري بلا توقف.', chair:'الاتحاد الياباني',
    legends:[{name:'هيديتوشي ناكاتا',pos:'MID',rating:85},{name:'كيسوكي هوندا',pos:'MID',rating:84},{name:'شونسوكي ناكامورا',pos:'ATT',rating:83}] },
  { id:'brazil', name:'منتخب البرازيل', short:'البرازيل', nick:'السامبا', region:'latin', city:'ريو دي جانيرو', stadium:'استاد ماراكانا', coach:'كابتن تيتي', chant:'drums', style:'attacking', att:92, mid:89, def:85, identity:'السامبا، أشهر مدرسة كورة في العالم، مهارة وهجوم.', chair:'اتحاد الكورة البرازيلي',
    legends:[{name:'بيليه',pos:'ATT',rating:95},{name:'رونالدينيو',pos:'MID',rating:93},{name:'روبرتو كارلوس',pos:'DEF',rating:89}] },
  { id:'argentina', name:'منتخب الأرجنتين', short:'الأرجنتين', nick:'التانغو', region:'latin', city:'بوينس آيرس', stadium:'استاد مونومينتال', coach:'كابتن ليونيل سكالوني', chant:'horns', style:'attacking', att:91, mid:88, def:85, identity:'التانغو، شغف ومهارة وتاريخ كبير في كأس العالم.', chair:'الاتحاد الأرجنتيني',
    legends:[{name:'دييغو مارادونا',pos:'MID',rating:95},{name:'خوان رومان ريكيلمي',pos:'MID',rating:88},{name:'غابرييل باتيستوتا',pos:'ATT',rating:89}] },
  { id:'france', name:'منتخب فرنسا', short:'فرنسا', nick:'الديوك', region:'euro', city:'باريس', stadium:'استاد فرنسا', coach:'كابتن ديدييه ديشامب', chant:'clap', style:'balanced', att:90, mid:88, def:88, identity:'الديوك، توازن كامل ونجوم في كل مركز.', chair:'الاتحاد الفرنسي',
    legends:[{name:'زين الدين زيدان',pos:'MID',rating:94},{name:'تييري هنري',pos:'ATT',rating:91},{name:'ليليان تورام',pos:'DEF',rating:88}] },
  { id:'spain', name:'منتخب إسبانيا', short:'إسبانيا', nick:'لا روخا', region:'euro', city:'مدريد', stadium:'استاد برنابيو', coach:'كابتن لويس إنريكي', chant:'clap', style:'pressing', att:87, mid:90, def:85, identity:'لا روخا، الاستحواذ والتمرير القصير لحد المرمى.', chair:'الاتحاد الإسباني',
    legends:[{name:'تشافي',pos:'MID',rating:92},{name:'أندريس إنييستا',pos:'MID',rating:92},{name:'إيكر كاسياس',pos:'GK',rating:90}] },
  { id:'germany', name:'منتخب ألمانيا', short:'ألمانيا', nick:'المانشافت', region:'euro', city:'برلين', stadium:'استاد برلين الأولمبي', coach:'كابتن هانسي فليك', chant:'drums', style:'balanced', att:88, mid:88, def:86, identity:'المانشافت، ماكينة منظمة وبطل عالمي كذا مرة.', chair:'الاتحاد الألماني',
    legends:[{name:'فرانتس بكنباور',pos:'DEF',rating:93},{name:'ميروسلاف كلوزه',pos:'ATT',rating:90},{name:'أوليفر كان',pos:'GK',rating:91}] }
];
