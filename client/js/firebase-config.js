/* ============================================================================
   Конфігурація SMS-реєстрації (Firebase Phone Auth або TurboSMS / SMSClub)
   Варіант А (рекомендовано, безкоштовно через Firebase):
   1. Firebase Console → проєкт chill-go-4efcf → Project Settings → Web App.
   2. Вставте apiKey, authDomain, appId нижче.
   3. Authentication → Sign-in method → увімкніть «Phone».
   4. Authentication → Settings → Authorized domains → додайте c93372038-lab.github.io

   Варіант Б (український провайдер TurboSMS / SMSClub / AlphaSMS):
   Вставте URL вашого серверного endpoint (Cloudflare Worker / Cloud Function) у smsWebhookUrl,
   який приймає { action: 'send'|'verify', phone, code? } і тримає API-токен на сервері.
   Поки обидва поля порожні — працює резервний 4-значний код підтвердження + база /users у Firebase.
   ============================================================================ */
window.CHILLGO_FIREBASE_WEB_CONFIG = {
  apiKey: '',
  authDomain: 'chill-go-4efcf.firebaseapp.com',
  databaseURL: 'https://chill-go-4efcf-default-rtdb.firebaseio.com',
  projectId: 'chill-go-4efcf',
  appId: '',
  smsWebhookUrl: ''
};
