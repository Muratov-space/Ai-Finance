# Hamyon AI — Tauri 2.0 Android APK yig'ish qo'llanmasi

Ushbu loyiha **Next.js (App Router) + PostgreSQL + OpenRouter (`nvidia/nemotron-3-ultra-550b-a55b:free`)** asosida ishlaydigan to'liq ilova bo'lib, `src-tauri/` katalogida tayyor **Tauri 2.0 Android** konfiguratsiyasi mavjud.

## Talablar
1. Node.js 20+
2. Rust (`rustup`) va Android targetlar:
   ```bash
   rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
   ```
3. Android Studio (Android SDK, NDK r26+, Java 17)
4. Muhit o'zgaruvchilari: `ANDROID_HOME` va `NDK_HOME`

## Ishga tushirish va APK yaratish
```bash
npm install
npm install -D @tauri-apps/cli@latest
npx tauri android init
```

Android WebView jonli serverga (masalan, HTTPS deploy qilingan backendga) ulanishi uchun `src-tauri/tauri.conf.json` dagi `devUrl` / `frontendDist` qiymatini server URL bilan moslang yoki `out/` statik eksport qiling.

Sinov va yig'ish:
```bash
# Android emulyator/qurilmada ishga tushirish:
npx tauri android dev

# Release APK yaratish:
npx tauri android build --apk
```

## Push bildirishnomalar (Android)
`src/lib/tauri-notify.ts` moduli avtomatik ravishda **Tauri 2.0 `tauri-plugin-notification`** pluginini aniqlaydi (`window.__TAURI_INTERNALS__`). Android qurilmada ishga tushganda barcha oylik analiz ogohlantirishlari va doimiy to'lov eslatmalari mahalliy (native) Android push bildirishnoma sifatida yuboriladi. Brauzerda esa Web Notification API ishlatiladi.
