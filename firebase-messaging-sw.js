importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js','https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js','/firebase-config.js');
firebase.initializeApp(self.FIREBASE_CONFIG);
firebase.messaging().onBackgroundMessage(p=>self.registration.showNotification(p.notification?.title||'Уведомление',{body:p.notification?.body}));
