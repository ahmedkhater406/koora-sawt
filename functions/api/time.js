// دالة على السيرفر: بترجّع الوقت الحالي من كلاودفلير، عشان ساعة البطولة تبقى واحدة
export async function onRequestGet(){
  return new Response(JSON.stringify({ now: Date.now() }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store, max-age=0'
    }
  });
}
