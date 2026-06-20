/**
 * SmartBuild Estimator - Firebase Configuration
 * 
 * Replace the configuration values below with your actual Firebase project settings.
 */

const firebaseConfig = {
  apiKey: "AIzaSyChumgmpzb7T9kXo3C6HaqopKrbsmc-IKo",
  authDomain: "smartbuild-estimator-33aeb.firebaseapp.com",
  projectId: "smartbuild-estimator-33aeb",
  storageBucket: "smartbuild-estimator-33aeb.firebasestorage.app",
  messagingSenderId: "48516029568",
  appId: "1:48516029568:web:a9d2f11b3cf1c6ee0f1a65"
};

// Initialize Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.firestore();

// Export instances to the window namespace
window.auth = auth;
window.db = db;
