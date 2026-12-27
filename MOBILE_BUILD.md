# دليل تحويل لعبة **سَراب** إلى تطبيق Android و iOS

المشروع جاهز بالكامل للتحويل باستخدام **Capacitor** (مضبوط داخل `capacitor.config.ts`).

## 1. المتطلبات على جهازك
- **Node.js** (الإصدار 20 أو أحدث)
- **لأندرويد**: Android Studio
- **لآيفون / iPad**: جهاز Mac مع Xcode

## 2. خطوات التجهيز (مرة واحدة)
بعد تصدير المشروع إلى GitHub وتنزيله على جهازك:

```bash
npm install
npm run build
npm install @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios
```

## 3. فتح المشروع وبناء التطبيق

### أندرويد (ملف APK أو Google Play `.aab`)
```bash
npm run cap:android
```
من داخل **Android Studio**:
- للتجربة كـ **APK**: `Build → Build Bundle(s) / APK(s) → Build APK(s)`
- للنشر على **Google Play**: `Build → Generate Signed Bundle / APK → Android App Bundle`

### آيفون (App Store / TestFlight)
```bash
npm run cap:ios
```
من داخل **Xcode**:
- اختر حساب المطور من **Signing & Capabilities**
- شغّل اللعبة على جهازك أو ارفعها عبر **Product → Archive**

## 4. تحديث اللعبة بعد أي تعديل
```bash
npm run cap:sync
```

## 5. خيار سريع لأندرويد بدون Android Studio
بعد نشر اللعبة عبر زر **Publish**، يمكنك إدخال الرابط المباشر في موقع **PWABuilder** (https://www.pwabuilder.com) لتوليد حزمة أندرويد جاهزة للتثبيت أو الرفع على Google Play.
