# Вход (Firebase + Vercel)

Страница входа: почта/пароль, Google, сброс пароля. Пользователи в Firestore (`users/{uid}`), фото и видео в Storage, промт для ИИ-агента и push-токены сохраняются в профиле. Без localStorage.

## Подключение Firebase
1. Firebase Console → создайте проект → Authentication: включите Email/Password и Google.
2. Создайте Firestore и Storage, вставьте `firestore.rules` и `storage.rules`.
3. Project settings → Web app → скопируйте конфиг в `firebase-config.js`; для push добавьте VAPID-ключ.
4. Authentication → Settings → Authorized domains: добавьте домен Vercel.

## GitHub и Vercel
```bash
git remote add origin https://github.com/<you>/vhod.git
git push -u origin main
```
Vercel → Add New Project → выберите репозиторий (Framework: Other). Каждый push в `main` деплоится сам.
