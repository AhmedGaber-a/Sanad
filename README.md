# Elite Synergy

منصة لطلاب كليات الحاسبات والمعلومات وإدارة الأعمال: ملف مهني، مشاريع عملية وفرق، مجتمع أكاديمي، وتبادل مهارات بين الطلبة.

- **الموقع المنشور:** يُنشر تلقائياً من فرع `site-polish` على Vercel.
- **الفروع:** كل تعديل جديد يبدأ من فرع منفصل ويُفتح عليه Pull Request (انظر [CONTRIBUTING.md](./CONTRIBUTING.md)).

## المكدس التقني

| الطبقة | التقنية |
| --- | --- |
| الواجهة والـ API | Next.js 14 (App Router)، React 18، Tailwind CSS |
| قاعدة البيانات | PostgreSQL على Neon عبر Prisma |
| الملفات | Vercel Blob (رفع مباشر من المتصفح) |
| المصادقة | JWT في كوكي httpOnly، وbcryptjs لكلمات السر |
| البريد | Gmail (Nodemailer) أو Resend |
| الذكاء الاصطناعي | Google Gemini (فلترة المجتمع وامتحانات المهارات) |

## التشغيل المحلي

المتطلبات: Node.js 18.18 أو أحدث، وقاعدة بيانات Postgres (Neon أو محلية).

```bash
npm install
cp .env.example .env.local      # وبعدين املا القيم
npx prisma migrate deploy        # تطبيق الترحيلات على قاعدة البيانات
npm run db:seed                  # بيانات تجريبية (اختياري)
npm run dev                      # http://localhost:3000
```

## أوامر مفيدة

| الأمر | الوظيفة |
| --- | --- |
| `npm run dev` | تشغيل بيئة التطوير |
| `npm run build` | توليد Prisma client وبناء الإنتاج |
| `npm run lint` | فحص الكود |
| `npm run db:migrate` | إنشاء ترحيل جديد بعد تغيير الـ schema (محلياً) |
| `npm run db:deploy` | تطبيق الترحيلات على قاعدة الإنتاج |
| `npm run db:seed` | بيانات تجريبية |

## هيكل المشروع

```
prisma/            schema.prisma والترحيلات وseed
src/app/           الصفحات (App Router)
src/app/api/       الـ API routes
src/components/    مكونات الواجهة
src/lib/context/   السياقات (اللغة، المصادقة، رفع الملفات)
src/lib/services/  المنطق المشترك (المصادقة، ERP، الذكاء الاصطناعي، البريد)
src/lib/i18n/      الترجمات (en.ts وar.ts)
middleware.ts      حجب شبكات الـ VPN والبروكسي
```

## الأدوار

- **التحديد من الإيميل الجامعي (`@fa-hists.edu.eg`)، بيتحدد وقت التسجيل:**
  - الجزء اللي قبل `@` أرقام بس (مثلاً `20230145@`) ➜ **طالب** (`STUDENT`).
  - الجزء اللي قبل `@` فيه حروف (مثلاً `ahmed.gaber@`) ➜ **دكتور** (`INSTRUCTOR`).
- **الدكتور:** بيشوف `/instructor/grading`: المشاريع العملية (فردي وجماعي) من 20، وتبادل المهارات من 10.
- **موظف ERP:** حساب منفصل تماماً عن الموقع (جدول `ErpStaff`). الصلاحيات: `STAFF` للقراءة، `REVIEWER` للمراجعة والنقاط والمجتمع، `ADMIN` لإدارة الموظفين.

## النشر

- كل Push لفرع `site-polish` يتحول لنشر إنتاج على Vercel.
- كل فرع آخر وكل Pull Request يحصل على Preview Deploy مستقل من Vercel (رابط للتجربة قبل الدمج).
- الترحيلات لا تتطبق تلقائياً: شغّل `npm run db:deploy` على قاعدة الإنتاج قبل ما ينزل كود يعتمد على تغيير جديد في الـ schema.

## متغيرات البيئة

القائمة الكاملة مع الشرح في [.env.example](./.env.example). القيم الحساسة (JWT_SECRET، ERP_*، مفاتيح الـ API) **ما تتكتبش في الكود أبداً** وما تترفعش على GitHub.
