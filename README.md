# SmartBuild - Home Construction Budget Estimator

A premium, modern Single Page Application (SPA) for estimating home construction budgets and requesting custom builder quotes. Built using a **Navy Blue and Vibrant Orange** design system with a clean, fully responsive user interface.

## Features

- **Dynamic Cost Estimator Engine**: Slide or input construction square footage, choose floors, location tiers, and quality standards (Standard, Premium, Luxury) to get a real-time, itemized cost breakdown (Civil/Structure, Finishing, MEP/Fittings, Permits, and Contingencies).
- **Google Sign-In & Email Authentication**: Fully integrated with Firebase Auth, featuring login, registration, password recovery, and email verification states.
- **Dual Bridge Architecture**: 
  - **Demo Mode (Offline/Local Storage)**: If no Firebase API keys are provided in `firebase-config.js`, the app runs in **Demo Mode**, seeding rich dummy data so you can immediately test estimator saving, profile history, user management, and admin dashboards without any setup.
  - **Production Mode (Firebase)**: Provide your credentials, and the site connects to live Firebase Authentication and Firestore database instances.
- **User Dashboard**: View profiles, verification status, and tabs for saved estimate records and submitted quote requests.
- **Admin Dashboard**: Accessible strictly by admin users to monitor registered users, promote/demote administrator rights, view quote request leads, and modify lead statuses (New, Contacted, In Progress, Closed).
- **WhatsApp Direct Integration**: Submitting quote requests or contact inquiries prompts builder connection directly on WhatsApp with pre-formatted project briefs.

---

## File Structure

```text
smart-build v3/
├── index.html          # Core structure, templates, CDN linkages
├── style.css           # Custom responsive styles, animations, variables
├── firebase-config.js  # Firebase configuration and mock fallback detector
├── app.js              # Routing, calculations, auth handlers, and dashboards
└── README.md           # Instructions and documentation
```

---

## Getting Started

### 1. Launch Locally
Since the application uses standard frontend technologies (HTML5, CSS3, JavaScript ES6) with hash-based routing (`#home`, `#estimator`, etc.), it can be run in two ways:
* **Option A**: Double click `index.html` to open it directly in any modern browser.
* **Option B**: Run a local development server (e.g. VS Code Live Server, or Python's HTTP server: `python -m http.server 8000`).

### 2. Live Firebase Configuration
To transition from the built-in **Demo Mode** to a live backend, open `firebase-config.js` and replace the placeholder fields in `firebaseConfig` with your actual project keys from the Firebase Console:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

#### Firestore Collections Setup
For live databases, structure your security rules to permit appropriate read/write operations. The database saves documents to four collections:
1. `users` (Document ID = User UID):
   - Fields: `name` (string), `email` (string), `role` (string: "user" | "admin"), `createdAt` (string)
2. `estimates`:
   - Fields: `uid` (string), `projectType` (string), `area` (number), `floors` (number), `quality` (string), `cityType` (string), `totalCost` (number), `createdAt` (string)
3. `leads`:
   - Fields: `uid` (string), `name` (string), `email` (string), `phone` (string), `city` (string), `projectType` (string), `area` (number), `floors` (number), `quality` (string), `timeline` (string), `budget` (string), `message` (string), `status` (string: "New" | "Contacted" | "In Progress" | "Closed"), `createdAt` (string)
4. `contacts`:
   - Fields: `name` (string), `email` (string), `subject` (string), `message` (string), `createdAt` (string)

---

## Testing Highlights in Demo Mode

1. **Test Accounts Provided**:
   - **Admin User**:
     - Email: `admin@smartbuild.com`
     - Password: `admin123`
   - **Standard User**:
     - Email: `user@smartbuild.com`
     - Password: `user123`
2. **Dynamic Role Switcher**:
   When logged into any account in Demo Mode, a **"DEMO BYPASS CONTROLLER"** card appears on the User Dashboard sidebar. Click the toggle to switch your role instantly and test access limits for the **Admin Panel** link in the user navigation dropdown.
3. **Verify Email Bypass**:
   If an account shows "Unverified Account", click "I Have Verified" in the verification banner to simulate completion and update the dashboard status badges.
