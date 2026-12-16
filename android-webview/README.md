# SmilePet Find — Android WebView App

แอป Android WebView สำหรับ `https://smilepet.site/find`

## ฟีเจอร์ที่รองรับ
- เปิดหน้า `https://smilepet.site/find` เต็มจอ (ไม่มีแถบ ActionBar ด้านบน)
- เลือกรูปภาพจากมือถืออัปโหลดเข้าฟอร์มได้สูงสุด 3 รูป (`onShowFileChooser`)
- ขอสิทธิ์ GPS สำหรับปุ่ม **"ใกล้ฉัน"** และ **"ปักหมุดพิกัด"** (`onGeolocationPermissionsShowPrompt`)
- เปิดลิงก์ `tel:`, Google Maps, LINE, Facebook ออกไปที่แอปปลายทางอัตโนมัติ
- ลากหน้าจอลงเพื่อรีเฟรช (`SwipeRefreshLayout`) และกดปุ่ม Back เพื่อย้อนกลับหน้าเว็บ

## วิธี Build เป็นไฟล์ `.apk` หรือ `.aab` (ขึ้น Google Play Store)
1. ติดตั้ง **Android Studio** บนเครื่อง
2. เปิดโฟลเดอร์ `android-webview/` ด้วย Android Studio แล้วรอ Gradle Sync
3. กด **Build → Build Bundle(s) / APK(s) → Build APK(s)** (สำหรับติดตั้งทดสอบ) หรือ **Build → Generate Signed App Bundle / APK** (สำหรับส่งขึ้น Play Store)

> **หมายเหตุสำคัญเรื่อง Google Sign-In & Push Notification:**  
> ใน WebView ปกติของ Android Google จะบล็อกหน้า Login ด้วย Google (`disallowed_useragent`) หากต้องการให้กด **เข้าสู่ระบบด้วย Google** และ **รับ Push Notification** ได้ 100% เหมือน Chrome แนะนำให้ใช้ **TWA (Trusted Web Activity / Bubblewrap)** ห่อ PWA `https://smilepet.site/manifest.json` ขึ้น Play Store แทนครับ
