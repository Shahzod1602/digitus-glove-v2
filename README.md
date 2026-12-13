# Digitus Glove v2

## Birinchi prototip — ko‘rsatkich barmog‘i

Maqsad — barmoq kaftga tutashgan bo‘g‘imning (MCP) bukilish burchagini USB orqali kompyuterda ko‘rsatish. Qo‘lni butunlay burib, barmoqni tekis tutganda ko‘rsatkich nolga yaqin qolishi kerak. Dastlab barmoqni yon tomonga yoymasdan, bir tekislikda bukamiz.

Bu bosqichda bitta burchak o‘lchanadi. O‘rta va oxirgi bo‘g‘imlar (PIP va DIP) hamda barmoq uchining 3D koordinatalari uchun qo‘shimcha kuzatuv kerak. Quyidagi mezonlar sinov uchun belgilangan maqsadlar.

### Kerakli qismlar

| Qism | Soni | Vazifasi |
| --- | ---: | --- |
| Raspberry Pi Pico 2 (RP2350), pinlari lehimlangan variant | 1 | MicroPython’da ikkita sensorni o‘qish va USB orqali ma’lumot uzatish |
| Adafruit LSM6DSOX, mahsulot №4438 | 2 | Har birida 3 o‘qli akselerometr va 3 o‘qli giroskop bor. Biri qo‘l ustida tayanch, ikkinchisi barmoqda |
| Micro-USB ma’lumot kabeli | 1 | Pico 2 ga quvvat berish va kompyuterga ulash |
| STEMMA QT → Dupont kabeli, STEMMA QT → STEMMA QT kabeli | 1 tadan | Pico va ikkala modulni ketma-ket ulash, elektr jihatdan bitta umumiy I²C shina |
| Kichik maket platasi, ulash simlari, matoli tasma | 1 to‘plam | Stolda tekshirish va sensorlarni qimirlamaydigan qilib mahkamlash |
| Transportirli sharnir yoki burchak shabloni | 1 | Burchakni mustaqil tekshirish |

Agar Pimoroni Pico LiPo 2 XL W mavjud bo‘lsa, uni ham ishlatish mumkin. Uning pinoutidan GP4, GP5, 3V3 va GND ni toping va USB-C ma’lumot kabelini ishlating. Quyidagi fizik pin raqamlari Raspberry Pi Pico 2 uchun.

### Ulanish

| Pico 2 | Har ikkala LSM6DSOX |
| --- | --- |
| 3V3(OUT), pin 36 | VIN |
| GND, pin 8 | GND |
| GP4, pin 6 | SDA |
| GP5, pin 7 | SCL / SCK |

Qo‘l ustidagi modulni standart `0x6A` manzilida qoldiring. Barmoq modulida pastki qatordagi `D0/DO` manzil pinini 3V3 ga ulang yoki orqadagi manzil jumperini lehimlang. Bu modul `0x6B` bo‘ladi. Ikki manzil uchun multipleksor kerak emas.

### Ish rejasi

1. **Stolda tekshirish.** Pico 2 ga MicroPython o‘rnating. I²C0 ni 400 kHz da ishga tushiring. Avval har bir modulni alohida, keyin birga tekshiring. Skaner `0x6A` va `0x6B` ni ko‘rsatishi, har ikkala modulning `WHO_AM_I` registri (`0x0F`) `0x6C` qaytarishi kerak. Bittasini aylantirib, qaysi manzil qayerga tegishli ekanini tasdiqlang.
2. **Ma’lumot yig‘ish.** Akselerometr va giroskopni 104 Hz ga sozlang. Har bir yangi o‘lchovga vaqt belgisi qo‘ying. Ikki sensor ma’lumotini vaqt bo‘yicha juftlang, kechikkan yoki yetishmagan namunalarni belgilang. USB orqali CSV formatida vaqt, xom o‘lchovlar, burchak va holatni uzating. Kompyuterda grafikni kamida 50 Hz da yangilashni maqsad qiling.
3. **Mahkamlash va kalibrlash.** Tayanch sensorni qo‘l ustiga, ko‘rsatkich barmog‘i bilan bir chiziqda joylang. Ikkinchisini MCP va PIP orasidagi birinchi falangaga mahkamlang. Modul uzun tomonini barmoq bo‘ylab yo‘naltiring. Ikkala modulning o‘qlari bir xil yo‘nalishda tursin. Simlar bo‘g‘imni tortmasin. Qo‘lni tekis, kaftni pastga qaratib 3 soniya qimirlatmay turing. Har bir giroskopning nol siljishini va boshlang‘ich nisbiy burchakni yozing.
4. **Burchak hisoblash.** Sekin bukish orqali bukilish o‘qi va ishorasini tekshiring. Umumiy o‘qqa keltirilgan giroskop tezliklari farqini haqiqiy vaqt oralig‘i bo‘yicha integrallang. Harakat sekin bo‘lganda gravitatsiyaning bukilish tekisligidagi proyeksiyalaridan olingan nisbiy burchak bilan komplementar filtr orqali siljishni tuzating. Bukilish o‘qi gravitatsiyaga parallel bo‘lsa, bu tuzatish ishonchsiz. Shunday holatda sifat belgisini pasaytiring va uzoq davom etsa qayta nollashni so‘rang.
5. **Sinash.** Avval sharnirda, keyin qo‘lda quyidagi tekshiruvlarni bajaring. Har urinish uchun xom CSV va tayanch burchakni saqlang. Sensor qayta taqilganda qayta kalibrlang.

| Sinov | Qabul mezoni |
| --- | --- |
| Sharnirda 0°, 30°, 60°, 90° ni 5 martadan takrorlash | Har bir holatda o‘rtacha mutlaq xato ≤ 5° |
| Ikkala modulni bitta qattiq yuzaga mahkamlab, yuzani ±45° sekin qiyalatish | Nisbiy burchak noldan ko‘pi bilan 5° og‘adi |
| Tekis qo‘lni 60 soniya tinch tutish | Boshlang‘ich va yakuniy 5 soniyalik o‘rtachalar farqi ≤ 3° |
| Barmoqni 10 marta bukib, qayta yozish | Har safar nolga ±5° ichida qaytadi |
| USB oqimini 60 soniya yozish | Kamida 3 000 ta yangi, yaroqli juft o‘lchov, 100 ms dan uzun uzilish yo‘q |

Agar sharnirda natija yaxshi, qo‘lda esa xato katta bo‘lsa, avval tasma siljishi va kabel tarangligini tekshiring. Besh barmoqqa kengaytirishdan oldin tayanch bilan jami 6 modul uchun I²C manzillarini ajratish yechimini tanlash kerak.

### Texnik manbalar

- [Raspberry Pi Pico 2 pinlari](https://pip-assets.raspberrypi.com/categories/1005-raspberry-pi-pico-2/documents/RP-008301-DS-1-Pico-2-Pinout.pdf)
- [Adafruit LSM6DSOX modulining pinlari va manzil tanlash](https://learn.adafruit.com/lsm6dsox-and-ism330dhc-6-dof-imu/pinouts)
- [ST LSM6DSOX registrlari va o‘lchash chastotalari](https://www.st.com/resource/en/datasheet/lsm6dsox.pdf)
- [Pimoroni Pico LiPo 2 XL W](https://shop.pimoroni.com/products/pimoroni-pico-lipo-2-xl-w)
