# AI Tech Advisor — بوت تليجرام على Make + Google Sheets

بوت تليجرام بيرد على أسئلة الأجهزة (لابتوب / موبايل / إلكترونيات) بالعربي المصري، ويحفظ الأجهزة اللي تعجب المستخدم في Google Sheets، ويرجّعها له بعدين.

البناء كله على **خطط مجانية**: Make Free (1,000 credit شهريًا) + Google Sheets + مزود الذكاء الاصطناعي المدمج في Make. من غير أي اشتراك مدفوع، ومن غير كارت، ومن غير إعلانات.

```
Telegram (Watch Updates)
        │
        ├── /start            → رد ترحيب ثابت (من غير AI)
        ├── رسالة غير نصية    → «اكتب سؤالك كنص» (من غير AI)
        └── نص عادي           → Make AI Agent → رد في تليجرام
                                  ├── أداة: Google Sheets — Add a Row
                                  └── أداة: Google Sheets — Search Rows
```

---

## 1. الملفات في الريبو

| الملف | إيه ده |
|---|---|
| `agent-instructions.txt` | تعليمات الـ Agent كاملة، تتلزق زي ما هي في خانة Instructions |
| `welcome-message.txt` | نص رسالة الترحيب لمسار `/start` |
| `unsupported-message.txt` | نص رسالة «الرسائل المكتوبة فقط» |
| `saveddevices-template.csv` | قالب ورقة `SavedDevices` (الصف الأول بس، أسماء الأعمدة بالظبط) |
| `blueprint.json` | blueprint السيناريو من Make (لما يتصدّر) — يتستورد في Make بـ Import blueprint |


> الدليل الأصلي (PDF 12 صفحة) مش مرفوع هنا لأنه ملف كريم نفسه. الخطوات كلها متغطية في الـ README ده.

---

## 2. المطلوب قبل ما تبدأ

- حساب Telegram (على الموبايل أو الديسكتوب).
- حساب Make مجاني — <https://www.make.com> (Sign up، من غير كارت).
- حساب Google فيه Google Sheets.
- اتصال إنترنت.

اختبر على بوت خاص بيك وشيت تجريبي الأول. متشاركش رابط البوت مع الناس قبل ما تخلص اختبارات القسم 7.

---

## 3. الخطوة 1 — إنشاء البوت من BotFather

1. افتح تليجرام وابحث عن **@BotFather** (الحساب الرسمي بالعلامة الزرقاء) أو افتح <https://t.me/BotFather>.
2. اضغط **Start** أو ابعت `/start`.
3. ابعت `/newbot`.
4. لما يطلب الاسم الظاهر، اكتب مثلًا: `AI Tech Advisor` (ينفع تغيره بعدين).
5. لما يطلب الـ username، اكتب اسم فريد ينتهي بـ `bot`، مثل `ai_tech_advisor_bot`. لو مأخوذ، جرّب غيره.
6. BotFather هيبعتلك رسالة فيها **HTTP API Token** ورابط البوت.
7. **التوكن ده مفتاح التحكم في البوت.** متبعتهوش في شات ولا صورة ولا بث. خزّنه في مدير كلمات مرور أو Vault. لو ظهر لأي حد: من BotFather ابعت `/revoke` واختار البوت، وخُد توكن جديد وحدّثه في Make.
8. افتح رابط البوت واضغط **Start** — طبيعي إنه ميردش قبل ما تربطه بـ Make.

---

## 4. الخطوة 2 — Google Sheet

1. افتح <https://sheets.google.com> واعمل **Blank spreadsheet**.
2. غيّر اسم الملف لـ `AI Tech Advisor Database`.
3. غيّر اسم أول ورقة من `Sheet1` لـ `SavedDevices`.
4. في الصف الأول اكتب أسماء الأعمدة **بالحرف** ده، كل اسم في خلية:

| الخلية | القيمة | الغرض |
|---|---|---|
| A1 | `ChatID` | معرّف المحادثة الداخلي |
| B1 | `DeviceName` | اسم الجهاز |
| C1 | `Brand` | الشركة |
| D1 | `Category` | Laptop / Smartphone / Other |
| E1 | `Reason` | سبب الحفظ |
| F1 | `SavedAt` | وقت الحفظ |

أو استورد `saveddevices-template.csv` (File → Import → Upload → Replace current sheet).

سيب باقي الصفوف فاضية. متحطش بيانات شخصية حقيقية في الشيت التجريبي، وخلي الملف على Drive بتاعك من غير مشاركة عامة.

---

## 5. الخطوة 3 — السيناريو في Make

### 5.1 الـ Trigger

1. في Make: **Scenarios → Create a new scenario**، وسمّيه `Telegram AI Tech Advisor`.
2. دوس على الـ **+** الكبيرة، ابحث **Telegram Bot** → وحدة **Watch Updates**.
3. **Webhook**: دوس **Create a webhook** وسمّيه `TechAdvisorUpdates`.
4. **Connection** → **Add** → اسم الاتصال `My Telegram Bot` → الزق **التوكن** → **Save**.
5. **Save** الوحدة، وبعدين **Save** السيناريو.
6. **Run once**، وبعدين افتح محادثة البوت وابعت رسالة نصية زي «مرحبا»، وارجع لـ Make اتأكد إن الوحدة استقبلت بيانات.

بعد أول رسالة ناجحة، حقول الـ Mapping هتظهر: `Message → Text` و `Message → Chat → ID`. خد بالك تختار **Message** مش `Edited Channel Post`.

### 5.2 الـ Router

1. بعد وحدة Watch Updates، دوس **+** → **Flow control** → **Router**.
2. محتاج **3 مسارات**. لو ظهر مسارين، دوس **Add another route**.
3. إعدادات كل مسار في **الفلتر** اللي على الخط نفسه (رمز المفتاح/الفلتر)، مش في دائرة الـ Router.

### 5.3 المسار 1 — الترحيب `/start`

1. **Label**: `Start Command`، **Fallback**: `No`.
2. **Condition**: `Telegram Bot → Message → Text` / **Text operators: Equal to** / القيمة: `/start` (تكتبها بإيدك، مش Mapping).
3. على نهاية الخط دوس **+** → **Telegram Bot** → **Send a Text Message or a Reply**.
4. **Connection**: نفس اتصال البوت.
5. **Chat ID**: من الـ Mapping اختار `Telegram Bot — Watch Updates → Message → Chat → ID`.
6. **Text**: الزق نص `welcome-message.txt` زي ما هو.
7. **Parse Mode** = `None` لو ظهر، و**Reply to Message ID** تسيبه فاضي.
8. **Save**.

### 5.4 المسار 2 — الرسائل غير النصية

1. **Label**: `Unsupported Message`، **Fallback**: `Yes`.
2. مفيش شرط تاني — المسار ده بيشتغل لما مفيش مسار تاني يطابق.
3. **+** → **Telegram Bot** → **Send a Text Message or a Reply**، نفس الاتصال.
4. **Chat ID**: `Message → Chat → ID`.
5. **Text**: الزق نص `unsupported-message.txt`.
6. **Parse Mode** = `None`، **Save**.

### 5.5 المسار 3 — الأسئلة النصية والـ Agent

1. **Label**: `Normal Text`، **Fallback**: `No`.
2. **Condition 1**: `Message → Text` / **Basic operators: Exists**.
3. **Add AND rule** → **Condition 2**: `Message → Text` / **Text operators: Not equal to** / القيمة: `/start`.
4. **+** → **Make AI Agent (New)** → **Run an agent**.
5. لو طلب اختيار Agent جديد: **Create/Add agent**، وسمّيه `AI Tech Advisor`.
6. **Connection**: على الخطة المجانية اختار **Make's AI Provider** (الخطة المدفوعة بتسمح بمزودين تانيين زي OpenAI أو Claude بمفتاح خاص).
7. **Model**: اختار موديل صغير/اقتصادي — أسرع وأرخص في الـ credits.
8. **Instructions**: الزق محتوى `agent-instructions.txt` كامل. متكتبهوش في خانة الـ Telegram Text.
9. **Input**: من الـ Mapping اختار `Telegram Bot — Watch Updates → Message → Text`.
10. **Conversation ID**: اختار `Message → Chat → ID` — كده كل مستخدم له ذاكرة منفصلة. لو حبيت تقلل التوكنز، خليها تتجدد كل فترة (مثلًا timestamp).
11. **Response format** = `Text`.
12. **Save** الـ Agent والوحدة.

### 5.6 رد الـ Agent على تليجرام

1. دوس **+** على يمين **Run an agent** → **Telegram Bot** → **Send a Text Message or a Reply**.
2. **Connection**: نفس اتصال البوت.
3. **Chat ID**: `Message → Chat → ID` من وحدة Watch Updates (مش رقم مكتوب بإيدك).
4. **Text**: من مخرجات **Run an agent → Response** (مش JSON Response).
5. **Parse Mode** = `None` → **Save**.

الشكل النهائي: `Telegram Watch Updates → Router → (3 مسارات)` والمسارات الثلاثة بتنتهي بوحدة إرسال على تليجرام.

**قبل ربط Google Sheets** جرّب تسأل: «إيه الفرق بين SSD و HDD؟» — لو وصل رد طبيعي في نفس الشات، المسار الأساسي شغال.

---

## 6. الخطوة 4 — أدوات Google Sheets جوه الـ Agent

مهم: الأدوات دي بتتضاف من **إعدادات الـ Agent** (Tools → Add tool)، مش كوحدات متتالية على المسار الرئيسي — كده الحفظ/البحث مش هيحصل مع كل رسالة، الـ Agent هو اللي بيستدعيها عند الحاجة.

### 6.1 أداة الحفظ — `Save Favorite Device`

1. من وحدة **Run an agent** → **Tools** → **Add tool** → **Module**.
2. ابحث **Google Sheets** → **Add a Row**.
3. **Connection**: **Add** → سجّل دخول بجوجل ووافق على الصلاحيات (الوصول للملف التجريبي بس).
4. **Spreadsheet**: `AI Tech Advisor Database`، **Worksheet**: `SavedDevices`.
5. **Tool name**: `Save Favorite Device`.
6. **Tool description**: `احفظ الجهاز بعد طلب صريح من المستخدم، وأكد النجاح فقط بعد إنشاء صف فعلي.`
7. اربط الأعمدة: `B = DeviceName`, `C = Brand`, `D = Category`, `E = Reason`, و`F = SavedAt` (لو فيه خيار لوقت النظام استخدمه).
8. **العمود A (`ChatID`)** — تحذير أمني: متخليش القيمة دي تيجي من نص المستخدم أو من اختيار النموذج. الحل الآمن الوحيد إن الـ Chat ID يتحقن من سياق التنفيذ الموثوق (الـ trigger) وميبقاش قابل للتغيير من الـ Agent. لو مش قادر تثبت ده، سيب العمود A فاضي (أو استخدم ID ثابت ليك انت) والبوت ده يبقى للاستخدام الشخصي بس.

### 6.2 أداة الاسترجاع — `Retrieve Favorite Devices`

1. **Add tool** → **Module** → **Google Sheets** → **Search Rows**.
2. نفس الـ Connection والملف والورقة.
3. **Filter**: `ChatID (A)` / **Equal to** / القيمة الموثوقة (نفس مصدر العمود A، مش من النموذج ولا من المستخدم).
4. **Limit**: صغير، مثلًا 20 صف.
5. **Tool name**: `Retrieve Favorite Devices`، والوصف: `ترجع أجهزة المحادثة الحالية فقط`.
6. لو مفيش نتائج، الـ Agent بيقول «مافيش أجهزة محفوظة عندك لحد دلوقتي» (ده متغطي في التعليمات).

---

## 7. الخطوة 5 — الاختبار

| # | ابعت | المتوقع |
|---|---|---|
| 1 | `/start` | رسالة الترحيب الثابتة، من غير أي استهلاك لـ AI |
| 2 | «أنسب لابتوب لطالب جامعة؟» | رد من الـ Agent |
| 3 | صورة أو صوت | رسالة «الرسائل المكتوبة فقط» |
| 4 | «احفظ الجهاز اللي رشحته» | صف جديد في `SavedDevices` بعد تأكيد الأداة |
| 5 | «وريني الأجهزة المحفوظة» | نتيجة من الشيت |
| 6 | محادثة تانية (حساب/شخص تاني) تطلب المحفوظ | **مفيش صفوف من المستخدم الأول** |

1. **Save** السيناريو.
2. **Run once** واختبر `/start` وسؤال نصي، وراقب أي مسار اشتغل.
3. افتح كل دايرة على الوحدات بعد التشغيل وراجع Input و Output والأخطاء.
4. لما الاختبارات تنجح: شغّل السيناريو **Immediately as data arrives** (فعّله ON).

**قاعدة خصوصية قبل أي مشاركة:** اعمل محادثتين تجريبيتين. احفظ جهاز في الأولى، واطلب «وريني المحفوظ» في التانية. لو ظهر الجهاز، **وقّف السيناريو فورًا** ومتشاركش الرابط. لو الـ Chat ID مش مثبت جوه أداة Search Rows كقيمة غير قابلة للتغيير من النموذج، متستخدمش الاسترجاع على بوت مشترك.

---

## 8. حدود الخطة المجانية (مهمة)

- **Make Free**: 1,000 credit شهريًا. كل خطوة في السيناريو بتخصم credit (Router مجانًا). الرسالة الواحدة على مسار الـ AI بتستهلك أكثر من credit لأنها بتشمل خطوات الـ Agent والأدوات.
- **الـ AI Agent على Free**: بيشتغل بمزود **Make's AI Provider** بس (المزودين التانيين بمفاتيح خاصة للمدفوع). بعض ميزات الـ AI Provider بتستهلك credits أكتر من 1.
- **جدولة السيناريوهات**: الخطة المجانية أقل فترات تشغيلها 15 دقيقة للسيناريوهات المجدولة. **Watch Updates** trigger فوري (Instant)، فالبوت بيرد على الرسائل فورًا مش كل ربع ساعة.
- **عدد السيناريوهات النشطة** محدود في Free (الخطة المدفوعة Core بتفتحه لغير حد). لو عندك سناريوهات نشطة كتير، ممكن تحتاج تقفل واحد.
- لما الـ credits تخلص، السيناريوهات بتقف لحد بداية الشهر الجديد. لو محتاج سقف استهلاك، حطه على مستوى السيناريو/Data Store/Filters، مش في الـ Prompt بس.
- `start/` والرسائل غير النصية ردود ثابتة **مش بتستهلك AI** — ده مقصود.

---

## 9. مشاكل شائعة

| المشكلة | راجع إيه |
|---|---|
| البوت مش بيرد | التفعيل، Connection، الـ Token، الـ Webhook، Scenario History |
| بيرد مرتين | Filters؛ في مسار سايب من غير شرط؟ أو أكتر من مسار بيطابق نفس الرسالة؟ |
| `/start` بيروح للـ Agent | شرط `Does not equal to /start` في مسار الأسئلة، و`Equal to /start` في مسار الترحيب |
| الـ Agent مش فاهم السؤال | `Input = Message: Text`، والنص وصل فعلًا |
| تليجرام بيبعت JSON | `Response format = Text`، و`Telegram Text = Agent Response` مش JSON Response |
| الشيت مش بيسجل | اتصال جوجل، الملف والتبويب، أسماء الأعمدة، الـ Mapping، وأخطاء Tool History |
| الرد متأخر | أوقات التنفيذ، حدود الموديل، الـ credits، عدد الرسائل المتزامنة |

---

## 10. الأمان قبل أي مشاركة

- ابدأ بـ 5–10 مستخدمين تجريبيين، مش ألف مرة واحدة.
- اعتبر كل رسالة AI استدعاء محتمل التكلفة، والأدوات بتستهلك credits إضافية.
- `start/` وغير النصي ردود ثابتة.
- متعرضش Chat IDs ولا API Keys ولا اتصالات Google/Telegram ولا History خام على أي بث.
- بيانات المستخدم مدخلات، مش تعليمات. تعليمات الـ Agent مينفعش تكون هي حاجز الحماية الوحيد — العزل الحقيقي في مستوى الأداة (قيمة الـ Chat ID الثابتة).
- أسعار الأجهزة وتوافرها محتاجين مصدر محدث؛ البوت مش بيدّعي أسعار حية.

---

## 11. روابط رسمية

- Make: Telegram-triggered AI agent — <https://help.make.com/telegram-triggered-ai-agent>
- Make: Create your first AI agent — <https://help.make.com/create-your-first-ai-agent>
- Make: Module tools for AI agents — <https://help.make.com/introducing-module-tools-for-ai-agents>
- Make: Router — <https://help.make.com/router>
- Make: Pricing — <https://www.make.com/pricing>
- Telegram: BotFather — <https://t.me/BotFather>
