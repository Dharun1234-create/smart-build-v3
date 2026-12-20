/**
 * SmartBuild Cost Estimator - Application Controller (app.js)
 * Implements: Single Page Application Router, Calculation Engine,
 * Firebase authentication/database bridges, dashboards, 
 * WhatsApp integration, and UI state controllers.
 */

// Global Application State
const state = {
  currentUser: null,
  lastEstimate: null,
  activeTab: 'estimates',
  adminUsers: [],
  adminLeads: [],
  adminEstimates: []
};

// ==========================================================================
// NOTIFICATION TOAST SYSTEM
// ==========================================================================
function showToast(title, message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  let iconClass = 'fa-circle-info text-info';
  if (type === 'success') iconClass = 'fa-circle-check text-success';
  if (type === 'error') iconClass = 'fa-circle-xmark text-danger';

  toast.innerHTML = `
    <i class="fa-solid ${iconClass}"></i>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      <div class="toast-message">${message}</div>
    </div>
    <button class="toast-close">&times;</button>
  `;

  // Close action
  toast.querySelector('.toast-close').addEventListener('click', () => {
    toast.classList.add('hide');
    setTimeout(() => toast.remove(), 300);
  });

  container.appendChild(toast);

  // Auto remove
  setTimeout(() => {
    if (toast.parentNode) {
      toast.classList.add('hide');
      setTimeout(() => toast.remove(), 300);
    }
  }, 4000);
}

// ==========================================================================
// CONSTRUCTION CALCULATOR CORE ENGINE
// ==========================================================================
function runCalculations() {
  const projectType = document.getElementById('est-project-type').value;
  const areaInput = document.getElementById('est-area');
  const floors = parseInt(document.getElementById('est-floors').value);
  const cityType = document.getElementById('est-city-type').value;

  const qualityRadio = document.querySelector('input[name="est-quality"]:checked');
  const quality = qualityRadio ? qualityRadio.value : 'standard';

  let area = parseInt(areaInput.value);
  if (isNaN(area) || area < 500) {
    area = 500;
    areaInput.value = 500;
  }
  if (area > 10000) {
    area = 10000;
    areaInput.value = 10000;
  }

  // Base rate per sq ft depending on quality tier (INR rates)
  let baseRate = 1600; // Standard spec
  let distribution = { civil: 0.45, finishing: 0.30, mep: 0.15, permits: 0.06, contingency: 0.04 };

  if (quality === 'premium') {
    baseRate = 2200;
    distribution = { civil: 0.40, finishing: 0.35, mep: 0.15, permits: 0.06, contingency: 0.04 };
  } else if (quality === 'luxury') {
    baseRate = 3200;
    distribution = { civil: 0.35, finishing: 0.45, mep: 0.13, permits: 0.04, contingency: 0.03 };
  }

  // Multiplier adjustments
  // Floors: G = 1.0, G+1 = 1.15, G+2 = 1.25, G+3 = 1.35
  let floorMultiplier = 1.0;
  if (floors === 2) floorMultiplier = 1.15;
  else if (floors === 3) floorMultiplier = 1.25;
  else if (floors === 4) floorMultiplier = 1.35;

  // City: Metro = 1.2, Tier 1 = 1.0, Tier 2 = 0.85
  let cityMultiplier = 1.0;
  if (cityType === 'metro') cityMultiplier = 1.2;
  else if (cityType === 'tier2') cityMultiplier = 0.85;

  // Project Type: villa = 1.1, house = 1.0, duplex = 1.05, apartment = 0.95
  let typeMultiplier = 1.0;
  if (projectType === 'villa') typeMultiplier = 1.1;
  else if (projectType === 'duplex') typeMultiplier = 1.05;
  else if (projectType === 'apartment') typeMultiplier = 0.95;

  // Total Calculation
  const totalCost = Math.round(area * baseRate * floorMultiplier * cityMultiplier * typeMultiplier);

  // Distribute costs
  const civilCost = Math.round(totalCost * distribution.civil);
  const finishingCost = Math.round(totalCost * distribution.finishing);
  const mepCost = Math.round(totalCost * distribution.mep);
  const permitsCost = Math.round(totalCost * distribution.permits);
  const contingencyCost = Math.round(totalCost * distribution.contingency);

  // Update UI Elements
  document.getElementById('calc-total').innerText = formatCurrency(totalCost);

  document.getElementById('calc-civil').innerText = formatCurrency(civilCost);
  document.getElementById('pct-civil').innerText = `${Math.round(distribution.civil * 100)}%`;
  document.getElementById('bar-civil').style.width = `${distribution.civil * 100}%`;

  document.getElementById('calc-finishing').innerText = formatCurrency(finishingCost);
  document.getElementById('pct-finishing').innerText = `${Math.round(distribution.finishing * 100)}%`;
  document.getElementById('bar-finishing').style.width = `${distribution.finishing * 100}%`;

  document.getElementById('calc-mep').innerText = formatCurrency(mepCost);
  document.getElementById('pct-mep').innerText = `${Math.round(distribution.mep * 100)}%`;
  document.getElementById('bar-mep').style.width = `${distribution.mep * 100}%`;

  document.getElementById('calc-permits').innerText = formatCurrency(permitsCost);
  document.getElementById('pct-permits').innerText = `${Math.round(distribution.permits * 100)}%`;
  document.getElementById('bar-permits').style.width = `${distribution.permits * 100}%`;

  document.getElementById('calc-contingency').innerText = formatCurrency(contingencyCost);
  document.getElementById('pct-contingency').innerText = `${Math.round(distribution.contingency * 100)}%`;
  document.getElementById('bar-contingency').style.width = `${distribution.contingency * 100}%`;

  // Render readable specifications metadata
  const typeText = document.getElementById('est-project-type').options[document.getElementById('est-project-type').selectedIndex].text;
  const cityText = document.getElementById('est-city-type').options[document.getElementById('est-city-type').selectedIndex].text;
  const floorsText = document.getElementById('est-floors').options[document.getElementById('est-floors').selectedIndex].text;
  const qualityText = quality.charAt(0).toUpperCase() + quality.slice(1);

  document.getElementById('calc-meta').innerText = `For ${formatNumber(area)} Sq. Ft. (${floorsText}) ${qualityText} Specification ${typeText} in ${cityText}`;

  // Store in memory state
  state.lastEstimate = {
    projectType,
    area,
    floors,
    quality,
    cityType,
    totalCost,
    metaString: document.getElementById('calc-meta').innerText
  };

  // Show "Fill from estimate" button on quote page
  document.getElementById('fill-last-estimate-btn').classList.remove('hidden');
}

function formatCurrency(num) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(num);
}

function formatNumber(num) {
  return new Intl.NumberFormat('en-IN').format(num);
}

// Sync area slider and number input
function syncAreaControls(source) {
  const slider = document.getElementById('est-area-slider');
  const number = document.getElementById('est-area');

  if (source === 'slider') {
    number.value = slider.value;
  } else {
    let val = parseInt(number.value);
    if (isNaN(val)) val = 1800;
    if (val < 500) val = 500;
    if (val > 10000) val = 10000;
    slider.value = val;
  }
  runCalculations();
}

// ==========================================================================
// FIREBASE AUTHENTICATION & DATA INTEGRATION WRAPPERS
// ==========================================================================

// Perform role check and database persistence for current session
function checkAuthRoleAndSync(user, callback, additionalDetails = {}) {
  if (!user) {
    state.currentUser = null;
    localStorage.removeItem('smartbuild_current_user');
    if (callback) callback(null);
    return;
  }

  // Live Firebase Firestore Sync
  const userRef = window.db.collection('users').doc(user.uid);
  userRef.get().then(doc => {
    let userData;
    if (doc.exists) {
      userData = doc.data();
      userData.uid = user.uid;
      state.currentUser = userData;
      localStorage.setItem('smartbuild_current_user', JSON.stringify(userData));
      if (callback) callback(userData);
    } else {
      // Create Firestore user record
      userData = {
        name: user.displayName || "SmartBuild User",
        email: user.email,
        role: "user", // Default role
        createdAt: new Date().toISOString(),
        ...additionalDetails
      };
      userRef.set(userData).then(() => {
        userData.uid = user.uid;
        state.currentUser = userData;
        localStorage.setItem('smartbuild_current_user', JSON.stringify(userData));
        if (callback) callback(userData);
      });
    }
  }).catch(err => {
    console.error("Firestore user sync failed:", err);
    // Fallback local memory
    state.currentUser = {
      uid: user.uid,
      name: user.displayName || "SmartBuild User",
      email: user.email,
      role: "user"
    };
    if (callback) callback(state.currentUser);
  });
}

// Check verification status
function checkEmailVerificationStatus() {
  const vBanner = document.getElementById('verification-banner');
  const dashVerified = document.getElementById('dash-verified-badge');
  const dashUnverified = document.getElementById('dash-unverified-badge');

  if (!state.currentUser) {
    vBanner.classList.add('hidden');
    return;
  }

  let isVerified = false;
  const fbUser = window.auth.currentUser;
  if (fbUser) {
    isVerified = fbUser.emailVerified;
  }

  if (isVerified) {
    vBanner.classList.add('hidden');
    if (dashVerified) dashVerified.classList.remove('hidden');
    if (dashUnverified) dashUnverified.classList.add('hidden');
  } else {
    vBanner.classList.remove('hidden');
    if (dashVerified) dashVerified.classList.add('hidden');
    if (dashUnverified) dashUnverified.classList.remove('hidden');
  }
}

// Resend Email verification
function resendVerificationEmail() {
  const user = window.auth.currentUser;
  if (user) {
    user.sendEmailVerification()
      .then(() => {
        showToast("Email Sent", "A verification link has been sent to " + user.email, "success");
      })
      .catch(err => {
        showToast("Error", err.message, "error");
      });
  }
}

// Google Sign-In helper (handles popups and redirect fallback)
function handleGoogleSignIn() {
    if (window.location.protocol === 'file:') {
        showToast("Local Server Required", "Google Sign-In is not supported under the file:// protocol. Please run a local web server (e.g., localhost) to use authentication features.", "error");
        console.error("Google Sign-In failed: location.protocol is file://. Running a local HTTP server is required.");
        return;
    }

    console.log("Google Login Started");

    const provider = new firebase.auth.GoogleAuthProvider();

        window.auth.signInWithPopup(provider)
        .then(result => {
            checkAuthRoleAndSync(result.user, (dbUser) => {
                showToast("Signed In", "Welcome, " + dbUser.name, "success");
                updateUIForAuthChange();
                showPremiumLoader("#dashboard");
            });
        })
        .catch(err => {
            console.error("Google Sign-In Popup failed, trying Redirect:", err);

            if (err.code === 'auth/popup-blocked' || err.code === 'auth/popup-closed-by-user') {
                window.auth.signInWithRedirect(provider);
            } else {
                showToast("Authentication Failed", err.message, "error");
            }
        });
}

// Logout Handler
function handleLogout() {
  showPremiumLoader("#login", () => {
    window.auth.signOut()
      .then(() => {
        state.currentUser = null;
        localStorage.removeItem('smartbuild_current_user');
        showToast("Logged Out", "You have been logged out successfully.", "info");
        updateUIForAuthChange();
      })
      .catch(err => {
        showToast("Logout Error", err.message, "error");
      });
  });
}

// Refresh navbar and dynamic details
function updateUIForAuthChange() {
  const guestActions = document.getElementById('guest-actions');
  const userActions = document.getElementById('user-actions');
  const adminMenuLink = document.getElementById('admin-menu-link');
  const userDisplayName = document.getElementById('user-display-name');
  const userAvatar = document.getElementById('user-avatar');
  const dropdownName = document.getElementById('dropdown-user-name');
  const dropdownEmail = document.getElementById('dropdown-user-email');
  const roleBadge = document.getElementById('role-badge');

  if (state.currentUser) {
    // Show user actions
    guestActions.classList.add('hidden');
    userActions.classList.remove('hidden');

    // Set text details
    const displayNameVal = state.currentUser.name || "User";
    userDisplayName.innerText = displayNameVal.split(' ')[0];
    userAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(displayNameVal)}&background=ff6b35&color=fff`;

    if (dropdownName) dropdownName.innerText = displayNameVal;
    if (dropdownEmail) dropdownEmail.innerText = state.currentUser.email || "";

    // Check role
    const isAdmin = state.currentUser.role === 'admin';
    if (isAdmin) {
      if (adminMenuLink) adminMenuLink.classList.remove('hidden');
      if (roleBadge) {
        roleBadge.innerText = "Admin";
        roleBadge.className = "role-badge badge-admin";
      }
    } else {
      if (adminMenuLink) adminMenuLink.classList.add('hidden');
      if (roleBadge) {
        roleBadge.innerText = "User";
        roleBadge.className = "role-badge badge-user";
      }
    }

        checkEmailVerificationStatus();
  } else {
    // Show guest actions
    guestActions.classList.remove('hidden');
    userActions.classList.add('hidden');
    if (adminMenuLink) adminMenuLink.classList.add('hidden');
    document.getElementById('verification-banner').classList.add('hidden');
  }
}

// Global Premium Loader Transition Function
function showPremiumLoader(targetHash, callback) {
  const loader = document.getElementById('global-loader');
  if (!loader) {
    if (callback) callback();
    window.location.hash = targetHash;
    return;
  }

  // Set descriptive text depending on targetHash
  const loadingText = document.getElementById('loader-text');
  if (targetHash === '#login' || targetHash === '#home') {
    if (loadingText) loadingText.innerText = "Signing out securely...";
  } else {
    if (loadingText) loadingText.innerText = "Preparing your Dashboard...";
  }

  // Set metrics card numbers inside dashboard dynamically on transition
  updateDashboardKPIs();

  // Reset and activate loader
  loader.classList.remove('hidden', 'fade-out');
  loader.classList.add('active');
  
  const progressBar = loader.querySelector('.loader-progress-fill');
  if (progressBar) {
    progressBar.style.width = '0%';
    progressBar.offsetHeight; // Force reflow
    progressBar.style.transition = 'width 1s cubic-bezier(0.4, 0, 0.2, 1)';
    progressBar.style.width = '100%';
  }

  // Random loading duration between 800ms and 1200ms
  const duration = Math.floor(Math.random() * (1200 - 800 + 1)) + 800;

  setTimeout(() => {
    loader.classList.remove('active');
    loader.classList.add('fade-out');
    
    setTimeout(() => {
      loader.classList.add('hidden');
      loader.classList.remove('fade-out');
      if (callback) callback();
      window.location.hash = targetHash;
    }, 400); // Wait for fade transition
  }, duration);
}

// Update dashboard metrics cards dynamically
function updateDashboardKPIs() {
  const estimatesCountEl = document.getElementById('stat-card-estimates-count');
  const quotesCountEl = document.getElementById('stat-card-quotes-count');
  const statusEl = document.getElementById('stat-card-status');
  
  if (state.currentUser) {
    let estCount = 0;
    const listEl = document.getElementById('estimates-list');
    if (listEl) {
      estCount = listEl.querySelectorAll('.saved-estimate-card').length;
    }
    
    let quotesCount = 0;
    const leadsTable = document.getElementById('user-leads-tbody');
    if (leadsTable) {
      quotesCount = leadsTable.querySelectorAll('tr').length;
    }
    
    if (estimatesCountEl) estimatesCountEl.innerText = estCount || "0";
    if (quotesCountEl) quotesCountEl.innerText = quotesCount || "0";
    
    if (statusEl) {
      const role = state.currentUser.role || "user";
      statusEl.innerText = role.charAt(0).toUpperCase() + role.slice(1) + " User";
    }
  }
}

// ==========================================================================
// SPA ROUTER ENGINE
// ==========================================================================
const routes = {
  home: { sectionId: 'home', auth: true, admin: false },
  estimator: { sectionId: 'estimator', auth: true, admin: false },
  quotes: { sectionId: 'quotes', auth: true, admin: false },
  about: { sectionId: 'about', auth: true, admin: false },
  contact: { sectionId: 'contact', auth: true, admin: false },
  login: { sectionId: 'auth', auth: false, admin: false },
  signup: { sectionId: 'auth', auth: false, admin: false },
  'forgot-password': { sectionId: 'auth', auth: false, admin: false },
  'admin-login': { sectionId: 'auth', auth: false, admin: false },
  dashboard: { sectionId: 'dashboard', auth: true, admin: false },
  admin: { sectionId: 'admin', auth: true, admin: true }
};

function router() {
  const hash = window.location.hash.substring(1) || 'home';
  const route = routes[hash] || routes['home'];

  // Auth gate checks
  if (!state.currentUser) {
    // If not logged in, only allow access to login, signup, forgot-password, and admin-login
    if (hash !== 'login' && hash !== 'signup' && hash !== 'forgot-password' && hash !== 'admin-login') {
      showToast("Authentication Required", "Please log in to access the SmartBuild portal.", "warning");
      window.location.hash = '#login';
      return;
    }
  } else {
    // If logged in, prevent visiting login, signup, or admin-login
    if (hash === 'login' || hash === 'signup' || hash === 'admin-login') {
      if (state.currentUser.role === 'admin') {
        window.location.hash = '#admin';
      } else {
        window.location.hash = '#dashboard';
      }
      return;
    }
  }

  // Admin gate checks
  if (route.admin && (!state.currentUser || state.currentUser.role !== 'admin')) {
    showToast("Access Denied", "This portal is restricted to administrator accounts.", "error");
    window.location.hash = '#dashboard';
    return;
  }

  // Hide all sections, show active
  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.remove('active');
  });

  const activeSec = document.getElementById(route.sectionId);
  if (activeSec) {
    activeSec.classList.add('active');
  }

  // Set navbar links active state
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.remove('active');
    if (link.getAttribute('href') === `#${hash}`) {
      link.classList.add('active');
    }
  });

  // Scroll to top
  window.scrollTo(0, 0);

  // Close mobile navigation drawer if open
  const navMenu = document.getElementById('nav-menu');
  if (navMenu) navMenu.classList.remove('active');

  // Trigger page-specific loads
  if (hash === 'dashboard') {
    loadUserDashboard();
  } else if (hash === 'admin') {
    loadAdminDashboard();
  } else if (hash === 'login' || hash === 'signup' || hash === 'forgot-password' || hash === 'admin-login') {
    updateAuthPageUI(hash);
  }
}

// Update the unified auth container slides and form display based on the route hash
function updateAuthPageUI(hash) {
  const container = document.getElementById('auth-container');
  if (!container) return;

  // 1. Set the correct slide position (Desktop/Tablet)
  if (hash === 'signup') {
    container.classList.add('state-signup');
  } else {
    container.classList.remove('state-signup');
  }

  // 2. Toggle active background image & text slides in Hero
  const bgLogin = container.querySelector('.auth-hero-bg.bg-login');
  const bgSignup = container.querySelector('.auth-hero-bg.bg-signup');
  const textLogin = document.getElementById('hero-text-login');
  const textSignup = document.getElementById('hero-text-signup');

  if (hash === 'signup') {
    if (bgLogin) bgLogin.classList.remove('active');
    if (bgSignup) bgSignup.classList.add('active');
    if (textLogin) textLogin.classList.remove('active');
    if (textSignup) textSignup.classList.add('active');
  } else {
    if (bgLogin) bgLogin.classList.add('active');
    if (bgSignup) bgSignup.classList.remove('active');
    if (textLogin) textLogin.classList.add('active');
    if (textSignup) textSignup.classList.remove('active');
  }

  // 3. Toggle form views in glass card
  const forms = {
    'login': 'form-view-login',
    'signup': 'form-view-signup',
    'forgot-password': 'form-view-forgot',
    'admin-login': 'form-view-admin-login'
  };

  const targetFormId = forms[hash] || 'form-view-login';

  // Toggle form panels visibility and add fade-scale transition
  document.querySelectorAll('.glass-form-card .auth-form-view').forEach(view => {
    if (view.id === targetFormId) {
      view.style.display = 'block';
      // Trigger browser paint before applying opacity transition for smoother rendering
      setTimeout(() => {
        view.style.opacity = '1';
        view.style.transform = 'scale(1)';
      }, 20);
    } else {
      view.style.opacity = '0';
      view.style.transform = 'scale(0.95)';
      view.style.display = 'none';
    }
  });
}

// ==========================================================================
// USER DASHBOARD LOGIC
// ==========================================================================
function loadUserDashboard() {
  if (!state.currentUser) return;

  // Set user profile info in dashboard
  document.getElementById('dash-user-name').innerText = state.currentUser.name;
  document.getElementById('dash-user-name-span').innerText = state.currentUser.name;
  document.getElementById('dash-user-email').innerText = state.currentUser.email;
  document.getElementById('dash-avatar').src = `https://ui-avatars.com/api/?name=${encodeURIComponent(state.currentUser.name)}&background=0f172a&color=fff&size=128`;
  document.getElementById('dash-role').innerText = state.currentUser.role === 'admin' ? 'Administrator' : 'Standard User';

  const createdDate = state.currentUser.createdAt ? new Date(state.currentUser.createdAt) : new Date();
  document.getElementById('dash-member-since').innerText = createdDate.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });

  checkEmailVerificationStatus();

  // Set User Profile tab info
  const profileName = document.getElementById('profile-name');
  const profileEmail = document.getElementById('profile-email');
  const profileJoined = document.getElementById('profile-joined');
  const profileVerified = document.getElementById('profile-verified-badge');
  const profileUnverified = document.getElementById('profile-unverified-badge');
  const profileVerifySec = document.getElementById('profile-verification-section');

  if (profileName) profileName.innerText = state.currentUser.name;
  if (profileEmail) profileEmail.innerText = state.currentUser.email;
  if (profileJoined) profileJoined.innerText = createdDate.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });

  let isVerified = false;
  const fbUser = window.auth.currentUser;
  if (fbUser) isVerified = fbUser.emailVerified;

  if (isVerified) {
    if (profileVerified) profileVerified.classList.remove('hidden');
    if (profileUnverified) profileUnverified.classList.add('hidden');
    if (profileVerifySec) profileVerifySec.classList.add('hidden');
  } else {
    if (profileVerified) profileVerified.classList.add('hidden');
    if (profileUnverified) profileUnverified.classList.remove('hidden');
    if (profileVerifySec) profileVerifySec.classList.remove('hidden');
  }

  refreshUserEstimatesAndLeads();
}

function refreshUserEstimatesAndLeads() {
  const emptyEst = document.getElementById('empty-estimates');
  const listEst = document.getElementById('estimates-list');
  const emptyLeads = document.getElementById('empty-leads');
  const wrapperLeads = document.getElementById('leads-table-wrapper');
  const tbodyLeads = document.getElementById('user-leads-tbody');
  const savedCount = document.getElementById('dash-saved-count');

  // Live Firebase Loading
  // 1. Estimates Collection Sync
  window.db.collection('estimates')
    .where('uid', '==', state.currentUser.uid)
    .get()
    .then(snap => {
      if (savedCount) savedCount.innerText = snap.size;
      if (snap.empty) {
        emptyEst.classList.remove('hidden');
        listEst.classList.add('hidden');
      } else {
        emptyEst.classList.add('hidden');
        listEst.classList.remove('hidden');

        let estHTML = '';
        snap.forEach(doc => {
          const e = doc.data();
          const id = doc.id;
          estHTML += `
            <div class="saved-estimate-card card shadow-sm" id="est-card-${id}">
              <div class="saved-est-header">
                <span class="saved-est-title">${e.projectType.charAt(0).toUpperCase() + e.projectType.slice(1)} Project</span>
                <span class="saved-est-date">${e.createdAt ? new Date(e.createdAt).toLocaleDateString('en-IN') : 'N/A'}</span>
              </div>
              <div class="saved-est-price">${formatCurrency(e.totalCost)}</div>
              <div class="saved-est-details">
                <i class="fa-solid fa-expand text-orange"></i> Area: ${e.area} Sq. Ft. <br>
                <i class="fa-solid fa-layer-group text-orange"></i> Floors: G+${e.floors - 1} <br>
                <i class="fa-solid fa-ribbon text-orange"></i> Quality: ${e.quality.toUpperCase()} Spec <br>
                <i class="fa-solid fa-location-dot text-orange"></i> City Tier: ${e.cityType.toUpperCase()}
              </div>
              <div class="saved-est-actions" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px;">
                <button onclick="viewDetailedCalculation('${id}')" class="btn btn-outline btn-xs"><i class="fa-solid fa-chart-pie"></i> Cost Breakdown</button>
                <button onclick="requestQuoteForEstimate('${id}')" class="btn btn-primary btn-xs"><i class="fa-solid fa-paper-plane"></i> Apply Quotes</button>
              </div>
              <div style="margin-top: 8px;">
                <button onclick="deleteEstimate('${id}')" class="btn btn-outline btn-xs btn-danger text-danger w-100" title="Delete Estimate"><i class="fa-solid fa-trash"></i> Delete</button>
              </div>
            </div>
          `;
        });
                listEst.innerHTML = estHTML;
      }
      updateDashboardKPIs();
    })
    .catch(err => {
      console.error("Error loading estimates:", err);
    });

  // 2. Leads Collection Sync
  window.db.collection('leads')
    .where('uid', '==', state.currentUser.uid)
    .get()
    .then(snap => {
      if (snap.empty) {
        emptyLeads.classList.remove('hidden');
        wrapperLeads.classList.add('hidden');
      } else {
        emptyLeads.classList.add('hidden');
        wrapperLeads.classList.remove('hidden');

        let leadsHTML = '';
        snap.forEach(doc => {
          const l = doc.data();
          const id = doc.id;
          leadsHTML += `
            <tr>
              <td><strong>#${id.substring(0, 6)}</strong></td>
              <td>
                ${l.projectType.toUpperCase()} | ${l.area} Sq Ft <br>
                <span class="text-muted text-xs">Quality: ${l.quality}</span>
              </td>
              <td>${l.timeline.toUpperCase()}</td>
              <td><span class="badge ${getStatusBadgeClass(l.status || 'New')}">${l.status || 'New'}</span></td>
              <td>${l.createdAt ? new Date(l.createdAt).toLocaleDateString('en-IN') : 'N/A'}</td>
              <td>
                <button onclick="resendWhatsAppMessage('${id}')" class="btn btn-success btn-xs" title="Chat on WhatsApp"><i class="fa-brands fa-whatsapp"></i> Chat</button>
              </td>
            </tr>
          `;
        });
                tbodyLeads.innerHTML = leadsHTML;
      }
      updateDashboardKPIs();
    })
    .catch(err => {
      console.error("Error loading leads:", err);
    });
}

function getStatusBadgeClass(status) {
  if (status === 'New') return 'badge-warning';
  if (status === 'Contacted') return 'badge-user';
  if (status === 'In Progress') return 'badge-admin';
  if (status === 'Closed') return 'badge-success';
  return 'badge-success';
}

// Global actions exposed on window for quick button clicks
window.deleteEstimate = function (id) {
  if (!confirm("Are you sure you want to delete this saved estimate?")) return;

  window.db.collection('estimates').doc(id).delete()
    .then(() => {
      showToast("Deleted", "Estimate removed from your profile.", "info");
      refreshUserEstimatesAndLeads();
    })
    .catch(err => showToast("Error deleting", err.message, "error"));
};

window.viewDetailedCalculation = function (id) {
  showToast("Loading", "Fetching calculation details...", "info");
  window.db.collection('estimates').doc(id).get()
    .then(doc => {
      if (doc.exists) {
        const est = doc.data();
        est.id = doc.id;
        renderDetailedCalculation(est);
      } else {
        showToast("Error", "Estimate not found.", "error");
      }
    })
    .catch(err => showToast("Error", err.message, "error"));
};

function renderDetailedCalculation(est) {
  // Switch to Calculations tab
  const b = document.getElementById('dash-tab-calculations-btn');
  if (b) b.click();

  // Show the calculation view, hide empty state
  document.getElementById('empty-calculations').classList.add('hidden');
  document.getElementById('detailed-calculation-view').classList.remove('hidden');

  // Populate data
  document.getElementById('dash-calc-total').innerText = formatCurrency(est.totalCost);
  document.getElementById('dash-calc-meta').innerText = est.metaString || `For ${formatNumber(est.area)} Sq. Ft. (Floors: G+${est.floors - 1}) ${est.quality.toUpperCase()} Spec`;

  // Compute distribution based on quality spec
  let distribution = { civil: 0.45, finishing: 0.30, mep: 0.15, permits: 0.06, contingency: 0.04 };
  if (est.quality === 'premium') {
    distribution = { civil: 0.40, finishing: 0.35, mep: 0.15, permits: 0.06, contingency: 0.04 };
  } else if (est.quality === 'luxury') {
    distribution = { civil: 0.35, finishing: 0.45, mep: 0.13, permits: 0.04, contingency: 0.03 };
  }

  const civilCost = Math.round(est.totalCost * distribution.civil);
  const finishingCost = Math.round(est.totalCost * distribution.finishing);
  const mepCost = Math.round(est.totalCost * distribution.mep);
  const permitsCost = Math.round(est.totalCost * distribution.permits);
  const contingencyCost = Math.round(est.totalCost * distribution.contingency);

  document.getElementById('dash-calc-civil').innerText = formatCurrency(civilCost);
  document.getElementById('dash-bar-civil').style.width = `${distribution.civil * 100}%`;

  document.getElementById('dash-calc-finishing').innerText = formatCurrency(finishingCost);
  document.getElementById('dash-bar-finishing').style.width = `${distribution.finishing * 100}%`;

  document.getElementById('dash-calc-mep').innerText = formatCurrency(mepCost);
  document.getElementById('dash-bar-mep').style.width = `${distribution.mep * 100}%`;

  document.getElementById('dash-calc-permits').innerText = formatCurrency(permitsCost);
  document.getElementById('dash-bar-permits').style.width = `${distribution.permits * 100}%`;

  document.getElementById('dash-calc-contingency').innerText = formatCurrency(contingencyCost);
  document.getElementById('dash-bar-contingency').style.width = `${distribution.contingency * 100}%`;

  // Store last estimate in state in case they request quotes for it
  state.lastEstimate = est;

  // Bind quote request and delete button inside the detailed view
  const quoteBtn = document.getElementById('dash-calc-quotes-btn');
  if (quoteBtn) {
    quoteBtn.onclick = () => {
      window.location.hash = "#quotes";
      fillQuoteFormFromLastEstimate();
    };
  }

  const deleteBtn = document.getElementById('dash-calc-delete-btn');
  if (deleteBtn) {
    deleteBtn.onclick = () => {
      deleteEstimate(est.id);
      // Reset calculations tab view
      document.getElementById('empty-calculations').classList.remove('hidden');
      document.getElementById('detailed-calculation-view').classList.add('hidden');
      const tabEstimatesBtn = document.getElementById('dash-tab-estimates-btn');
      if (tabEstimatesBtn) tabEstimatesBtn.click();
    };
  }
}

window.requestQuoteForEstimate = function (id) {
  showToast("Loading", "Pre-filling quote request details...", "info");
  window.db.collection('estimates').doc(id).get()
    .then(doc => {
      if (doc.exists) {
        state.lastEstimate = doc.data();
        window.location.hash = "#quotes";
        fillQuoteFormFromLastEstimate();
      }
    });
};

function fillQuoteFormFromLastEstimate() {
  if (!state.lastEstimate) return;

  document.getElementById('quote-area').value = state.lastEstimate.area;
  document.getElementById('quote-type').value = state.lastEstimate.projectType;
  document.getElementById('quote-floors').value = state.lastEstimate.floors;
  document.getElementById('quote-quality').value = state.lastEstimate.quality;
  document.getElementById('quote-budget').value = formatCurrency(state.lastEstimate.totalCost);

  showToast("Form Pre-filled", "Project details successfully copied from your estimate.", "success");
}

// Resend Whatsapp message from User Dashboard
window.resendWhatsAppMessage = function (leadId) {
  window.db.collection('leads').doc(leadId).get()
    .then(doc => {
      if (doc.exists) {
        triggerWhatsAppRedirect(doc.data());
      }
    });
};

// Formulates the WhatsApp string and launches the URL
function triggerWhatsAppRedirect(lead) {
  console.log("WhatsApp function triggered");
  const phone = "918838694603"; // SmartBuild corporate number

  const text = `Hello SmartBuild! I would like to get custom builder quotes for my home construction.
*Project details:*
- Name: ${lead.name}
- Phone: ${lead.phone}
- City: ${lead.city}
- Project Type: ${lead.projectType.toUpperCase()}
- Built Area: ${lead.area} Sq. Ft.
- Floors: G+${lead.floors - 1}
- Material Tier: ${lead.quality.toUpperCase()} Spec
- Expected Start: ${lead.timeline}
- Target Budget: ${lead.budget || 'Calculated on SmartBuild'}
- Requirements: ${lead.message || 'None'}`;
console.log("Phone:", phone);
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  console.log("WhatsApp URL:", url);
  window.open(url, '_blank');
}

// Toggle Dashboard tabs
function initDashboardTabs() {
  const tabs = [
    { btn: 'dash-tab-estimates-btn', panel: 'tab-estimates' },
    { btn: 'dash-tab-calculations-btn', panel: 'tab-calculations' },
    { btn: 'dash-tab-quotes-btn', panel: 'tab-quotes' },
    { btn: 'dash-tab-profile-btn', panel: 'tab-profile' }
  ];

  tabs.forEach(t => {
    const btnEl = document.getElementById(t.btn);
    if (btnEl) {
      btnEl.addEventListener('click', () => {
        // Remove active class from all buttons and panels
        tabs.forEach(o => {
          const b = document.getElementById(o.btn);
          const p = document.getElementById(o.panel);
          if (b) b.classList.remove('active');
          if (p) p.classList.remove('active');
        });
        // Add active class to clicked button and panel
        btnEl.classList.add('active');
        const panelEl = document.getElementById(t.panel);
        if (panelEl) panelEl.classList.add('active');
      });
    }
  });

  const logoutSidebarBtn = document.getElementById('dash-logout-sidebar-btn');
  if (logoutSidebarBtn) {
    logoutSidebarBtn.addEventListener('click', handleLogout);
  }

  const backToEstimatesBtn = document.getElementById('btn-back-to-estimates');
  if (backToEstimatesBtn) {
    backToEstimatesBtn.addEventListener('click', () => {
      const b = document.getElementById('dash-tab-estimates-btn');
      if (b) b.click();
    });
  }
}

// ==========================================================================
// ADMIN DASHBOARD LOGIC
// ==========================================================================
function loadAdminDashboard() {
  showToast("Syncing Database", "Loading administrator data...", "info");

  // Fetch users
  window.db.collection('users').get().then(usersSnap => {
    state.adminUsers = [];
    usersSnap.forEach(doc => {
      const u = doc.data();
      u.uid = doc.id;
      state.adminUsers.push(u);
    });

    // Fetch estimates
    return window.db.collection('estimates').get();
  }).then(estSnap => {
    state.adminEstimates = [];
    estSnap.forEach(doc => {
      const e = doc.data();
      e.id = doc.id;
      state.adminEstimates.push(e);
    });

    // Fetch leads
    return window.db.collection('leads').get();
  }).then(leadsSnap => {
    state.adminLeads = [];
    leadsSnap.forEach(doc => {
      const l = doc.data();
      l.id = doc.id;
      state.adminLeads.push(l);
    });

    renderAdminAll();
  }).catch(err => {
    showToast("Sync Failed", err.message, "error");
  });
}

function renderAdminAll() {
  const statUsers = document.getElementById('admin-stat-users');
  const statLeads = document.getElementById('admin-stat-leads');
  const statEstimates = document.getElementById('admin-stat-estimates');

  if (statUsers) statUsers.innerText = state.adminUsers.length;
  if (statLeads) statLeads.innerText = state.adminLeads.length;
  if (statEstimates) statEstimates.innerText = state.adminEstimates.length;

  // Render recent lists in Overview tab
  renderAdminOverview();

  // Render User and Lead tables with current filters
  filterAndRenderAdminUsers();
  filterAndRenderAdminLeads();
}

function renderAdminOverview() {
  const recentUsers = [...state.adminUsers]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 5);

  const recentLeads = [...state.adminLeads]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 5);

  // Render Recent Users
  const ruTbody = document.getElementById('admin-recent-users-tbody');
  const ruEmpty = document.getElementById('admin-recent-users-empty');
  const ruWrapper = document.getElementById('admin-recent-users-table-wrapper');

  if (ruTbody) {
    if (recentUsers.length === 0) {
      if (ruEmpty) ruEmpty.classList.remove('hidden');
      if (ruWrapper) ruWrapper.classList.add('hidden');
    } else {
      if (ruEmpty) ruEmpty.classList.add('hidden');
      if (ruWrapper) ruWrapper.classList.remove('hidden');
      ruTbody.innerHTML = recentUsers.map(u => `
        <tr>
          <td><strong>${u.name || 'Anonymous'}</strong></td>
          <td>${u.email}</td>
          <td><span class="text-xs">${u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : 'N/A'}</span></td>
        </tr>
      `).join('');
    }
  }

  // Render Recent Leads
  const rlTbody = document.getElementById('admin-recent-leads-tbody');
  const rlEmpty = document.getElementById('admin-recent-leads-empty');
  const rlWrapper = document.getElementById('admin-recent-leads-table-wrapper');

  if (rlTbody) {
    if (recentLeads.length === 0) {
      if (rlEmpty) rlEmpty.classList.remove('hidden');
      if (rlWrapper) rlWrapper.classList.add('hidden');
    } else {
      if (rlEmpty) rlEmpty.classList.add('hidden');
      if (rlWrapper) rlWrapper.classList.remove('hidden');
      rlTbody.innerHTML = recentLeads.map(l => `
        <tr>
          <td><strong>${l.name || 'Anonymous'}</strong></td>
          <td>${(l.projectType || 'house').toUpperCase()} | ${l.area} Sq Ft</td>
          <td><span class="badge ${getStatusBadgeClass(l.status || 'New')}">${l.status || 'New'}</span></td>
        </tr>
      `).join('');
    }
  }
}

function filterAndRenderAdminUsers() {
  const searchInput = document.getElementById('admin-search-users');
  const query = (searchInput ? searchInput.value : '').toLowerCase();

  const filtered = state.adminUsers.filter(u => {
    return (u.name || '').toLowerCase().includes(query) || (u.email || '').toLowerCase().includes(query);
  });

  const tbody = document.getElementById('admin-users-tbody');
  const empty = document.getElementById('admin-users-empty');
  const wrapper = document.getElementById('admin-users-table-wrapper');

  if (tbody) {
    if (filtered.length === 0) {
      if (empty) empty.classList.remove('hidden');
      if (wrapper) wrapper.classList.add('hidden');
    } else {
      if (empty) empty.classList.add('hidden');
      if (wrapper) wrapper.classList.remove('hidden');

      tbody.innerHTML = filtered.map(u => `
        <tr>
          <td>
            <img class="user-avatar" src="https://ui-avatars.com/api/?name=${encodeURIComponent(u.name || 'User')}&background=0f172a&color=fff" alt="">
          </td>
          <td><strong>${u.name || 'Anonymous'}</strong></td>
          <td>${u.email}</td>
          <td><span class="badge ${u.role === 'admin' ? 'badge-admin' : 'badge-user'}">${u.role || 'user'}</span></td>
          <td>
            <span class="badge ${u.verified || u.role === 'admin' ? 'badge-success' : 'badge-danger'}">${u.verified || u.role === 'admin' ? 'Verified' : 'Pending'}</span>
          </td>
          <td><span class="text-xs">${u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : 'N/A'}</span></td>
          <td>
            <label class="switch">
              <input type="checkbox" ${u.role === 'admin' ? 'checked' : ''} onchange="toggleUserRoleAdmin('${u.uid}', this.checked)">
              <span class="slider"></span>
            </label>
          </td>
        </tr>
      `).join('');
    }
  }
}

function filterAndRenderAdminLeads() {
  const searchInput = document.getElementById('admin-search-leads');
  const filterSelect = document.getElementById('admin-filter-leads-status');

  const query = (searchInput ? searchInput.value : '').toLowerCase();
  const statusFilter = filterSelect ? filterSelect.value : 'All';

  const filtered = state.adminLeads.filter(l => {
    const matchesQuery = (l.name || '').toLowerCase().includes(query) ||
      (l.email || '').toLowerCase().includes(query) ||
      (l.phone || '').toLowerCase().includes(query) ||
      (l.projectType || '').toLowerCase().includes(query);
    const matchesStatus = statusFilter === 'All' || (l.status || 'New') === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const tbody = document.getElementById('admin-leads-tbody');
  const empty = document.getElementById('admin-leads-empty');
  const wrapper = document.getElementById('admin-leads-table-wrapper');

  if (tbody) {
    if (filtered.length === 0) {
      if (empty) empty.classList.remove('hidden');
      if (wrapper) wrapper.classList.add('hidden');
    } else {
      if (empty) empty.classList.add('hidden');
      if (wrapper) wrapper.classList.remove('hidden');

      tbody.innerHTML = filtered.map(l => {
        const rawBudget = parseFloat(String(l.budget || '0').replace(/[^0-9.]/g, '')) || 0;
        const budgetDisplay = formatCurrency(rawBudget);

        return `
          <tr>
            <td><strong>${l.name || 'Anonymous'}</strong></td>
            <td>
              <span class="text-xs"><i class="fa-solid fa-phone text-orange"></i> ${l.phone}</span> <br>
              <span class="text-xs text-muted"><i class="fa-solid fa-envelope"></i> ${l.email}</span>
            </td>
            <td>
              ${(l.projectType || 'house').toUpperCase()} | ${l.area} Sq Ft | G+${l.floors - 1} <br>
              <span class="text-xs text-muted">Loc: ${l.city} | Spec: ${(l.quality || 'standard').toUpperCase()}</span>
            </td>
            <td><strong>${budgetDisplay}</strong></td>
            <td><span class="text-xs">${(l.timeline || 'immediate').toUpperCase()}</span></td>
            <td>
              <select class="status-dropdown" onchange="updateLeadStatus('${l.id}', this.value)">
                <option value="New" ${(l.status || 'New') === 'New' ? 'selected' : ''}>New</option>
                <option value="Contacted" ${l.status === 'Contacted' ? 'selected' : ''}>Contacted</option>
                <option value="In Progress" ${l.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                <option value="Closed" ${l.status === 'Closed' ? 'selected' : ''}>Closed</option>
              </select>
            </td>
            <td><span class="text-xs">${l.createdAt ? new Date(l.createdAt).toLocaleDateString('en-IN') : 'N/A'}</span></td>
            <td>
              <button onclick="deleteLeadAdmin('${l.id}')" class="btn btn-outline btn-xs btn-danger text-danger border-color-danger" title="Remove Lead"><i class="fa-solid fa-trash"></i></button>
            </td>
          </tr>
        `;
      }).join('');
    }
  }
}

// Admin action updates
window.updateLeadStatus = function (leadId, newStatus) {
  window.db.collection('leads').doc(leadId).update({ status: newStatus })
    .then(() => {
      showToast("Updated", "Lead status marked as " + newStatus, "success");
      // Update local memory and re-render
      const index = state.adminLeads.findIndex(l => l.id === leadId);
      if (index !== -1) {
        state.adminLeads[index].status = newStatus;
      }
      renderAdminAll();
    })
    .catch(err => showToast("Error", err.message, "error"));
};

window.deleteLeadAdmin = function (leadId) {
  if (!confirm("Are you sure you want to delete this quote request lead?")) return;

  window.db.collection('leads').doc(leadId).delete()
    .then(() => {
      showToast("Deleted", "Lead successfully removed.", "info");
      loadAdminDashboard();
    })
    .catch(err => showToast("Error", err.message, "error"));
};

window.toggleUserRoleAdmin = function (uid, isChecked) {
  const newRole = isChecked ? 'admin' : 'user';
  window.db.collection('users').doc(uid).update({ role: newRole })
    .then(() => {
      if (uid === state.currentUser.uid) {
        state.currentUser.role = newRole;
        localStorage.setItem('smartbuild_current_user', JSON.stringify(state.currentUser));
        updateUIForAuthChange();
      }
      showToast("Success", "User role updated successfully to " + newRole, "success");
      loadAdminDashboard();
    })
    .catch(err => {
      showToast("Access Denied", err.message, "error");
      loadAdminDashboard(); // Refresh checkbox state
    });
};

// ==========================================================================
// FORMS SUBMISSION ROUTINES
// ==========================================================================
function initFormSubmitListeners() {

  // 1. Budget Estimator Calculations trigger
  const calcBtn = document.getElementById('calculate-btn');
  if (calcBtn) {
    calcBtn.addEventListener('click', runCalculations);
  }

  // 2. Estimator Save to Profile
  const saveEstimateBtn = document.getElementById('save-estimate-btn');
  if (saveEstimateBtn) {
    saveEstimateBtn.addEventListener('click', () => {
      if (!state.currentUser) {
        showToast("Sign In Required", "Please log in or sign up to save estimates to your history.", "warning");
        window.location.hash = "#login";
        return;
      }

      if (!state.lastEstimate) {
        showToast("No Calculations Found", "Please perform a calculation before saving.", "warning");
        return;
      }

      window.db.collection('estimates').add({
        uid: state.currentUser.uid,
        ...state.lastEstimate,
        createdAt: new Date().toISOString()
      })
        .then(() => {
          showToast("Estimate Saved", "Saved to dashboard estimate history.", "success");
        })
        .catch(err => {
          showToast("Error saving", err.message, "error");
        });
    });
  }

  // 3. Estimator redirect to quote form
  const goQuoteBtn = document.getElementById('go-quote-btn');
  if (goQuoteBtn) {
    goQuoteBtn.addEventListener('click', () => {
      window.location.hash = "#quotes";
      fillQuoteFormFromLastEstimate();
    });
  }

  // 4. Fill quote form from last estimate trigger button
  const fillLastBtn = document.getElementById('fill-last-estimate-btn');
  if (fillLastBtn) {
    fillLastBtn.addEventListener('click', (e) => {
      e.preventDefault();
      fillQuoteFormFromLastEstimate();
    });
  }

  // 5. Quote Request Form Submit
  const quoteForm = document.getElementById('quote-request-form');
  if (quoteForm) {
    quoteForm.addEventListener('submit', (e) => {
      e.preventDefault();
      console.log("QUOTE FORM SUBMITTED");
alert("QUOTE FORM SUBMITTED");

      const newLead = {
        name: document.getElementById('quote-name').value,
        email: document.getElementById('quote-email').value,
        phone: document.getElementById('quote-phone').value,
        city: document.getElementById('quote-city').value,
        projectType: document.getElementById('quote-type').value,
        area: parseInt(document.getElementById('quote-area').value),
        floors: parseInt(document.getElementById('quote-floors').value),
        quality: document.getElementById('quote-quality').value,
        timeline: document.getElementById('quote-timeline').value,
        budget: document.getElementById('quote-budget').value,
        message: document.getElementById('quote-message').value,
        status: "New",
        createdAt: new Date().toISOString()
      };

      if (state.currentUser) {
        newLead.uid = state.currentUser.uid;
      } else {
        newLead.uid = "anonymous";
      }

      window.db.collection('leads').add(newLead)
        .then(docRef => {
          newLead.id = docRef.id;
          showLeadSuccessModal(newLead);
        })
        .catch(err => {
          showToast("Submission Error", err.message, "error");
        });
    });
  }

  // 6. Contact Form Submit
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const msg = {
        name: document.getElementById('contact-name').value,
        email: document.getElementById('contact-email').value,
        subject: document.getElementById('contact-subject').value,
        message: document.getElementById('contact-message').value,
        createdAt: new Date().toISOString()
      };

      window.db.collection('contacts').add(msg)
        .then(() => {
          showToast("Message Sent", "Thank you! Our support staff has received your inquiry.", "success");
          contactForm.reset();
        })
        .catch(err => {
          showToast("Error sending message", err.message, "error");
        });
    });
  }

  // 7. Login Form Submit (User Login - blocks admin accounts)
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const pass = document.getElementById('login-password').value;

      window.auth.signInWithEmailAndPassword(email, pass)
        .then(result => {
          checkAuthRoleAndSync(result.user, (dbUser) => {
            if (dbUser.role === 'admin') {
              window.auth.signOut().then(() => {
                state.currentUser = null;
                localStorage.removeItem('smartbuild_current_user');
                updateUIForAuthChange();
                showToast("Access Denied", "Admin accounts must login through the Admin Portal. Please use the Admin Login link.", "error");
              });
            } else {
                            showToast("Signed In", "Welcome back, " + dbUser.name, "success");
              updateUIForAuthChange();
              loginForm.reset();
              showPremiumLoader("#dashboard");
            }
          });
        })
        .catch(err => {
          showToast("Login Failed", err.message, "error");
        });
    });
  }

  // 8. Signup Form Submit
  const signupForm = document.getElementById('signup-form');
  if (signupForm) {
    signupForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('signup-name').value;
      const phone = document.getElementById('signup-phone').value;
      const email = document.getElementById('signup-email').value;
      const pass = document.getElementById('signup-password').value;
      const confirmPass = document.getElementById('signup-confirm-password').value;

      if (pass !== confirmPass) {
        showToast("Password Mismatch", "Passwords do not match.", "error");
        return;
      }

      window.auth.createUserWithEmailAndPassword(email, pass)
        .then(result => {
          result.user.updateProfile({ displayName: name }).then(() => {
            checkAuthRoleAndSync(result.user, (dbUser) => {
              showToast("Account Created", "Registration successful. Please verify your email.", "success");
              updateUIForAuthChange();
              signupForm.reset();

                            // Trigger actual verification email
              result.user.sendEmailVerification()
                .catch(err => console.error("Verification email sending failed:", err));
              showPremiumLoader("#dashboard");
            }, { phone: phone });
          });
        })
        .catch(err => {
          showToast("Signup Failed", err.message, "error");
        });
    });
  }

  // 9. Forgot Password Form Submit
  const forgotForm = document.getElementById('forgot-form');
  if (forgotForm) {
    forgotForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('forgot-email').value;

      window.auth.sendPasswordResetEmail(email)
        .then(() => {
          showToast("Recovery Link Sent", "Please check your inbox at " + email, "success");
          forgotForm.reset();
          window.location.hash = "#login";
        })
        .catch(err => {
          showToast("Error", err.message, "error");
        });
    });
  }

  // 10. Admin Login Form Submit (Admin Login - blocks standard user accounts)
  const adminLoginForm = document.getElementById('admin-login-form');
  if (adminLoginForm) {
    adminLoginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('admin-login-email').value;
      const pass = document.getElementById('admin-login-password').value;

      window.auth.signInWithEmailAndPassword(email, pass)
        .then(result => {
          checkAuthRoleAndSync(result.user, (dbUser) => {
                        if (dbUser.role === 'admin') {
              showToast("Admin Authenticated", "Welcome back, Admin " + dbUser.name, "success");
              updateUIForAuthChange();
              adminLoginForm.reset();
              showPremiumLoader("#admin");
            } else {
              window.auth.signOut().then(() => {
                state.currentUser = null;
                localStorage.removeItem('smartbuild_current_user');
                updateUIForAuthChange();
                showToast("Access Denied", "This account does not have administrator privileges.", "error");
              });
            }
          });
        })
        .catch(err => {
          showToast("Login Failed", err.message, "error");
        });
    });
  }
}

// Modal handling
let currentModalLead = null;
function showLeadSuccessModal(lead) {
  currentModalLead = lead;
  const modal = document.getElementById('success-modal');
  if (modal) {
    modal.classList.add('show');
  }
}

function initModalListeners() {
  const modal = document.getElementById('success-modal');
  const closeBtn = document.getElementById('close-modal-btn');
  const dashBtn = document.getElementById('modal-dashboard-btn');
  const waBtn = document.getElementById('modal-whatsapp-btn');

  if (!modal) return;

  const closeModal = () => {
    modal.classList.remove('show');
    document.getElementById('quote-request-form').reset();
    window.location.hash = "#dashboard";
  };

  closeBtn.addEventListener('click', closeModal);
  dashBtn.addEventListener('click', closeModal);

  waBtn.addEventListener('click', () => {
    if (currentModalLead) {
      triggerWhatsAppRedirect(currentModalLead);
    }
    closeModal();
  });
}

function initAdminDashboardTabs() {
  const tabs = [
    { btn: 'admin-tab-overview-btn', panel: 'admin-tab-overview' },
    { btn: 'admin-tab-leads-btn', panel: 'admin-tab-leads' },
    { btn: 'admin-tab-users-btn', panel: 'admin-tab-users' }
  ];

  tabs.forEach(t => {
    const btnEl = document.getElementById(t.btn);
    if (btnEl) {
      btnEl.addEventListener('click', () => {
        tabs.forEach(o => {
          const b = document.getElementById(o.btn);
          const p = document.getElementById(o.panel);
          if (b) b.classList.remove('active');
          if (p) p.classList.remove('active');
        });
        btnEl.classList.add('active');
        const panelEl = document.getElementById(t.panel);
        if (panelEl) panelEl.classList.add('active');
      });
    }
  });

  const logoutSidebarBtn = document.getElementById('admin-logout-sidebar-btn');
  if (logoutSidebarBtn) {
    logoutSidebarBtn.addEventListener('click', handleLogout);
  }
}

// ==========================================================================
// CORE INITIALIZATIONS & BINDINGS ON PAGE LOAD
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Handle redirect result for Google Sign-In on page load
  if (window.location.protocol !== 'file:') {
    window.auth.getRedirectResult()
      .then(result => {
        if (result && result.user) {
                  checkAuthRoleAndSync(result.user, (dbUser) => {
            showToast("Signed In", "Welcome, " + dbUser.name, "success");
            updateUIForAuthChange();
            showPremiumLoader("#dashboard");
          });
        }
      })
      .catch(err => {
        console.error("Google Sign-In Redirect failed:", err);
        showToast("Authentication Failed", err.message, "error");
      });
  } else {
    console.warn("SmartBuild running via file:// protocol. Firebase Authentication features (like Google Sign-In) require serving the page via http:// or https:// (e.g., a local server).");
  }

    let initialAuthTransitioned = false;

  // Set auth status listener
  window.auth.onAuthStateChanged(user => {
    if (user) {
      if (user.email === "kumardharun405@gmail.com") {
        document.getElementById("user-nav").style.display = "none";
        document.getElementById("admin-nav").style.display = "block";
      } else {
        document.getElementById("user-nav").style.display = "block";
        document.getElementById("admin-nav").style.display = "none";
      }
      updateUIForAuthChange();

      const hash = window.location.hash.substring(1);
      const isRestricted = (hash === 'dashboard' || hash === 'admin' || hash === 'login' || hash === 'signup' || hash === 'admin-login' || !hash);

      if (!initialAuthTransitioned && isRestricted) {
        initialAuthTransitioned = true;
        const target = (hash === 'admin' || (user.email === "kumardharun405@gmail.com" && hash === 'admin-login')) ? '#admin' : '#dashboard';
        showPremiumLoader(target, () => {
          checkAuthRoleAndSync(user, () => {
            updateUIForAuthChange();
            router();
          });
        });
      } else {
        checkAuthRoleAndSync(user, () => {
          updateUIForAuthChange();
          if (isRestricted) router();
        });
      }
    } else {
      state.currentUser = null;
      localStorage.removeItem('smartbuild_current_user');
      updateUIForAuthChange();
      router();
    }
  });

  // Verification banners verification triggers
  const resendBtn = document.getElementById('resend-verification-btn');
  if (resendBtn) {
    resendBtn.addEventListener('click', resendVerificationEmail);
  }

  const profileSendVerifyBtn = document.getElementById('profile-send-verify-btn');
  if (profileSendVerifyBtn) {
    profileSendVerifyBtn.addEventListener('click', resendVerificationEmail);
  }

  const checkVerifyBtn = document.getElementById('check-verification-btn');
  if (checkVerifyBtn) {
    checkVerifyBtn.addEventListener('click', () => {
      const user = window.auth.currentUser;
      if (user) {
        user.reload().then(() => {
          if (user.emailVerified) {
            showToast("Verified", "Your email is successfully verified!", "success");
            updateUIForAuthChange();
            if (window.location.hash === '#dashboard') loadUserDashboard();
          } else {
            showToast("Verification Pending", "Please check your inbox and click the activation link. If you didn't receive it, click Resend.", "warning");
          }
        });
      }
    });
  }

  // Mobile menu responsive drawer trigger
  const menuToggleBtn = document.getElementById('mobile-menu-toggle');
  if (menuToggleBtn) {
    menuToggleBtn.addEventListener('click', () => {
      const navMenu = document.getElementById('nav-menu');
      if (navMenu) navMenu.classList.toggle('active');
    });
  }

  // Profile dropdown menu pop toggle
  const menuTrigger = document.getElementById('user-menu-trigger');
  const dropdownMenu = document.getElementById('dropdown-menu');
  if (menuTrigger && dropdownMenu) {
    menuTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdownMenu.classList.toggle('show');
    });

    document.addEventListener('click', () => {
      dropdownMenu.classList.remove('show');
    });
  }

  // Logout button trigger
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', handleLogout);
  }

  // Google sign in buttons binding
  const googleLoginBtn = document.getElementById('google-login-btn');
  if (googleLoginBtn) {
    googleLoginBtn.addEventListener('click', handleGoogleSignIn);
  }
  const googleSignupBtn = document.getElementById('google-signup-btn');
  if (googleSignupBtn) {
    googleSignupBtn.addEventListener('click', handleGoogleSignIn);
  }

  // Bind Admin User & Lead search/filter controls
  const adminSearchUsers = document.getElementById('admin-search-users');
  if (adminSearchUsers) {
    adminSearchUsers.addEventListener('input', filterAndRenderAdminUsers);
  }
  const adminSearchLeads = document.getElementById('admin-search-leads');
  if (adminSearchLeads) {
    adminSearchLeads.addEventListener('input', filterAndRenderAdminLeads);
  }
  const adminFilterLeads = document.getElementById('admin-filter-leads-status');
  if (adminFilterLeads) {
    adminFilterLeads.addEventListener('change', filterAndRenderAdminLeads);
  }

  // Sync Slider / inputs
  const slider = document.getElementById('est-area-slider');
  const areaField = document.getElementById('est-area');

  slider.addEventListener('input', () => syncAreaControls('slider'));
  areaField.addEventListener('change', () => syncAreaControls('input'));

  // Initialize view and forms
  initDashboardTabs();
  initAdminDashboardTabs();
  initFormSubmitListeners();
  initModalListeners();

  // Run initial calculator calculations
  runCalculations();

  // Router listener bindings
  window.addEventListener('hashchange', router);

  // Trigger initial routing
  router();
});
