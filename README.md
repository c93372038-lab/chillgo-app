# ChillGo · Рівне

Екосистема доставки їжі у Рівному (4 синхронізовані веб-додатки через Firebase Realtime Database).

## Посилання (GitHub Pages)

- **Хаб (усі додатки):** https://c93372038-lab.github.io/chillgo-app/
- **Клієнт (PWA):** https://c93372038-lab.github.io/chillgo-app/client/
- **Партнер (Заклад):** https://c93372038-lab.github.io/chillgo-app/partner/
- **Кур’єр:** https://c93372038-lab.github.io/chillgo-app/courier/
- **Модератор / Адмін (PIN `2026`):** https://c93372038-lab.github.io/chillgo-app/admin/

## Налаштування Firebase Console

1. **Захист бази даних (`database.rules.json`)**:
   - Відкрийте Firebase Console → `chill-go-4efcf` → **Realtime Database → Rules**.
   - Вставте вміст файлу [`database.rules.json`](./database.rules.json) та натисніть **Publish**.
   - Це блокує видалення бази, лівий запис поза дозволеними шляхами, XSS-переповнення та фейкові координати поза Рівним.
2. **Справжня SMS-реєстрація (Firebase Phone Auth)**:
   - Firebase Console → **Authentication → Sign-in method** → увімкніть **Phone**.
   - **Authentication → Settings → Authorized domains** → додайте `c93372038-lab.github.io`.
   - **Project Settings → Your apps → Web App** → скопіюйте `apiKey`, `authDomain`, `appId` у [`client/js/firebase-config.js`](./client/js/firebase-config.js).
   - Поки `apiKey` порожній, клієнт автоматично працює на резервному 4-значному демо-коді.
3. **Захист від підміни клієнта (App Check)**:
   - Firebase Console → **App Check** → підключіть reCAPTCHA v3 для веб-додатку та увімкніть Enforcement для Realtime Database.
