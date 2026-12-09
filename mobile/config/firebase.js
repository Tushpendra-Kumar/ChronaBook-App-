import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  OAuthProvider, 
  GithubAuthProvider, 
  FacebookAuthProvider 
} from 'firebase/auth';

export const firebaseConfig = {
  apiKey: "AIzaSyBPTJFPjFWmk62Xe-S8MGwILyqDRJoW_dM",
  authDomain: "chronabook-3cdbd.firebaseapp.com",
  projectId: "chronabook-3cdbd",
  storageBucket: "chronabook-3cdbd.firebasestorage.app",
  messagingSenderId: "471101528252",
  appId: "1:471101528252:web:52651705539d502fbed8b9",
  measurementId: "G-JVP9JZPK3N"
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);

// Provider instances
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('profile');
googleProvider.addScope('email');

export const githubProvider = new GithubAuthProvider();
githubProvider.addScope('user:email');

export const facebookProvider = new FacebookAuthProvider();
facebookProvider.addScope('email');

export const appleProvider = new OAuthProvider('apple.com');
appleProvider.addScope('email');
appleProvider.addScope('name');

export default app;
