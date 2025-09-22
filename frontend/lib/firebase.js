import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyA2WFSZ0S2l6GYR5zuK1pC5dWM9iPsdYk0",
  authDomain: "pontual-4d95b.firebaseapp.com",
  projectId: "pontual-4d95b",
  storageBucket: "pontual-4d95b.firebasestorage.app",
  messagingSenderId: "655196134871",
  appId: "1:655196134871:android:5ca715943314f9e2283f92"
};

// Initialize Firebase
let app;
if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

// Initialize Firebase Auth
export const auth = getAuth(app);
export default app;