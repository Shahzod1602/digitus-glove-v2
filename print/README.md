# Digitus Glove v2 · Robot barmoqlari

FDM printer uchun beshta bo‘g‘imli barmoq prototipi. Har bir barmoq alohida asosga yig‘iladi va qo‘l bilan bukiladi. STL fayllarni slayserga millimetrda, 100% masshtabda yuklang.

| Barmoq | STL prefiksi | Segment o‘lchamlari | Jami |
| --- | --- | --- | --- |
| Bosh barmoq | `thumb` | 36 + 26 mm | 62 mm |
| Ko‘rsatkich | `index` | 34 + 26 + 21 mm | 81 mm |
| O‘rta | `middle` | 37 + 28 + 22 mm | 87 mm |
| Nomsiz | `ring` | 34 + 27 + 20 mm | 81 mm |
| Jimjiloq | `little` | 27 + 21 + 18 mm | 66 mm |

Uzunlik asosdagi aylanish o‘qidan uchigacha o‘lchanadi. Qolgan o‘lchamlar Digitus simulyatoridagi nisbatlardan taxminan olingan.

## Sinov uchun chop etish

1. `base.stl` va `index-1.stl` fayllaridan bittadan chiqaring. STL fayllari yonboshlab joylashtirilgan. Shunday qoldirsangiz, ikki quloq orasidagi bo‘shliqqa tayanch qo‘ying va chop etgach olib tashlang.
2. PLA yoki PETG bilan 0,20 mm qatlam va 4 devordan boshlang. M3 o‘qi 3,4 mm teshikdan o‘tishini va segment siqilmay aylanishini tekshiring. Oraliq har tomonda 0,4 mm.
3. Siniq yoki juda zich joylarni tekshiring. Agar birikma to‘g‘ri ishlasa, `index-2.stl` va `index-3.stl` ni chop etib, barmoqni to‘liq yig‘ing.
4. To‘liq to‘plam uchun har bir segmentdan bittadan va `base.stl` dan beshta chop eting.

## Yig‘ish

Asosga avval `-1` segmentini ulang, so‘ng tartib bilan `-2` va kerak bo‘lsa `-3` segmentini ulang. Har bir bo‘g‘im uchun bitta M3×20 vint, ikkita M3 shayba va bitta M3 Nyloc gayka kerak. Gaykani segment erkin aylanadigan qilib sozlang. To‘liq to‘plam uchun 14 ta vint, 28 ta shayba va 14 ta gayka kerak. Asosni mahkamlash uchun 9 mm markaz oralig‘ida ikkita Ø3,4 mm teshik bor.

3D simulyator segmentlarning bukilishini ko‘rsatadi. Bukilish burchaklari modelda tekshirilgan. Print sifati va haqiqiy bo‘g‘im harakatini sinov nusxasida tekshiring. Prototipni keyinchalik kaft va servo mexanizmiga moslashtirish uchun ularning haqiqiy o‘lchamlari kerak.
