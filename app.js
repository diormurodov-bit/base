const $ = s => document.querySelector(s);
const cfg = self.FIREBASE_CONFIG;
const ready = cfg && !/YOUR_/.test(cfg.apiKey);
let mode = 'in', auth, db, storage, user;

const say = (t, ok, el = '#msg') => { const m = $(el); m.textContent = t; m.className = 'msg' + (ok ? ' ok' : ''); };
const errText = e => ({
  'auth/invalid-email': 'Проверьте адрес почты.',
  'auth/invalid-credential': 'Неверная почта или пароль.',
  'auth/wrong-password': 'Неверная почта или пароль.',
  'auth/user-not-found': 'Аккаунт не найден — зарегистрируйтесь.',
  'auth/email-already-in-use': 'Эта почта уже зарегистрирована — войдите.',
  'auth/weak-password': 'Пароль короче 6 символов.',
  'auth/too-many-requests': 'Слишком много попыток. Подождите немного.',
  'auth/popup-closed-by-user': 'Окно Google закрыто.'
}[e.code] || e.message);

function setMode(m) {
  mode = m;
  $('#t-in').setAttribute('aria-selected', m === 'in'); $('#t-up').setAttribute('aria-selected', m === 'up');
  $('#nameBox').hidden = m === 'in'; $('#go').textContent = m === 'in' ? 'Войти' : 'Создать аккаунт';
  $('#pass').autocomplete = m === 'in' ? 'current-password' : 'new-password'; say('');
}
$('#t-in').onclick = () => setMode('in'); $('#t-up').onclick = () => setMode('up');

async function ensureUser(u, name) {
  const ref = db.doc('users/' + u.uid), snap = await ref.get();
  const base = { email: u.email, displayName: name || u.displayName || '', photoURL: u.photoURL || '', lastLoginAt: firebase.firestore.FieldValue.serverTimestamp() };
  if (!snap.exists) await ref.set({ ...base, agentPrompt: '', videos: [], pushTokens: [], createdAt: firebase.firestore.FieldValue.serverTimestamp() });
  else await ref.update(base);
}

async function showApp(u) {
  user = u; $('#auth').hidden = true; $('#app').hidden = false;
  const d = (await db.doc('users/' + u.uid).get()).data() || {};
  $('#hello').textContent = 'Привет, ' + (d.displayName || u.displayName || 'друг');
  $('#mail').textContent = u.email; $('#ava').src = d.photoURL || u.photoURL || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';
  $('#agent').value = d.agentPrompt || '';
}

async function upload(file, path, el) {
  const task = storage.ref(path).put(file, { contentType: file.type });
  task.on('state_changed', s => say('Загрузка ' + Math.round(100 * s.bytesTransferred / s.totalBytes) + '%', true, el));
  await task; return task.snapshot.ref.getDownloadURL();
}

if (!ready) { $('#setup').hidden = false; $('#go').disabled = $('#google').disabled = true; }
else {
  firebase.initializeApp(cfg);
  auth = firebase.auth(); db = firebase.firestore(); storage = firebase.storage();
  // Без localStorage: сессия живёт только в текущей вкладке (замените на NONE, чтобы не хранить совсем).
  auth.setPersistence(firebase.auth.Auth.Persistence.SESSION).then(() => auth.onAuthStateChanged(u => u ? showApp(u) : ($('#app').hidden = true, $('#auth').hidden = false)));

  $('#form').onsubmit = async e => {
    e.preventDefault(); $('#go').disabled = true; say('');
    try {
      const email = $('#email').value.trim(), pass = $('#pass').value;
      if (mode === 'up') {
        const name = $('#name').value.trim(), c = await auth.createUserWithEmailAndPassword(email, pass);
        if (name) await c.user.updateProfile({ displayName: name });
        await ensureUser(c.user, name);
      } else { const c = await auth.signInWithEmailAndPassword(email, pass); await ensureUser(c.user); }
    } catch (x) { say(errText(x)); } finally { $('#go').disabled = false; }
  };
  $('#google').onclick = async () => { try { const c = await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); await ensureUser(c.user); } catch (x) { say(errText(x)); } };
  $('#reset').onclick = async () => {
    const email = $('#email').value.trim(); if (!email) return say('Введите почту, и мы пришлём ссылку для сброса.');
    try { await auth.sendPasswordResetEmail(email); say('Ссылка для сброса отправлена на ' + email, true); } catch (x) { say(errText(x)); }
  };
  $('#out').onclick = () => auth.signOut();

  $('#save').onclick = async () => {
    try { await db.doc('users/' + user.uid).update({ agentPrompt: $('#agent').value }); say('Промт сохранён', true, '#msg2'); } catch (x) { say(errText(x), false, '#msg2'); }
  };
  $('#photo').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const url = await upload(f, `users/${user.uid}/avatar`, '#msg2'); await user.updateProfile({ photoURL: url }); await db.doc('users/' + user.uid).update({ photoURL: url }); $('#ava').src = url; say('Фото обновлено', true, '#msg2'); } catch (x) { say(errText(x), false, '#msg2'); }
  };
  $('#video').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const url = await upload(f, `users/${user.uid}/videos/${Date.now()}-${f.name}`, '#msg2'); await db.doc('users/' + user.uid).update({ videos: firebase.firestore.FieldValue.arrayUnion({ url, name: f.name }) }); say('Видео загружено', true, '#msg2'); } catch (x) { say(errText(x), false, '#msg2'); }
  };
  $('#push').onclick = async () => {
    try {
      if (!firebase.messaging.isSupported()) return say('Этот браузер не поддерживает push.', false, '#msg2');
      if (await Notification.requestPermission() !== 'granted') return say('Уведомления запрещены в настройках браузера.', false, '#msg2');
      const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
      const token = await firebase.messaging().getToken({ vapidKey: self.FIREBASE_VAPID_KEY, serviceWorkerRegistration: reg });
      await db.doc('users/' + user.uid).update({ pushTokens: firebase.firestore.FieldValue.arrayUnion(token) });
      say('Push включены', true, '#msg2');
    } catch (x) { say(errText(x), false, '#msg2'); }
  };
}
