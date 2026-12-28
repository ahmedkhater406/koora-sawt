// ساعة اللعبة: بتاخد وقت السيرفر عشان البطولات تمشي بوقت واحد مهما كان ساعة الجهاز
let offset = 0;
let synced = false;

export function now(){ return Date.now() + offset; }
export function isSynced(){ return synced; }

export async function syncTime(){
  try {
    const res = await fetch('api/time', { cache: 'no-store' });
    if (!res.ok) return offset;
    const data = await res.json();
    if (data && typeof data.now === 'number'){
      offset = data.now - Date.now();
      synced = true;
    }
  } catch(e){}
  return offset;
}
