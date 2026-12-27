/* ============================================================================
   Конфігурація Firebase Web App для реальної SMS-реєстрації (Firebase Phone Auth)
   Щоб увімкнути справжні SMS на телефон клієнта:
   1. Відкрийте Firebase Console → проєкт chill-go-4efcf → Project Settings → Your apps → Web App.
   2. Скопіюйте apiKey, authDomain, appId нижче.
   3. У Firebase Console → Authentication → Sign-in method → увімкніть «Phone».
   4. У Authentication → Settings → Authorized domains додайте: c93372038-lab.github.io
   Поки apiKey порожній — працює резервний демо-вхід (4-значний код на екрані).
   Примітка: ці поля — публічний ідентифікатор клієнта; захист даних забезпечують
   Firebase Realtime Database Rules (файл database.rules.json) та App Check.
   ============================================================================ */
window.CHILLGO_FIREBASE_WEB_CONFIG = {
  apiKey: '',
  authDomain: 'chill-go-4efcf.firebaseapp.com',
  databaseURL: 'https://chill-go-4efcf-default-rtdb.firebaseio.com',
  projectId: 'chill-go-4efcf',
  appId: ''
};
