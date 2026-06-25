import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as SplashScreenAPI from 'expo-splash-screen';
import * as Linking from 'expo-linking';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Animated, StatusBar, BackHandler, Alert } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

// ── ErrorBoundary: shows actual crash message instead of Expo Go's generic screen ──
class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(e) { return { error: e }; }
  render() {
    if (this.state.error) {
      return (
        <ScrollView style={{ flex: 1, backgroundColor: '#1a1a1a' }} contentContainerStyle={{ padding: 24, paddingTop: 60 }}>
          <Text style={{ color: '#FF6B6B', fontSize: 18, fontWeight: '700', marginBottom: 12 }}>🚨 App Crash</Text>
          <Text style={{ color: '#fff', fontSize: 13, marginBottom: 8 }}>{this.state.error?.toString()}</Text>
          <Text style={{ color: '#aaa', fontSize: 11 }}>{this.state.error?.stack}</Text>
        </ScrollView>
      );
    }
    return this.props.children;
  }
}

import SplashScreen     from './src/screens/SplashScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import LoginScreen      from './src/screens/LoginScreen';
import SignUpScreen     from './src/screens/SignUpScreen';
import MembershipScreen from './src/screens/MembershipScreen';
import PaymentScreen    from './src/screens/PaymentScreen';
import OTPScreen        from './src/screens/OTPScreen';
import DashboardScreen  from './src/screens/DashboardScreen';
import NetworkScreen    from './src/screens/NetworkScreen';
import ShopScreen       from './src/screens/ShopScreen';
import MarketScreen     from './src/screens/MarketScreen';
import CategoriesScreen from './src/screens/CategoriesScreen';
import ProductsScreen       from './src/screens/ProductsScreen';
import ProductDetailScreen  from './src/screens/ProductDetailScreen';
import CartScreen           from './src/screens/CartScreen';
import CheckoutScreen       from './src/screens/CheckoutScreen';
import OrderSuccessScreen   from './src/screens/OrderSuccessScreen';
import OrderStatusScreen    from './src/screens/OrderStatusScreen';
import WalletScreen         from './src/screens/WalletScreen';
import ProfileScreen        from './src/screens/ProfileScreen';
import ProfileInfoScreen    from './src/screens/ProfileInfoScreen';
import OrdersScreen         from './src/screens/OrdersScreen';
import PartnerOnboardingScreen from './src/screens/PartnerOnboardingScreen';
import PartnerDashboardScreen  from './src/screens/PartnerDashboardScreen';
import ProductSubmissionScreen from './src/screens/ProductSubmissionScreen';
import CustomerSupportScreen  from './src/screens/CustomerSupportScreen';
import ActivitiesScreen        from './src/screens/ActivitiesScreen';
import NotificationsScreen     from './src/screens/NotificationsScreen';
import SettingsScreen          from './src/screens/SettingsScreen';
import SecurityPrivacyScreen   from './src/screens/SecurityPrivacyScreen';
import RewardsBonusesScreen    from './src/screens/RewardsBonusesScreen';
import AddressScreen           from './src/screens/AddressScreen';
import AddressFormScreen       from './src/screens/AddressFormScreen';
import TermsScreen             from './src/screens/TermsScreen';
import ShareEarnScreen         from './src/screens/ShareEarnScreen';
import ArticleDetailsScreen    from './src/screens/ArticleDetailsScreen';

import { supabase, signOut, acceptTerms, trackShareClick } from './src/lib/supabase';

try { SplashScreenAPI.preventAutoHideAsync(); } catch (_) {}
const SPLASH_DURATION = 3200;

// ── Developer emails — bypass payment & OTP immediately ───────────────────────
const DEV_EMAILS = ['dev@filkart.ph'];

// ── No Internet Overlay ───────────────────────────────────────────────────────
function NoInternetOverlay({ onRefresh }) {
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.4, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <View style={noNetStyles.overlay}>
      <StatusBar barStyle="light-content" backgroundColor="#0f0f23" />
      <View style={noNetStyles.card}>
        {/* WiFi-off icon */}
        <Animated.View style={[noNetStyles.iconWrap, { opacity: pulseAnim }]}>
          <Text style={noNetStyles.icon}>📡</Text>
          <View style={noNetStyles.slashLine} />
        </Animated.View>

        <Text style={noNetStyles.title}>No Internet Connection</Text>
        <Text style={noNetStyles.desc}>
          Please check your WiFi or mobile data{'\n'}and try again.
        </Text>

        <TouchableOpacity
          style={noNetStyles.refreshBtn}
          activeOpacity={0.8}
          onPress={onRefresh}
        >
          <Text style={noNetStyles.refreshIcon}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg></Text>
          <Text style={noNetStyles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const noNetStyles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0f0f23',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  card: {
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  iconWrap: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,107,107,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
    position: 'relative',
  },
  icon: {
    fontSize: 44,
  },
  slashLine: {
    position: 'absolute',
    width: 60,
    height: 3,
    backgroundColor: '#FF6B6B',
    borderRadius: 2,
    transform: [{ rotate: '-45deg' }],
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 10,
    textAlign: 'center',
  },
  desc: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.55)',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 36,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00C853',
    paddingHorizontal: 36,
    paddingVertical: 14,
    borderRadius: 30,
    shadowColor: '#00C853',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  refreshIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  refreshText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});

// ── Resolve which screen a logged-in user should land on ─────────────────────
async function resolveScreenForUser(userId) {
  try {
    const { data: profile } = await supabase
      .from('users')
      .select('status, plan_id, role, terms_agreed, terms_version')
      .eq('id', userId)
      .maybeSingle();

    if (!profile) {
      // If the user has an auth session but no profile (e.g., signup failed halfway),
      // sign them out so they aren't trapped in a broken state.
      await supabase.auth.signOut();
      return 'login';
    }
    if (profile.role === 'developer') return 'dashboard';  // ← dev bypass
    if (profile.status === 'Active') return 'dashboard';
    if (profile.status === 'PAID')   return 'otp';
    // Check if terms accepted before membership
    if (!profile.terms_agreed || profile.terms_version !== '1.0') return 'terms';
    return 'membership';
  } catch {
    await supabase.auth.signOut();
    return 'login';
  }
}

export default function App() {
  // Screens: splash | onboarding | login | signup | membership | payment | dashboard
  const [screen, setScreen]     = useState('splash');
  const [appReady, setAppReady] = useState(false);

  // Session data threaded through registration flow
  const [userData, setUserData]         = useState(null);
  const [planData,  setPlanData]         = useState(null);
  const [categoryFilter,  setCategoryFilter]  = useState(null);
  const [selectedProduct, setSelectedProduct]  = useState(null);
  const [selectedUpdate,  setSelectedUpdate]   = useState(null);
  const [checkoutItems,   setCheckoutItems]    = useState([]);
  const [placedOrder,     setPlacedOrder]      = useState(null);
  const [productDetailOrigin, setProductDetailOrigin] = useState('products');
  const [notificationOrigin, setNotificationOrigin] = useState('dashboard');
  const [editPartnerProduct, setEditPartnerProduct] = useState(null);
  const [addressFormParams, setAddressFormParams] = useState({});
  const [orderViewId, setOrderViewId] = useState(null);

  // ── Deep Link state ─────────────────────────────────────────────────────
  const [pendingDeepLink, setPendingDeepLink] = useState(null);

  // ── Navigation history stack ──────────────────────────────────────────────
  const screenHistoryRef = useRef([]);

  // ── Connectivity state (start true to avoid false-positive flash on launch) ──
  const [isConnected, setIsConnected] = useState(true);

  // ── appReadyRef — keeps the auth listener from using a stale closure ──────
  const appReadyRef = useRef(false);

  // ── Success message shown on LoginScreen after OTP verification ───────────
  const [otpSuccessMsg, setOtpSuccessMsg] = useState('');

  useEffect(() => {
    // Subscribe to network state changes
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsConnected(state.isConnected ?? true);
    });
    // Fetch initial state immediately
    NetInfo.fetch().then(state => setIsConnected(state.isConnected ?? true));
    return () => unsubscribe();
  }, []);

  // Keep appReadyRef in sync so the auth listener always has the latest value
  useEffect(() => { appReadyRef.current = appReady; }, [appReady]);

  const handleRefresh = useCallback(() => {
    NetInfo.fetch().then(state => setIsConnected(state.isConnected ?? true));
  }, []);

  useEffect(() => {
    // 1. Instantly hide the native boring splash screen so our custom animated one takes over
    SplashScreenAPI.hideAsync().catch(() => {});

    const bootstrap = async () => {
      const t0 = Date.now();
      try {
        // Attempt to retrieve stored session — may throw if the refresh
        // token persisted in AsyncStorage is stale / revoked.
        let session = null;
        try {
          const { data, error: sessErr } = await supabase.auth.getSession();
          if (sessErr) throw sessErr;
          session = data?.session ?? null;
        } catch (sessError) {
          // Invalid or expired refresh token — clear the corrupt session
          // so the user isn't stuck in an error loop.
          console.warn('Stale session cleared:', sessError.message);
          await supabase.auth.signOut().catch(() => {});
          session = null;
        }
        
        // Let the beautiful animated splash screen run for at least SPLASH_DURATION
        const remaining = Math.max(0, SPLASH_DURATION - (Date.now() - t0));

        let targetScreen = 'onboarding';
        if (session?.user) {
          setUserData({ userId: session.user.id });
          if (session.user.email && DEV_EMAILS.includes(session.user.email)) {
            targetScreen = 'dashboard';
          } else {
            targetScreen = await resolveScreenForUser(session.user.id);
          }
        }

        setTimeout(() => {
          setAppReady(true);
          setScreen(targetScreen);
        }, remaining);
      } catch {
        setTimeout(() => {
          setAppReady(true);
          setScreen('onboarding');
        }, SPLASH_DURATION);
      }
    };

    bootstrap();

    // ── Listen for auth state changes ────────────────────────────────────────
    // NOTE: We do NOT handle SIGNED_IN here — routing is done by handleLogin
    // so we avoid double-routing. We only handle SIGNED_OUT (session expiry,
    // signOut() call, or token revocation) using the ref to avoid stale closure.
    // TOKEN_REFRESHED errors (stale refresh token) are also caught here.
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' && appReadyRef.current) {
        setUserData(null);
        setPlanData(null);
        setOtpSuccessMsg('');
        setScreen('login');
      }
      // If the token refresh failed (session becomes null unexpectedly),
      // sign out to clear the stale token from storage.
      if (event === 'TOKEN_REFRESHED' && !session) {
        supabase.auth.signOut().catch(() => {});
      }
    });

    return () => listener?.subscription?.unsubscribe();
  }, []);

  // ── Deep Linking ────────────────────────────────────────────────────────────
  // Parse deep links: filkart://share/SECODE, https://filkart.ph/share/SECODE,
  //                   filkart://product/UUID, filkart://screen/NAME
  const handleDeepLink = useCallback(async (url) => {
    if (!url) return;
    try {
      const parsed = Linking.parse(url);
      // parsed.path = 'share/SECODE' or 'product/UUID' or 'screen/dashboard'
      const path = parsed.path || '';
      const segments = path.split('/').filter(Boolean);

      if (segments[0] === 'share' && segments[1]) {
        // Affiliate share link → track click + navigate to product
        const shareCode = segments[1];
        const { data: share } = await supabase
          .from('affiliate_shares')
          .select('product_id, affiliate_user_id, products(*)')
          .eq('share_code', shareCode)
          .maybeSingle();

        // Track the click
        trackShareClick(shareCode).catch(() => {});

        if (share?.products) {
          // If user is logged in, navigate directly
          if (userData?.userId) {
            setSelectedProduct(share.products);
            setProductDetailOrigin('shareEarn');
            navigateTo('productDetail');
          } else {
            // Save for after login
            setPendingDeepLink({ type: 'product', product: share.products, affiliateUserId: share.affiliate_user_id });
          }
        } else {
          Alert.alert('Link Expired', 'This share link is no longer valid.');
        }
      } else if (segments[0] === 'product' && segments[1]) {
        // Direct product link
        const productId = segments[1];
        const { data: product } = await supabase
          .from('products')
          .select('*')
          .eq('id', productId)
          .maybeSingle();

        if (product) {
          if (userData?.userId) {
            setSelectedProduct(product);
            setProductDetailOrigin('market');
            navigateTo('productDetail');
          } else {
            setPendingDeepLink({ type: 'product', product });
          }
        }
      } else if (segments[0] === 'screen' && segments[1]) {
        // Direct screen navigation (e.g., filkart://screen/wallet)
        const targetScreen = segments[1];
        if (userData?.userId) {
          navigateTo(targetScreen);
        } else {
          setPendingDeepLink({ type: 'screen', screen: targetScreen });
        }
      } else if (segments[0] === 'referral' && segments[1]) {
        // Referral code link → go to signup with code pre-filled
        setPendingDeepLink({ type: 'referral', code: segments[1] });
        if (screen !== 'signup') {
          setScreen('signup');
        }
      }
    } catch (err) {
      console.warn('Deep link error:', err.message);
    }
  }, [userData, screen, navigateTo]);

  // Listen for deep links
  useEffect(() => {
    // Handle URL that opened the app (cold start)
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink(url);
    });

    // Handle URLs while app is running (warm start)
    const subscription = Linking.addEventListener('url', (event) => {
      handleDeepLink(event.url);
    });

    return () => subscription?.remove?.();
  }, [handleDeepLink]);

  // Process pending deep link after login
  useEffect(() => {
    if (pendingDeepLink && userData?.userId && screen === 'dashboard') {
      const link = pendingDeepLink;
      setPendingDeepLink(null);

      if (link.type === 'product' && link.product) {
        setSelectedProduct(link.product);
        setProductDetailOrigin('shareEarn');
        setTimeout(() => navigateTo('productDetail'), 500);
      } else if (link.type === 'screen' && link.screen) {
        setTimeout(() => navigateTo(link.screen), 500);
      }
    }
  }, [pendingDeepLink, userData, screen]);

  // ── Android hardware back button handler ────────────────────────────────────
  useEffect(() => {
    const onBackPress = () => {
      // Only handle when app is ready and past auth screens
      if (!appReady) return false;

      if (screen === 'dashboard') {
        Alert.alert(
          'Are you sure you want to leave?',
          '',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'OK', onPress: () => BackHandler.exitApp() },
          ]
        );
        return true;
      }

      // Pop from navigation history
      const history = screenHistoryRef.current;
      if (history.length > 0) {
        const prev = history.pop();
        setScreen(prev);
        return true;
      }

      // Fallback: go to dashboard
      setScreen('dashboard');
      return true;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [screen, appReady]);

  // ── Track screen changes in history ─────────────────────────────────────────
  const navigateTo = useCallback((nextScreen) => {
    if (nextScreen !== screen && screen) {
      // Don't push auth screens or splash into history
      const skipScreens = ['splash', 'onboarding', 'login', 'signup', 'membership', 'payment', 'otp'];
      if (!skipScreens.includes(screen)) {
        screenHistoryRef.current.push(screen);
        // Cap history to prevent memory leaks
        if (screenHistoryRef.current.length > 30) screenHistoryRef.current.shift();
      }
    }
    setScreen(nextScreen);
  }, [screen]);

  const onLayout = useCallback(() => {
    // Nothing needed here since we hid native splash immediately
  }, []);

  const handleLogout = async () => {
    await signOut();
    setUserData(null);
    setPlanData(null);
    setScreen('login');
  };

  // Called after payment confirmed — re-check status then go to dashboard
  const handlePaymentSuccess = async () => {
    if (userData?.userId) {
      const target = await resolveScreenForUser(userData.userId);
      setScreen(target);
    } else {
      setScreen('dashboard');
    }
  };

  // Called on login — single DB fetch for both routing + profile display
  const handleLogin = async (userId) => {
    if (!userId) return; // login failed — stay on login screen

    try {
      // ── Developer fast-pass ────────────────────────────────────────────
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email && DEV_EMAILS.includes(user.email)) {
        setUserData({ userId });
        setScreen('dashboard');
        return;
      }
    } catch (_) {}

    // ── Single fetch: profile data + status + role (no double-fetch) ─────
    try {
      const { data: profile } = await supabase
        .from('users')
        .select('full_name, mobile_number, email, status, role')
        .eq('id', userId)
        .maybeSingle();

      // Populate userData so PaymentScreen / OTPScreen show correct info
      setUserData({
        userId,
        fullName: profile?.full_name    ?? '',
        mobile:   profile?.mobile_number ?? '',
        email:    profile?.email         ?? '',
      });

      // Route based on status
      if (!profile)                        { setScreen('membership'); return; }
      if (profile.role === 'developer')    { setScreen('dashboard');  return; }
      if (profile.status === 'Active')     { setScreen('dashboard');  return; }
      if (profile.status === 'PAID')       { setScreen('otp');        return; }
      setScreen('membership'); // Pending or unknown
    } catch (err) {
      console.error('Login routing error:', err.message);
      setUserData({ userId });
      setScreen('membership');
    }
  };

  if (screen === 'splash') return <ErrorBoundary><SplashScreen /></ErrorBoundary>;

  return (
    <ErrorBoundary>
      <View style={{ flex: 1 }} onLayout={onLayout}>

        {screen === 'onboarding' && (
          <OnboardingScreen onDone={() => setScreen('login')} />
        )}

        {screen === 'login' && (
          <LoginScreen
            onLogin={handleLogin}
            onSignUp={() => setScreen('signup')}
            successMessage={otpSuccessMsg}
            onSuccessMessageSeen={() => setOtpSuccessMsg('')}
          />
        )}

        {screen === 'signup' && (
          <SignUpScreen
            onNext={(data) => { setUserData(data); setScreen('terms'); }}
            onBack={() => setScreen('login')}
          />
        )}

        {screen === 'terms' && (
          <TermsScreen
            userData={userData}
            onAgree={async (version) => {
              if (userData?.userId) {
                await acceptTerms(userData.userId, version);
              }
              setScreen('membership');
            }}
          />
        )}

        {screen === 'membership' && (
          <MembershipScreen
            onSelect={(plan) => { setPlanData(plan); setScreen('payment'); }}
          />
        )}

        {screen === 'payment' && (
          <PaymentScreen
            plan={planData}
            userData={userData}
            onSuccess={handlePaymentSuccess}
            onBack={() => setScreen('membership')}
          />
        )}

        {screen === 'otp' && (
          <OTPScreen
            userData={userData}
            onSuccess={() => {
              // After OTP: go to Login so the user authenticates properly
              setOtpSuccessMsg(
                'You have successfully registered! Please log in with your details to continue.'
              );
              setScreen('login');
            }}
            onBack={() => setScreen('membership')}
          />
        )}

      {screen === 'dashboard' && (
          <DashboardScreen
            userData={userData}
            onLogout={handleLogout}
            onNetwork={() => navigateTo('network')}
            onShop={() => navigateTo('shop')}
            onMarket={() => navigateTo('market')}
            onWallet={() => navigateTo('wallet')}
            onProfile={() => navigateTo('profile')}
            onShareEarn={() => navigateTo('shareEarn')}
            onNotifications={() => { setNotificationOrigin('dashboard'); navigateTo('notifications'); }}
            onSeeAllActivities={() => navigateTo('activities')}
            onArticleDetails={(update) => { setSelectedUpdate(update); navigateTo('articleDetails'); }}
          />
        )}

        {screen === 'network' && (
          <NetworkScreen
            userData={userData}
            onBack={() => navigateTo('dashboard')}
            onMarket={() => navigateTo('market')}
            onWallet={() => navigateTo('wallet')}
            onProfile={() => navigateTo('profile')}
          />
        )}

        {screen === 'shareEarn' && (
          <ShareEarnScreen
            userData={userData}
            onBack={() => navigateTo('dashboard')}
            onHome={() => navigateTo('dashboard')}
            onNetwork={() => navigateTo('network')}
            onWallet={() => navigateTo('wallet')}
            onProfile={() => navigateTo('profile')}
            onProductDetail={(product) => {
              setSelectedProduct(product);
              setProductDetailOrigin('shareEarn');
              navigateTo('productDetail');
            }}
          />
        )}

        {screen === 'shop' && (
          <ShopScreen
            userData={userData}
            onBack={() => navigateTo('dashboard')}
          />
        )}

        {screen === 'market' && (
          <MarketScreen
            userData={userData}
            categoryFilter={categoryFilter}
            onHome={() => navigateTo('dashboard')}
            onNetwork={() => navigateTo('network')}
            onWallet={() => navigateTo('wallet')}
            onProfile={() => navigateTo('profile')}
            onCategories={() => navigateTo('categories')}
            onProducts={() => navigateTo('products')}
            onProductPress={(p) => { setSelectedProduct(p); setProductDetailOrigin('market'); navigateTo('productDetail'); }}
            onCartPress={() => navigateTo('cart')}
            onNotifications={() => { setNotificationOrigin('market'); navigateTo('notifications'); }}
          />
        )}

        {screen === 'categories' && (
          <CategoriesScreen
            userData={userData}
            onBack={() => navigateTo('market')}
            onHome={() => navigateTo('dashboard')}
            onNetwork={() => navigateTo('network')}
            onWallet={() => navigateTo('wallet')}
            onSelectCategory={(filter) => {
              setCategoryFilter(filter);
              navigateTo('market');
            }}
          />
        )}

        {screen === 'products' && (
          <ProductsScreen
            userData={userData}
            onBack={() => navigateTo('market')}
            onHome={() => navigateTo('dashboard')}
            onNetwork={() => navigateTo('network')}
            onWallet={() => navigateTo('wallet')}
            onProductPress={(p) => { setSelectedProduct(p); setProductDetailOrigin('products'); navigateTo('productDetail'); }}
          />
        )}

        {screen === 'productDetail' && (
          <ProductDetailScreen
            product={selectedProduct}
            userData={userData}
            onBack={() => navigateTo(productDetailOrigin)}
            onCartPress={() => navigateTo('cart')}
            onBuyNow={(items) => { setCheckoutItems(items); navigateTo('checkout'); }}
          />
        )}

        {screen === 'wallet' && (
          <WalletScreen
            userData={userData}
            onBack={() => navigateTo('dashboard')}
            onHome={() => navigateTo('dashboard')}
            onMarket={() => navigateTo('market')}
            onNetwork={() => navigateTo('network')}
            onProfile={() => navigateTo('profile')}
          />
        )}

        {screen === 'profile' && (
          <ProfileScreen
            userData={userData}
            onHome={() => navigateTo('dashboard')}
            onMarket={() => navigateTo('market')}
            onWallet={() => navigateTo('wallet')}
            onNetwork={() => navigateTo('network')}
            onPersonalInfo={() => navigateTo('profileInfo')}
            onOrders={() => navigateTo('orders')}
            onPartnerSeller={() => navigateTo('partnerOnboarding')}
            onCustomerSupport={() => navigateTo('customerSupport')}
            onSettings={() => navigateTo('settings')}
            onSecurity={() => navigateTo('securityPrivacy')}
            onRewards={() => navigateTo('rewardsBonuses')}
            onAddresses={() => navigateTo('address')}
          />
        )}

        {screen === 'customerSupport' && (
          <CustomerSupportScreen
            userData={userData}
            onBack={() => navigateTo('profile')}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            userData={userData}
            onBack={() => navigateTo('profile')}
          />
        )}

        {screen === 'securityPrivacy' && (
          <SecurityPrivacyScreen
            userData={userData}
            onBack={() => navigateTo('profile')}
          />
        )}

        {screen === 'rewardsBonuses' && (
          <RewardsBonusesScreen
            userData={userData}
            onBack={() => navigateTo('profile')}
          />
        )}

        {screen === 'notifications' && (
          <NotificationsScreen
            userData={userData}
            onBack={() => navigateTo(notificationOrigin || 'dashboard')}
          />
        )}

        {screen === 'activities' && (
          <ActivitiesScreen
            userData={userData}
            onBack={() => navigateTo('dashboard')}
          />
        )}

        {screen === 'orders' && (
          <OrdersScreen
            userData={userData}
            onBack={() => navigateTo('profile')}
            navigateTo={(scr, params) => {
              if (scr === 'orderStatus' && params?.orderId) {
                setOrderViewId(params.orderId);
              }
              navigateTo(scr);
            }}
          />
        )}

        {screen === 'articleDetails' && (
          <ArticleDetailsScreen
            update={selectedUpdate}
            onBack={() => navigateTo('dashboard')}
          />
        )}

        {screen === 'address' && (
          <AddressScreen
            userId={userData?.userId}
            onBack={() => navigateTo('profile')}
            navigateTo={(scr, params) => {
              if (scr === 'addressForm') {
                setAddressFormParams(params || {});
              }
              navigateTo(scr);
            }}
          />
        )}

        {screen === 'addressForm' && (
          <AddressFormScreen
            userId={userData?.userId}
            mode={addressFormParams?.mode || 'add'}
            addressId={addressFormParams?.addressId}
            onBack={() => navigateTo('address')}
            onSaved={() => navigateTo('address')}
          />
        )}

        {screen === 'profileInfo' && (
          <ProfileInfoScreen
            userData={userData}
            onBack={() => navigateTo('profile')}
          />
        )}

        {screen === 'partnerOnboarding' && (
          <PartnerOnboardingScreen
            onStart={() => navigateTo('partnerDashboard')}
            onBack={() => navigateTo('profile')}
          />
        )}

        {screen === 'partnerDashboard' && (
          <PartnerDashboardScreen
            userData={userData}
            onBack={() => navigateTo('profile')}
            onSubmit={(existingProduct) => {
              setEditPartnerProduct(existingProduct || null);
              navigateTo('productSubmission');
            }}
          />
        )}

        {screen === 'productSubmission' && (
          <ProductSubmissionScreen
            userData={userData}
            existingProduct={editPartnerProduct}
            onBack={() => navigateTo('partnerDashboard')}
            onSuccess={() => {
              setEditPartnerProduct(null);
              navigateTo('partnerDashboard');
            }}
          />
        )}

        {screen === 'cart' && (
          <CartScreen
            userData={userData}
            onBack={() => navigateTo(selectedProduct ? 'productDetail' : 'market')}
            onCheckout={(items) => { setCheckoutItems(items); navigateTo('checkout'); }}
          />
        )}

        {screen === 'checkout' && (
          <CheckoutScreen
            userData={userData}
            cartItems={checkoutItems}
            onBack={() => navigateTo('cart')}
            onOrderPlaced={(order) => { setPlacedOrder(order); navigateTo('orderSuccess'); }}
          />
        )}

        {screen === 'orderSuccess' && (
          <OrderSuccessScreen
            order={placedOrder}
            onTrackOrder={() => navigateTo('orderStatus')}
            onContinueShopping={() => navigateTo('market')}
            onProductPress={(p) => { setSelectedProduct(p); navigateTo('productDetail'); }}
          />
        )}

        {screen === 'orderStatus' && (
          <OrderStatusScreen
            orderId={orderViewId || placedOrder?.id}
            userData={userData}
            onBack={() => navigateTo('orders')}
            onContinueShopping={() => navigateTo('market')}
          />
        )}

        {/* ── No Internet Overlay — sits on top of all screens ── */}
        {!isConnected && <NoInternetOverlay onRefresh={handleRefresh} />}

      </View>
    </ErrorBoundary>
  );
}
