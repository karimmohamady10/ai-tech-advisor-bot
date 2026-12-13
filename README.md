# AI Tech Advisor — بوت تليجرام مجاني بالكامل على Google Apps Script + Google Sheets

بوت تليجرام بيرد على أسئلة الأجهزة (لابتوب / موبايل / إلكترونيات) بالعربي المصري، ويحفظ الأجهزة اللي تعجب المستخدم في Google Sheets، ويرجّعها له بعدين.

البناء كله على **خطط مجانية**: Google Apps Script (مجاني بحساب Google) + Gemini API free tier + Google Sheets + Telegram Bot API. من غير اشتراك مدفوع، ومن غير كارت، ومن غير إعلانات.

```
Telegram  ──webhook──▶  Apps Script Web App (doPost)
                              ├── /start            → رد ترحيب ثابت (من غير AI)
                              ├── رسالة غير نصية    → «اكتب سؤالك كنص» (من غير AI)
                              └── نص عادي           → Gemini (تعليمات + تاريخ المحادثة)
                                                        ├── action: save  → Google Sheets: Add a Row
                                                        └── action: list  → Google Sheets: قراءة صفوف نفس الـ ChatID
                                                     → Telegram sendMessage
```

---

## 1. الملفات في الريبو

| الملف | إيه ده |
|---|---|
| `Code.gs` | كود البوت كامل (Apps Script). بيتلزق في ملف واحد اسمه `Bot.gs` جوه المشروع |
| `appsscript.json` | ملف البيان: فيه الأذونتين المطلوبتين بس (Sheets + external request) وإعداد الـweb app |
| `agent-instructions.txt` | تعليمات الـ AI كاملة — تتخزن في تبويب `Config` بمفتاح `INSTRUCTIONS` |
| `welcome-message.txt` | نص رسالة الترحيب لـ `/start` — مفتاح `WELCOME` |
| `unsupported-message.txt` | نص رسالة «الرسائل المكتوبة فقط» — مفتاح `TEXT_ONLY` |
| `saveddevices-template.csv` | قالب ورقة `SavedDevices` (الصف الأول بس، أسماء الأعمدة بالظبط) |

> الدليل الأصلي (PDF 12 صفحة) مش مرفوع هنا لأنه ملف شخصي. الخطوات كلها متغطية في الـ README ده.

---

## 2. المطلوب قبل ما تبدأ

1. حساب Google (Apps Script + Sheets مجانًا).
2. بوت من [@BotFather](https://t.me/BotFather): `/newbot` → خد الـ **token** (شكله `123456:AA...`). متحطهوش في أي ملف ولا في الكود.
3. بعد ما تظبط التوكن، اتأكد من هوية البوت الصح بتشغيل `botIdentity` من المحرر: بيطبع الـ id والاسم والـ username. الـ username هو اللي تفتحه في تيليجرام، مش اللي إنت فاكره.
3. مفتاح Gemini من [Google AI Studio](https://aistudio.google.com/apikey) — الخطة المجانية كفاية (من غير تفعيل فاتورة).

---

## 3. الخطوة 1 — Google Sheet

1. اعمل Spreadsheet جديد، وسمّي التبويب الأول `SavedDevices`.
2. الصف الأول بالظبط: `ChatID | DeviceName | Brand | Category | Reason | SavedAt` (أو استورد `saveddevices-template.csv`).
3. اعمل تبويب تاني اسمه `Config` وحط فيه مفتاح/قيمة:

| A (Key) | B (Value) |
|---|---|
| `WELCOME` | نص `welcome-message.txt` |
| `TEXT_ONLY` | نص `unsupported-message.txt` |
| `INSTRUCTIONS` | نص `agent-instructions.txt` كامل |

4. خد **ID** الشيت من الرابط: `https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit`.

> ليه النصوص في الشيت مش في الكود؟ عشان تعدّل كلام البوت من غير ما تلمس الكود ولا تعمل نشر جديد.

---

## 4. الخطوة 2 — مشروع Apps Script

1. افتح <https://script.google.com> → **New project**.
2. سمّي المشروع `AI Tech Advisor Bot`.
3. من الملفات: احذف `Code.gs` الافتراضي (أو فضّيه)، واعمل ملف جديد اسمه `Bot` (نص برمجي) والزق فيه محتوى `Code.gs` كامل.
4. **Project Settings → Script Properties** → أضف:

| Property | Value |
|---|---|
| `TG_TOKEN` | توكن البوت من BotFather |
| `GEMINI_KEY` | مفتاح Gemini |
| `SHEET_ID` | ID الشيت |
| `TG_SECRET` | سر عشوائي طويل بيتأكد إن الطلبات جاية من تيليجرام (مثال: `openssl rand -hex 24`). متكتبهوش في الكود ولا في الريبو |

5. Save.

### 4.1 الأذونات (scopes) — مثبّتة بالظبط

المشروع محتاج أذونتين بس، ومفيش داعي لأي حاجة تانية:

- `https://www.googleapis.com/auth/spreadsheets` — قراءة وكتابة الشيت
- `https://www.googleapis.com/auth/script.external_request` — نداء Telegram وGemini

عشان تمنع أي زيادة مستقبلًا، فعّل **Project Settings → عرض ملف البيان appsscript.json في المحرر**، والزق فيه محتوى `appsscript.json` من الريبو (فيه `oauthScopes` بالأذونتين دول بالظبط). لو سبتها بدون تحديد، Apps Script بيستنتج الأذونات من الكود، وأي سطر جديد يستخدم خدمة تانية هيضيف صلاحية من غير ما حد ياخد باله.

> ملاحظة: صلاحية Sheets عند جوجل بتيجي على مستوى الحساب كله، مفيش صلاحية لملف واحد. الكود بيفتح شيت واحد بالـID من Script Properties، ومفيش فيه أي كود بيعدّد الملفات.

---

## 5. الخطوة 3 — النشر والربط بتليجرام

1. **Deploy → New deployment → Web app**.
2. `Execute as`: **Me**. `Who has access`: **Anyone**.
3. **Deploy** → لو ظهرت شاشة Authorize: اختار الحساب → (لو ظهر تحذير "Google hasn't verified this app") → **Advanced / Go to ... (unsafe)** → **Allow**. المشروع بتاعك انت، فالتحذير طبيعي.
4. انسخ **Web app URL** (شكله `https://script.google.com/macros/s/AKfy.../exec`).
5. افتح في المتصفح:
   - من محرر Apps Script: اختار الدالة **`installWebhook`** → **Run**. دي بتسجّل عند تيليجرام الرابط مع السر في آخره (`.../exec?s=<TG_SECRET>`)، واللوج لازم يقول `Webhook was set`. (لو الرابط اتغيّر، حطّه في خاصية `WEBAPP_URL` الأول.)
   - بعدها اختار الدالة **`webhookInfo`** → **Run** → اللوج لازم يوريك نفس الـ URL و`pending_update_count` صفر أو صغير.
   - **مفيش أي أوامر إدارية على الرابط العام**: `doGet` بيرجّع سطر ثابت بس (`AI Tech Advisor bot is running.`). التسجيل والفحص بيتعملوا من المحرر بس، عشان محدش من برّه يقدر يشوف الرابط اللي فيه السر ولا يعيد تسجيله.
6. من المحرر: اختار الدالة `selfTest` → **Run** → شوف الـ Execution log: لازم `TG_TOKEN/GEMINI_KEY/SHEET_ID` كلهم `true`، والـwebhook مقروء، والـGemini بيرد.
7. ابعت `/start` للبوت من تليجرام. لازم يرد بالترحيب. بعدها اسأله أي سؤال أجهزة، وبعدين قول له «احفظ لي لابتوب ...» وبعدها «اعرض أجهزتي».

> أي تعديل في الكود بعد كده محتاج **Deploy → Manage deployments → تعديل → Version: New version** عشان يشتغل على نفس الـ URL.

---

## 6. إزاي البوت بيشتغل

- تليجرام بيبعت كل رسالة كـ POST JSON على الـ Web App، والدالة `doPost` هي اللي بتستقبلها.
- `/start` → `WELCOME` من `Config` (من غير أي استدعاء AI).
- رسالة من غير نص (صورة/فويس/ملف) → `TEXT_ONLY`.
- نص عادي → `gemini_` بتبعت تعليمات `INSTRUCTIONS` + آخر 8 رسائل من المحادثة (متخزنة في `CacheService` لكل ChatID)، والموديل بيرجع يا رد عادي يا JSON زي `{"action":"save",...}` أو `{"action":"list"}`.
- لو الرد JSON: `saveDevice_` بتضيف صف، أو `listDevices_` بتقرأ صفوف نفس الـ ChatID بس، وبعدها البوت بيبعت النتيجة النصية.
- الموديلات بتتجرب بالترتيب: `gemini-2.5-flash` → `gemini-2.0-flash` → `gemini-flash-latest`، وأول واحد يرد 200 هو اللي بيستخدم.

---

## 7. الأمان

- التوكن ومفتاح Gemini في **Script Properties** بس — مش في الكود، ومش في الريبو، ومش في الـ Chat.
- الـ `ChatID` بيتاخد من `message.chat.id` اللي تليجرام نفسه بيبعته، **مش** من نص الرسالة. يعني مستخدم ميقدرش يقرأ أجهزة مستخدم تاني حتى لو طلب ده في الكلام.
- الردود بتتقطع عند 3,800 حرف (حد تليجرام 4,096).
- `Who has access = Anyone` ضروري عشان تيليجرام يقدر يبعت، فكل طلب لازم يثبت إنه جاي من تيليجرام: الرابط العام مالوش أي أوامر إدارية: `doGet` بيرجّع سطر ثابت، والتسجيل (`installWebhook`) والفحص (`webhookInfo`) بيتشغلوا من محرر Apps Script بس، فمفيش طريقة من برّه تعرف السر ولا تعيد تسجيل الـwebhook. و`doPost` بيقارن قيمة `?s=` في الرابط بالـ`TG_SECRET` قبل أي معالجة، وأي طلب من غير السر أو بسر غلط بيرجع `forbidden` فورًا من غير أي نداء Gemini ولا أي كتابة في الشيت.
- **ليه السر في الرابط مش في هيدر؟** Apps Script web apps مش بتوصّل هيدرز الطلب لـ`doPost` (اتأكدنا عمليًا: `e.headers` بيجي فاضي)، فالحل المتاح هو سر في رابط الـwebhook نفسه. الرابط مش منشور في أي مكان، وتيليجرام هو اللي بيحتفظ بيه.
- الـupdates المتكررة بتتمنع: كل `update_id` بيتسجل 6 ساعات، فلو تيليجرام أعاد نفس الرسالة البوت مش بيرد مرتين.
- لو التوكن اتكشف: BotFather → `/mybots` → البوت → **API Token** → **Revoke current token** → خد التوكن الجديد وحطه في `TG_TOKEN` (عن طريق الخزنة، مش في الشات)، وبعدها شغّل `installWebhook` و`botIdentity` من المحرر.
- لو السر اتكشف: غيّر `TG_SECRET` لقيمة جديدة وشغّل `installWebhook` تاني — ده بيلغي السر القديم فورًا.
- **اللوجات منظّفة**: كل الدوال اللي بتطبع ردود تيليجرام بتمر على `scrub_` اللي بيحوّل السر والتوكن لـ`***` قبل الطباعة، فاللوج مش بيحتوي على أي رابط فيه سر.

---

## 8. حدود الخطط المجانية

- **Apps Script**: حصة `URL Fetch` يومية (~20,000 استدعاء على الحساب المجاني)، ووقت تنفيذ أقصى 6 دقايق للتنفيذ الواحد، و`CacheService` بيحتفظ بتاريخ المحادثة 6 ساعات كحد أقصى.
- **Gemini free tier**: فيه حدود طلبات في الدقيقة/اليوم على الموديل المجاني. لو عدّيت الحد، البوت بيرد «الخدمة مش متاحة دلوقتي».
- **Telegram Bot API**: مجاني بالكامل، مفيش سقف عملي للاستخدام الشخصي.
- **Google Sheets**: مجاني، بس الكتابة المتزامنة الكتير بطيئة — مناسب للاستخدام الشخصي مش لبوت عام بآلاف المستخدمين.
- المنطقة الزمنية للشيت بتتحكم في شكل عمود `SavedAt` (File → Settings → Time zone).

---

## 9. مسار Make — ليه مش شغال على الخطة المجانية

الدليل الأصلي بيبني نفس البوت على Make (Telegram Watch Updates → Router → Make AI Agent → Telegram Send + أدوات Sheets). اتبنى السيناريو فعلًا واتربط البوت بنجاح، بس **مش بيشتغل على Free**:

- تريجر **Watch Updates** محتاج التفعيل يكون **Immediately as data arrives**، والخطة المجانية بتعرض بس **At regular intervals** (أقل حاجة 15 دقيقة) أو **On demand**.
- كل POST على webhook الموديول رجع `410 — There is no scenario listening for this webhook` في كل الحالات (Active / إعادة تفعيل / Run once)، والـ Scenario History مفيهوش أي تشغيل للرسايل اللي اتبعتت.
- يعني الرسالة مش بتوصل للسيناريو أصلًا، فمهما تظبط الـ Router أو الـ Agent مش هيحصل رد.

السيناريو سايبه **Inactive** وموثّق هنا كمرجع. اللي عايز Make بيحتاج خطة مدفوعة (Core أو أعلى) عشان الـ instant trigger. النسخة الشغالة مجانًا هي Apps Script اللي فوق.

---

## 10. مشاكل شائعة

| المشكلة | راجع إيه |
|---|---|
| البوت مش بيرد خالص | شغّل `webhookInfo` من المحرر: هل الـ URL هو الـ `/exec` الصح؟ آخر خطأ إيه؟ وبعدها `installWebhook` تاني |
| فتح رابط التطبيق في المتصفح بيقول Page Not Found | عادي؛ افتحه من غير أي باراميتر وهتلاقي سطر `AI Tech Advisor bot is running.` |
| `{"ok":false,"error_code":401}` من تليجرام | التوكن غلط أو اتعمل له revoke — حدّث `TG_TOKEN` |
| Gemini بيرجع 400/403 | المفتاح غلط، أو الـ API مش مفعّل، أو عدّيت حدود الـ free tier |
| الصف مش بيتسجل | اسم التبويب `SavedDevices` بالظبط، والهيدر في الصف الأول، و`SHEET_ID` صح |
| البوت ساكت تمامًا بعد ما ظبط السر | `TG_SECRET` مش متسجل في Script Properties، أو الـwebhook اتسجّل بسر قديم — شغّل `installWebhook` من المحرر تاني |
| البوت بيرد مرتين | اتأكد إن النسخة المنشورة فيها `claim_`، واعمل نشر نسخة جديدة |
| البوت بيرد على نفسه أو بيكرر | تاريخ المحادثة في الـ cache؛ استنى 6 ساعات أو امسح الـ cache |
| الرد بطيء | أول استدعاء لـ Gemini بعد فترة سكون بيكون أبطأ |
| التعديل مش ظاهر | لازم New version في الـ deployment |

---

## 11. روابط رسمية

- Apps Script — Web Apps: <https://developers.google.com/apps-script/guides/web>
- Apps Script — ContentService: <https://developers.google.com/apps-script/reference/content/content-service>
- Apps Script — PropertiesService: <https://developers.google.com/apps-script/reference/properties/properties-service>
- Telegram Bot API — setWebhook: <https://core.telegram.org/bots/api#setwebhook>
- Gemini API — generateContent: <https://ai.google.dev/api/generate-content>
- Google AI Studio — API keys: <https://aistudio.google.com/apikey>
- Make: Telegram-triggered AI agent (الطريقة اللي مش شغالة على Free): <https://help.make.com/telegram-triggered-ai-agent>
