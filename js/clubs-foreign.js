// ⚠️ ملف الأندية الأجنبية — كل الأسماء هنا في مكان واحد عشان تتغيّر بسهولة.
// الأساطير أسماء تاريخية معروفة، ومش ادعاء إنهم لاعيبة حاليين في النادي.
// region: مصدر أسماء اللاعيبة اللي بتتولد في اللعبة.
export const FOREIGN_CLUBS = [
  { id:'real', name:'ريال مدريد', short:'ريال', nick:'الملكي', city:'مدريد', stadium:'استاد سانتياغو برنابيو', coach:'كابتن كارلو أنشيلوتي', chant:'horns', style:'attacking', att:94, mid:91, def:89, region:'euro', identity:'الملكي، أكثر نادي في العالم بطولات أوروبية، وجمهوره متوقع الفوز دايمًا.', chair:'مجلس إدارة النادي',
    legends:[{name:'ألفريدو دي ستيفانو',pos:'ATT',rating:94},{name:'زين الدين زيدان',pos:'MID',rating:94},{name:'راؤول غونزاليس',pos:'ATT',rating:91},{name:'إيكر كاسياس',pos:'GK',rating:91}] },
  { id:'barca', name:'برشلونة', short:'برشلونة', nick:'البلوغرانا', city:'برشلونة', stadium:'استاد كامب نو', coach:'كابتن تشافي هيرنانديز', chant:'clap', style:'pressing', att:92, mid:93, def:86, region:'euro', identity:'البلوغرانا، مدرسة التيكي تاكا والاستحواذ على الكورة.', chair:'مجلس إدارة النادي',
    legends:[{name:'يوهان كرويف',pos:'MID',rating:94},{name:'رونالدينيو',pos:'MID',rating:94},{name:'تشافي',pos:'MID',rating:93},{name:'أندريس إنييستا',pos:'MID',rating:92}] },
  { id:'city', name:'مانشستر سيتي', short:'سيتي', nick:'السيتيزن', city:'مانشستر', stadium:'استاد الاتحاد', coach:'كابتن بيب غوارديولا', chant:'clap', style:'pressing', att:93, mid:93, def:88, region:'euro', identity:'السيتيزن، ضغط عالي وسيطرة كاملة على الماتش.', chair:'مجلس إدارة النادي',
    legends:[{name:'فنسنت كومباني',pos:'DEF',rating:90},{name:'ديفيد سيلفا',pos:'MID',rating:90},{name:'سيرجيو أغويرو',pos:'ATT',rating:91}] },
  { id:'liverpool', name:'ليفربول', short:'ليفربول', nick:'الريدز', city:'ليفربول', stadium:'استاد أنفيلد', coach:'كابتن يورغن كلوب', chant:'drums', style:'pressing', att:92, mid:89, def:87, region:'euro', identity:'الريدز، أنفيلد وجمهور بيغني من أول دقيقة لآخرها.', chair:'مجلس إدارة النادي',
    legends:[{name:'ستيفن جيرارد',pos:'MID',rating:92},{name:'كيني دالغليش',pos:'ATT',rating:91},{name:'محمد صلاح',pos:'ATT',rating:93}] },
  { id:'bayern', name:'بايرن ميونخ', short:'بايرن', nick:'البافاري', city:'ميونخ', stadium:'استاد أليانز أرينا', coach:'كابتن توماس توخيل', chant:'horns', style:'attacking', att:93, mid:90, def:88, region:'euro', identity:'البافاري، ماكينة ألمانية بتكسب كل سنة.', chair:'مجلس إدارة النادي',
    legends:[{name:'فرانتس بكنباور',pos:'DEF',rating:93},{name:'غيرد مولر',pos:'ATT',rating:92},{name:'أوليفر كان',pos:'GK',rating:92}] },
  { id:'psg', name:'باريس سان جيرمان', short:'باريس', nick:'الباريسي', city:'باريس', stadium:'استاد حديقة الأمراء', coach:'كابتن لويس إنريكي', chant:'clap', style:'attacking', att:91, mid:88, def:85, region:'euro', identity:'الباريسي، نجوم كبار وحلم دوري الأبطال.', chair:'مجلس إدارة النادي',
    legends:[{name:'راي',pos:'MID',rating:89},{name:'باوكا',pos:'ATT',rating:87},{name:'تياغو سيلفا',pos:'DEF',rating:89}] },
  { id:'inter', name:'إنتر ميلان', short:'إنتر', nick:'النيراتزوري', city:'ميلانو', stadium:'استاد سان سيرو', coach:'كابتن سيموني إنزاغي', chant:'drums', style:'defensive', att:88, mid:88, def:90, region:'euro', identity:'النيراتزوري، دفاع إيطالي صلب وهجمات مرتدة قاتلة.', chair:'مجلس إدارة النادي',
    legends:[{name:'خافيير زانيتي',pos:'MID',rating:91},{name:'رونالدو الظاهرة',pos:'ATT',rating:93},{name:'يوليو سيزار',pos:'GK',rating:89}] },
  { id:'ajax', name:'أياكس أمستردام', short:'أياكس', nick:'أبناء الآلهة', city:'أمستردام', stadium:'استاد يوهان كرويف', coach:'كابتن جون هيدينك', chant:'clap', style:'pressing', att:85, mid:87, def:83, region:'euro', identity:'أبناء الآلهة، أكاديمية بتطلّع نجوم العالم كل جيل.', chair:'مجلس إدارة النادي',
    legends:[{name:'يوهان كرويف',pos:'ATT',rating:93},{name:'ماركو فان باستن',pos:'ATT',rating:92},{name:'دينيس بيركامب',pos:'ATT',rating:90}] }
];
