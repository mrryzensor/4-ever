import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Heart,
  Calendar,
  MapPin,
  Clock,
  Sparkles,
  Users,
  Settings as SettingsIcon,
  Music,
  Camera,
  Film,
  Gift,
  MessageSquareHeart,
  ChevronUp,
  Menu,
  X,
  ArrowLeft,
  Crown,
  LogIn,
  LayoutDashboard,
  Eye,
  SlidersHorizontal,
  Share2,
  Maximize2,
  Minimize2,
  Cake
} from 'lucide-react';
import { WeddingSettings, Guest, UserProfile, PlanId, LandingSectionId, CardStyle, CardStyleId } from './types.ts';
import { AudioPlayer } from './components/AudioPlayer.tsx';
import { EnvelopeCard } from './components/EnvelopeCard.tsx';
import { RsvpSection } from './components/RsvpSection.tsx';
import { PhotoGallery } from './components/PhotoGallery.tsx';
import { VideoSection } from './components/VideoSection.tsx';
import { ItinerarySection } from './components/ItinerarySection.tsx';
import { DressCodeSection } from './components/DressCodeSection.tsx';
import { LocationsSection } from './components/LocationsSection.tsx';
import { GiftRegistrySection } from './components/GiftRegistrySection.tsx';
import { HotelsSection } from './components/HotelsSection.tsx';
import { GuestbookSection } from './components/GuestbookSection.tsx';
import { InvitationLetter } from './components/InvitationLetter.tsx';
import { InvitationDoors } from './components/InvitationDoors.tsx';

// Quince Años (XV Años) Specialized Components
import { AudioPlayer as XvAudioPlayer } from './xv/components/AudioPlayer.tsx';
import { DEFAULT_XV_SETTINGS } from './xv/defaultSettings.ts';
import { XV_CARD_THEMES, applyXvThemeScrollbar } from './xv/themes.ts';

// Cumpleaños (Birthday) Specialized Components
import { AudioPlayer as BirthdayAudioPlayer } from './birthday/components/AudioPlayer.tsx';
import { DEFAULT_BIRTHDAY_SETTINGS } from './birthday/defaultSettings.ts';
import { BIRTHDAY_CARD_THEMES, applyBirthdayThemeScrollbar } from './birthday/themes.ts';

import {
  AnimatedFloatingPetals,
  AnimatedFloralDivider,
  AnimatedWeddingRings,
} from './components/AnimatedSvgs.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { DemoStyleBar } from './components/DemoStyleBar.tsx';
import { ToastContainer } from './components/ToastContainer.tsx';
import { toast } from './lib/toast.ts';
import { CARD_THEMES, applyThemeScrollbar } from './lib/themes.ts';
import { formatHeroDate } from './lib/dateFormatters.ts';
import { DEMO_WEDDING_ID, DEMO_XV_ID, DEMO_BIRTHDAY_ID, getEventPresentation, resolveEventType } from './lib/eventUtils.ts';
import { SUBSCRIPTION_PLANS } from './data/plans.ts';
import { getLandingSectionOrder } from './lib/sectionOrder.ts';
import { getThemeFontFamily } from './lib/rsvpButtonStyle.ts';
import { resolveNumberFontFamily } from './lib/numberFonts.ts';
import { NumberFontContext } from './lib/NumberFontContext.ts';
import { resolveInvitationTheme } from './lib/invitationTheme.ts';
import { preloadInvitationVideos } from './lib/videoPreload.ts';
import { DEFAULT_WEDDING_SETTINGS } from './data/defaultSettings.ts';

type AppView = 'portal' | 'landing' | 'dashboard' | 'invitation' | 'admin' | 'ceo';
type EventCategory = 'bodas' | 'xv' | 'birthday';

const DEFAULT_HERO_IMAGE = 'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=2070&auto=format&fit=crop';

const AdminDashboard = React.lazy(() => import('./components/AdminDashboard.tsx').then((module) => ({ default: module.AdminDashboard })));
const LandingPage = React.lazy(() => import('./components/LandingPage.tsx').then((module) => ({ default: module.LandingPage })));
const UserDashboard = React.lazy(() => import('./components/UserDashboard.tsx').then((module) => ({ default: module.UserDashboard })));
const CeoMasterDashboard = React.lazy(() => import('./components/CeoMasterDashboard.tsx').then((module) => ({ default: module.CeoMasterDashboard })));
const MainPortalLanding = React.lazy(() => import('./components/MainPortalLanding.tsx').then((module) => ({ default: module.MainPortalLanding })));
const XvLandingPage = React.lazy(() => import('./xv/components/LandingPage.tsx').then((module) => ({ default: module.LandingPage })));
const XvAdminDashboard = React.lazy(() => import('./xv/components/AdminDashboard.tsx').then((module) => ({ default: module.AdminDashboard })));
const XvEnvelopeCard = React.lazy(() => import('./xv/components/EnvelopeCard.tsx').then((module) => ({ default: module.EnvelopeCard })));
const XvDemoStyleBar = React.lazy(() => import('./xv/components/DemoStyleBar.tsx').then((module) => ({ default: module.DemoStyleBar })));
const XvPhotoGallery = React.lazy(() => import('./xv/components/PhotoGallery.tsx').then((module) => ({ default: module.PhotoGallery })));
const XvVideoSection = React.lazy(() => import('./xv/components/VideoSection.tsx').then((module) => ({ default: module.VideoSection })));
const XvRsvpSection = React.lazy(() => import('./xv/components/RsvpSection.tsx').then((module) => ({ default: module.RsvpSection })));
const XvGuestbookSection = React.lazy(() => import('./xv/components/GuestbookSection.tsx').then((module) => ({ default: module.GuestbookSection })));
const BirthdayLandingPage = React.lazy(() => import('./birthday/components/LandingPage.tsx').then((module) => ({ default: module.LandingPage })));
const BirthdayAdminDashboard = React.lazy(() => import('./birthday/components/AdminDashboard.tsx').then((module) => ({ default: module.AdminDashboard })));
const BirthdayEnvelopeCard = React.lazy(() => import('./birthday/components/EnvelopeCard.tsx').then((module) => ({ default: module.EnvelopeCard })));
const BirthdayDemoStyleBar = React.lazy(() => import('./birthday/components/DemoStyleBar.tsx').then((module) => ({ default: module.DemoStyleBar })));
const BirthdayPhotoGallery = React.lazy(() => import('./birthday/components/PhotoGallery.tsx').then((module) => ({ default: module.PhotoGallery })));
const BirthdayVideoSection = React.lazy(() => import('./birthday/components/VideoSection.tsx').then((module) => ({ default: module.VideoSection })));
const BirthdayRsvpSection = React.lazy(() => import('./birthday/components/RsvpSection.tsx').then((module) => ({ default: module.RsvpSection })));
const BirthdayGuestbookSection = React.lazy(() => import('./birthday/components/GuestbookSection.tsx').then((module) => ({ default: module.GuestbookSection })));

const PageModuleFallback: React.FC<{ message: string }> = ({ message }) => (
  <div className="min-h-screen bg-[#FDFCF0] flex items-center justify-center px-6" role="status" aria-live="polite">
    <div className="flex items-center gap-3 rounded-2xl border border-[#E5E2D0] bg-white px-5 py-4 text-[#5A5A40] shadow-sm">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#D8D2BC] border-t-[#5A5A40]" aria-hidden="true" />
      <span className="font-serif text-sm">{message}</span>
    </div>
  </div>
);

const getPrimaryHeroImage = (settings?: WeddingSettings | null) => {
  if (typeof settings?.heroPhotos === 'string' && settings.heroPhotos.trim()) {
    try {
      const parsed = JSON.parse(settings.heroPhotos);
      if (Array.isArray(parsed)) {
        const firstPhoto = parsed.find((photo) => typeof photo === 'string' && photo.trim());
        if (firstPhoto) return firstPhoto.trim();
      }
    } catch {
      const firstPhoto = settings.heroPhotos.split(',').map((photo) => photo.trim()).find(Boolean);
      if (firstPhoto) return firstPhoto;
    }
  }

  return settings?.coverPhoto?.trim() || DEFAULT_HERO_IMAGE;
};

export default function App() {
  // Helper to extract path slug e.g. "/bodasergioylore" -> "bodasergioylore"
  const getPathSlug = () => {
    if (typeof window === 'undefined') return null;
    const segments = window.location.pathname.split('/').filter(Boolean);
    const reserved = [
      'api', 'uploads', 'src', 'assets', 'admin', 'dashboard', 'ceo', 'landing',
      'login', 'register', 'ingresar', 'registro', 'signin', 'signup',
      'demo', 'demostracion',
      'boda', 'bodas', 'xv', 'quince', 'quinceanera', 'birthday', 'cumple', 'cumpleanos', 'cumpleaños', 'portal', 'mis-eventos'
    ];
    if (segments.length === 1 && !reserved.includes(segments[0].toLowerCase())) {
      return decodeURIComponent(segments[0]);
    }
    return null;
  };

  // Helper to detect if URL points directly to demo
  const checkIsDemoUrl = () => {
    if (typeof window === 'undefined') return false;
    const pathname = window.location.pathname.toLowerCase();
    const search = new URLSearchParams(window.location.search);
    const hash = window.location.hash.toLowerCase();
    return (
      pathname === '/demo' ||
      pathname === '/demostracion' ||
      search.get('mode') === 'demo' ||
      search.get('demo') === 'true' ||
      search.get('demo') === '1' ||
      hash === '#demo'
    );
  };

  // Helper to detect if URL points directly to login or register
  const getInitialAuth = (): { isOpen: boolean; mode: 'login' | 'register' } => {
    if (typeof window === 'undefined') return { isOpen: false, mode: 'register' };
    const pathname = window.location.pathname.toLowerCase();
    const search = new URLSearchParams(window.location.search);
    const authQuery = search.get('auth') || search.get('mode');
    const hash = window.location.hash.toLowerCase();

    if (
      pathname === '/login' ||
      pathname === '/ingresar' ||
      pathname === '/signin' ||
      authQuery === 'login' ||
      authQuery === 'ingresar' ||
      hash === '#login'
    ) {
      return { isOpen: true, mode: 'login' };
    }

    if (
      pathname === '/register' ||
      pathname === '/registro' ||
      pathname === '/signup' ||
      authQuery === 'register' ||
      authQuery === 'registro' ||
      hash === '#register'
    ) {
      return { isOpen: true, mode: 'register' };
    }

    return { isOpen: false, mode: 'register' };
  };

  const initialAuth = getInitialAuth();

  // Navigation & View state
  const [currentView, setCurrentView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      if (checkIsDemoUrl()) return 'invitation';

      const search = new URLSearchParams(window.location.search);
      const mode = search.get('mode');
      const w = search.get('w') || search.get('wedding');
      if (mode === 'preview_embed' || mode === 'invitation') return 'invitation';
      if (mode === 'admin') return w ? 'admin' : 'dashboard';
      if (mode === 'dashboard') return 'dashboard';
      if (mode === 'ceo') return 'ceo';
      if (mode === 'portal') return 'portal';

      const pathname = window.location.pathname.toLowerCase();
      if (
        pathname === '/boda' ||
        pathname === '/bodas' ||
        pathname === '/xv' ||
        pathname === '/quince' ||
        pathname === '/quinceanera' ||
        pathname === '/birthday' ||
        pathname === '/cumple' ||
        pathname === '/cumpleanos' ||
        pathname === '/cumpleaños' ||
        pathname === '/landing'
      ) {
        return 'landing';
      }
      if (pathname === '/portal') {
        return 'portal';
      }

      const pathSlug = getPathSlug();
      if (pathSlug) return 'invitation';

      // If user directly specifies ?event=bodas or ?event=xv, go to that event landing
      const eventParam = search.get('event') || search.get('tipo');
      if (eventParam) return 'landing';

      // Default to portal view so user can choose event type
      return 'portal';
    }
    return 'portal';
  });

  // User & Auth state
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('atelier_user_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(initialAuth.isOpen);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>(initialAuth.mode);
  const [authSelectedPlan, setAuthSelectedPlan] = useState<PlanId>('atelier');

  // Google completes on the server and returns with an HTTP-only app session.
  // Hydrate that session before sending the user to their event dashboard.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const query = new URLSearchParams(window.location.search);
    const googleLogin = query.get('googleLogin');
    if (!googleLogin) return;

    const clearGoogleLoginMarker = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete('googleLogin');
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    };

    if (googleLogin !== 'success') {
      clearGoogleLoginMarker();
      setAuthModalMode('login');
      setIsAuthModalOpen(true);
      return;
    }

    let cancelled = false;
    fetch('/api/auth/session', { credentials: 'same-origin' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.user) throw new Error(data.error || 'No se pudo recuperar la sesión.');
        return data.user as UserProfile;
      })
      .then((user) => {
        if (cancelled) return;
        localStorage.setItem('wedding_user', JSON.stringify(user));
        localStorage.setItem('atelier_user_session', JSON.stringify(user));
        setCurrentUser(user);
        setCurrentView('dashboard');
        setIsAuthModalOpen(false);
        clearGoogleLoginMarker();
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('Could not restore Google app session:', error);
        clearGoogleLoginMarker();
        setAuthModalMode('login');
        setIsAuthModalOpen(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Open & Close Auth with URL history updates
  const openAuth = (mode: 'login' | 'register', plan?: PlanId) => {
    setAuthModalMode(mode);
    if (plan) setAuthSelectedPlan(plan);
    setIsAuthModalOpen(true);
    if (typeof window !== 'undefined') {
      const targetPath = mode === 'login' ? '/login' : '/register';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ authMode: mode }, '', targetPath);
      }
    }
  };

  const closeAuth = () => {
    setIsAuthModalOpen(false);
    if (typeof window !== 'undefined') {
      const currentPath = window.location.pathname.toLowerCase();
      if (['/login', '/register', '/ingresar', '/registro', '/signin', '/signup'].includes(currentPath)) {
        window.history.pushState(null, '', '/');
      }
    }
  };

  // Event Domain Category ('bodas' | 'xv' | 'birthday')
  const [eventCategory, setEventCategory] = useState<EventCategory>(() => {
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname.toLowerCase();
      // Explicit pathname takes precedence over previous localStorage
      if (pathname === '/boda' || pathname === '/bodas' || pathname.startsWith('/boda/') || pathname.startsWith('/bodas/')) {
        try { localStorage.setItem('atelier_event_category', 'bodas'); } catch (e) { }
        return 'bodas';
      }
      if (pathname === '/xv' || pathname === '/quince' || pathname === '/quinceanera' || pathname.startsWith('/xv/') || pathname.startsWith('/quince/')) {
        try { localStorage.setItem('atelier_event_category', 'xv'); } catch (e) { }
        return 'xv';
      }
      if (pathname === '/birthday' || pathname === '/cumple' || pathname === '/cumpleanos' || pathname === '/cumpleaños' || pathname.startsWith('/birthday/') || pathname.startsWith('/cumple/')) {
        try { localStorage.setItem('atelier_event_category', 'birthday'); } catch (e) { }
        return 'birthday';
      }

      const params = new URLSearchParams(window.location.search);
      const cat = params.get('event') || params.get('tipo');
      if (cat && resolveEventType(cat) === 'xv') return 'xv';
      if (cat && resolveEventType(cat) === 'birthday') return 'birthday';
      if (cat === 'bodas' || cat === 'boda') return 'bodas';

      const pathSlug = getPathSlug()?.toLowerCase();
      if (pathSlug && (pathSlug.startsWith('xv') || pathSlug.startsWith('quince') || pathSlug.includes('-xv-') || pathSlug.endsWith('-xv'))) {
        return 'xv';
      }
      if (pathSlug && (pathSlug.startsWith('birthday') || pathSlug.startsWith('cumple') || pathSlug.includes('-birthday-') || pathSlug.includes('-cumple-'))) {
        return 'birthday';
      }
      const wParam = (params.get('w') || params.get('wedding') || '').toLowerCase();
      if (wParam.startsWith('xv') || wParam.startsWith('quince') || wParam.includes('-xv-') || wParam.endsWith('-xv')) {
        return 'xv';
      }
      if (wParam.startsWith('birthday') || wParam.startsWith('cumple') || wParam.includes('-birthday-') || wParam.includes('-cumple-')) {
        return 'birthday';
      }
      const saved = localStorage.getItem('atelier_event_category');
      if (saved === 'xv') return 'xv';
      if (saved === 'birthday') return 'birthday';
    }
    return 'bodas';
  });

  const [currentWeddingId, setCurrentWeddingId] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname.toLowerCase();
      if (pathname === '/xv' || pathname === '/quince' || pathname === '/quinceanera') return DEMO_XV_ID;
      if (pathname === '/birthday' || pathname === '/cumple' || pathname === '/cumpleanos' || pathname === '/cumpleaños') return DEMO_BIRTHDAY_ID;
      if (pathname === '/boda' || pathname === '/bodas') return DEMO_WEDDING_ID;

      const params = new URLSearchParams(window.location.search);
      const cat = params.get('event') || params.get('tipo');
      const resolvedCat = cat ? resolveEventType(cat) : eventCategory;
      const isDemo = checkIsDemoUrl();
      if (isDemo) return resolvedCat === 'xv' ? DEMO_XV_ID : resolvedCat === 'birthday' ? DEMO_BIRTHDAY_ID : DEMO_WEDDING_ID;
      const w = params.get('w') || params.get('wedding');
      if (w && !isNaN(Number(w))) return Number(w);
    }
    return DEMO_WEDDING_ID;
  });
  const [hasOpenedInvitation, setHasOpenedInvitation] = useState(false);

  // Active Event Settings State
  const [settings, setSettings] = useState<WeddingSettings>(() => {
    if (typeof window !== 'undefined') {
      const mode = new URLSearchParams(window.location.search).get('mode');
      if (mode === 'preview_embed') {
        try {
          const saved = sessionStorage.getItem('atelier_live_settings') || localStorage.getItem('atelier_live_settings');
          if (saved) {
            return JSON.parse(saved);
          }
        } catch (e) { }
      }
    }
    return eventCategory === 'xv' ? DEFAULT_XV_SETTINGS : eventCategory === 'birthday' ? DEFAULT_BIRTHDAY_SETTINGS : DEFAULT_WEDDING_SETTINGS;
  });
  const [previewSettingsReady, setPreviewSettingsReady] = useState(() => {
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('mode') !== 'preview_embed';
  });

  // Once an event is loaded, its persisted type is the source of truth for
  // the editor and invitation. URL/local state is only used while loading.
  const settingsEventCategory = resolveEventType(settings?.eventType, settings?.slug);

  const switchEventCategory = (category: EventCategory) => {
    setEventCategory(category);
    if (typeof window !== 'undefined') {
      localStorage.setItem('atelier_event_category', category);
      const targetPath = category === 'xv' ? '/xv' : category === 'birthday' ? '/birthday' : '/boda';
      window.history.pushState({}, '', targetPath);
    }
    if (category === 'xv') {
      setCurrentWeddingId(DEMO_XV_ID);
      setSettings(DEFAULT_XV_SETTINGS);
      toast.info('Modo Quince Años (XV) activado', 'Atelier XV');
    } else if (category === 'birthday') {
      setCurrentWeddingId(DEMO_BIRTHDAY_ID);
      setSettings(DEFAULT_BIRTHDAY_SETTINGS);
      toast.info('Modo Cumpleaños activado', 'Atelier Cumpleaños');
    } else {
      setCurrentWeddingId(DEMO_WEDDING_ID);
      setSettings(DEFAULT_WEDDING_SETTINGS);
      toast.info('Modo Bodas Nupciales activado', 'Atelier Nupcial');
    }
  };

  const [loadingWedding, setLoadingWedding] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    const hasInvitationIdentifier = Boolean(
      getPathSlug() ||
      params.get('w') ||
      params.get('wedding') ||
      params.get('mode') === 'invitation' ||
      checkIsDemoUrl(),
    );
    return hasInvitationIdentifier;
  });
  const [lockedEventMessage, setLockedEventMessage] = useState('');
  const [readyHeroResourceKey, setReadyHeroResourceKey] = useState<string | null>(null);
  const [activeGuest, setActiveGuest] = useState<Guest | null>(null);
  const [isInlineRsvpOpen, setIsInlineRsvpOpen] = useState(false);
  const [showRsvpModal, setShowRsvpModal] = useState(false);
  const [showAdminDashboard, setShowAdminDashboard] = useState(false);
  const [initialAdminTab, setInitialAdminTab] = useState<'guests' | 'settings'>('settings');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHostPill, setShowHostPill] = useState(true);
  const [isViewingDemo, setIsViewingDemo] = useState<boolean>(() => checkIsDemoUrl());

  useEffect(() => {
    if (currentView === 'invitation') setHasOpenedInvitation(false);
  }, [currentView, currentWeddingId]);

  useEffect(() => {
    if (!isInlineRsvpOpen || typeof window === 'undefined' || !window.matchMedia('(max-width: 767px)').matches) return;

    const frameId = window.requestAnimationFrame(() => {
      document.getElementById('rsvp-inline')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [isInlineRsvpOpen]);

  const openSubscriptionUpgrade = () => {
    const target = new URL(window.location.origin);
    target.searchParams.set('upgrade', '1');
    if (currentUser) {
      setCurrentView('dashboard');
    } else {
      target.searchParams.set('auth', 'login');
      openAuth('login');
    }
    window.history.pushState({}, '', target.toString());
  };

  // Listen to popstate and url changes for direct login/register, /demo, /boda, /xv routing
  useEffect(() => {
    const handleUrlAuthChange = () => {
      if (typeof window === 'undefined') return;
      const pathname = window.location.pathname.toLowerCase();
      const search = new URLSearchParams(window.location.search);
      const authQuery = search.get('auth') || search.get('mode');
      const hash = window.location.hash.toLowerCase();

      if (['/login', '/ingresar', '/signin'].includes(pathname) || authQuery === 'login' || hash === '#login') {
        setAuthModalMode('login');
        setIsAuthModalOpen(true);
      } else if (['/register', '/registro', '/signup'].includes(pathname) || authQuery === 'register' || hash === '#register') {
        setAuthModalMode('register');
        setIsAuthModalOpen(true);
      } else if (pathname === '/demo' || pathname === '/demostracion' || authQuery === 'demo' || hash === '#demo') {
        setIsViewingDemo(true);
        const eventParam = search.get('event') || search.get('tipo');
        const targetCategory = (eventParam ? resolveEventType(eventParam) : eventCategory) as EventCategory;
        setEventCategory(targetCategory);
        setCurrentWeddingId(targetCategory === 'xv' ? DEMO_XV_ID : targetCategory === 'birthday' ? DEMO_BIRTHDAY_ID : DEMO_WEDDING_ID);
        setSettings(targetCategory === 'xv' ? DEFAULT_XV_SETTINGS : targetCategory === 'birthday' ? DEFAULT_BIRTHDAY_SETTINGS : DEFAULT_WEDDING_SETTINGS);
        setCurrentView('invitation');
      } else if (pathname === '/boda' || pathname === '/bodas') {
        setEventCategory('bodas');
        try { localStorage.setItem('atelier_event_category', 'bodas'); } catch (e) { }
        setCurrentWeddingId(DEMO_WEDDING_ID);
        setSettings(DEFAULT_WEDDING_SETTINGS);
        setIsViewingDemo(false);
        setCurrentView('landing');
      } else if (pathname === '/xv' || pathname === '/quince' || pathname === '/quinceanera') {
        setEventCategory('xv');
        try { localStorage.setItem('atelier_event_category', 'xv'); } catch (e) { }
        setCurrentWeddingId(DEMO_XV_ID);
        setSettings(DEFAULT_XV_SETTINGS);
        setIsViewingDemo(false);
        setCurrentView('landing');
      } else if (pathname === '/birthday' || pathname === '/cumple' || pathname === '/cumpleanos' || pathname === '/cumpleaños') {
        setEventCategory('birthday');
        try { localStorage.setItem('atelier_event_category', 'birthday'); } catch (e) { }
        setCurrentWeddingId(DEMO_BIRTHDAY_ID);
        setSettings(DEFAULT_BIRTHDAY_SETTINGS);
        setIsViewingDemo(false);
        setCurrentView('landing');
      } else if (pathname === '/portal' || pathname === '/') {
        setIsViewingDemo(false);
        setCurrentView('portal');
      }
    };

    window.addEventListener('popstate', handleUrlAuthChange);
    window.addEventListener('hashchange', handleUrlAuthChange);
    return () => {
      window.removeEventListener('popstate', handleUrlAuthChange);
      window.removeEventListener('hashchange', handleUrlAuthChange);
    };
  }, []);

  // Monitor browser fullscreen change events
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Keep site chrome in sync with the effective palette, including advanced overrides.
  useEffect(() => {
    if (settings?.cardStyle) {
      const paletteStyle = settings.colorPaletteStyle && settings.colorPaletteStyle !== 'auto'
        ? settings.colorPaletteStyle
        : settings.cardStyle;
      if (settingsEventCategory === 'xv') {
        applyXvThemeScrollbar(paletteStyle as CardStyle);
      } else if (settingsEventCategory === 'birthday') {
        applyBirthdayThemeScrollbar(paletteStyle as CardStyle);
      } else {
        applyThemeScrollbar(paletteStyle as CardStyle);
      }
      if (settings.customAccentColor) {
        const prefix = (settingsEventCategory === 'xv' || settingsEventCategory === 'birthday') ? '--theme-scrollbar' : '--scrollbar';
        document.documentElement.style.setProperty(`${prefix}-thumb`, settings.customAccentColor);
        document.documentElement.style.setProperty(`${prefix}-thumb-hover`, settings.customAccentColor);
      }
    }
  }, [settings?.cardStyle, settings?.colorPaletteStyle, settings?.customAccentColor, settingsEventCategory]);

  // Keep browser title and share metadata synchronized with the resolved event.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const presentation = getEventPresentation(settings?.eventType, settings?.slug);
    const coupleNames = settings?.coupleNames?.trim() || presentation.defaultName;
    const formattedDate = formatHeroDate(
      settings?.eventDate || '2026-11-28',
      settings?.heroDateFormat || 'literal-short',
      settings?.heroCustomDateText,
    );
    const location = settings?.receptionVenue || settings?.ceremonyVenue || 'nuestra celebración';
    const invitationDescription = `${settings?.welcomeSubtitle || 'Nos emociona compartir este día tan especial contigo.'} • ${formattedDate} en ${location}. Abre tu carta de invitación para ver los detalles y confirmar tu asistencia.`;
    const previewEmbed = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'preview_embed';
    const demoMode = (isViewingDemo || (!currentUser && currentWeddingId === DEMO_WEDDING_ID && !getPathSlug())) && !previewEmbed;

    let title = '2date Atelier | Invitaciones Digitales & RSVP';
    let description = 'Invitaciones digitales interactivas con música, cuenta regresiva, confirmación RSVP, itinerario y galería para bodas y XV Años.';

    if (currentView === 'landing') {
      title = presentation.landingTitle;
      description = presentation.landingDescription;
    } else if (currentView === 'ceo') {
      title = 'Supervisión Centralizada Master — Atelier CEO';
      description = 'Supervisión y administración centralizada de eventos, usuarios e invitaciones.';
    } else if (currentView === 'admin') {
      title = `${presentation.label} — Atelier de Diseño & Configuración | ${coupleNames}`;
      description = `Edita la invitación de ${presentation.label.toLowerCase()} de ${coupleNames}.`;
    } else if (currentView === 'invitation') {
      title = presentation.invitationTitle(coupleNames, activeGuest?.fullName);
      description = invitationDescription;
    } else if (currentView === 'dashboard') {
      title = `Mis Eventos — ${coupleNames}`;
      description = 'Administra tus invitaciones, eventos, invitados y confirmaciones RSVP.';
    }

    document.title = title;

    const setMeta = (selector: string, content: string) => {
      const element = document.querySelector<HTMLMetaElement>(selector);
      if (element) element.setAttribute('content', content);
    };
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:site_name"]', presentation.siteName(coupleNames));
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);

    if (settings?.id && currentView === 'invitation' && !demoMode) {
      const identifier = settings.slug || String(settings.id);
      const socialImageVersion = settings.updatedAt || `${settings.eventDate || ''}-${settings.coupleNames || ''}`;
      const ogImageUrl = `${window.location.origin}/api/og-image?wedding=${encodeURIComponent(identifier)}&v=${encodeURIComponent(String(socialImageVersion))}`;
      setMeta('meta[property="og:image"]', ogImageUrl);
      setMeta('meta[property="og:image:secure_url"]', ogImageUrl);
      setMeta('meta[name="twitter:image"]', ogImageUrl);
      setMeta('meta[property="og:url"]', window.location.href);
    }
  }, [currentView, settings?.id, settings?.slug, settings?.eventType, settings?.coupleNames, settings?.eventDate, settings?.updatedAt, settings?.eventTime, settings?.welcomeSubtitle, settings?.receptionVenue, settings?.ceremonyVenue, settings?.heroDateFormat, settings?.heroCustomDateText, activeGuest?.fullName, eventCategory, isViewingDemo, currentUser?.uid, currentWeddingId]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else if ((document.documentElement as any).webkitRequestFullscreen) {
          await (document.documentElement as any).webkitRequestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch (err) {
      console.warn('Fullscreen toggle not permitted or failed:', err);
    }
  };

  // Parse URL parameters on initial load
  useEffect(() => {
    const search = window.location.search;
    const params = new URLSearchParams(search);
    let weddingParam = params.get('w') || params.get('wedding') || getPathSlug();
    let guestCode = params.get('code');
    const modeParam = params.get('mode');

    // Fallback regex matching for ?w=slug?code=XYZ or combined queries
    if (!guestCode) {
      const codeMatch = search.match(/[?&]code=([^&?#]+)/i);
      if (codeMatch) guestCode = decodeURIComponent(codeMatch[1]);
    }
    if (!weddingParam) {
      const wMatch = search.match(/[?&]w=([^&?#]+)/i) || search.match(/[?&]wedding=([^&?#]+)/i);
      if (wMatch) weddingParam = decodeURIComponent(wMatch[1]);
    }

    const pathname = window.location.pathname.toLowerCase();
    const eventParam = params.get('event') || params.get('tipo');

    if (pathname === '/boda' || pathname === '/bodas') {
      setEventCategory('bodas');
      try { localStorage.setItem('atelier_event_category', 'bodas'); } catch (e) { }
      setCurrentWeddingId(DEMO_WEDDING_ID);
      setSettings(DEFAULT_WEDDING_SETTINGS);
      setIsViewingDemo(false);
      setCurrentView('landing');
      setLoadingWedding(false);
      return;
    }
    if (pathname === '/xv' || pathname === '/quince' || pathname === '/quinceanera') {
      setEventCategory('xv');
      try { localStorage.setItem('atelier_event_category', 'xv'); } catch (e) { }
      setCurrentWeddingId(DEMO_XV_ID);
      setSettings(DEFAULT_XV_SETTINGS);
      setIsViewingDemo(false);
      setCurrentView('landing');
      setLoadingWedding(false);
      return;
    }
    if (pathname === '/birthday' || pathname === '/cumple' || pathname === '/cumpleanos' || pathname === '/cumpleaños') {
      setEventCategory('birthday');
      try { localStorage.setItem('atelier_event_category', 'birthday'); } catch (e) { }
      setCurrentWeddingId(DEMO_BIRTHDAY_ID);
      setSettings(DEFAULT_BIRTHDAY_SETTINGS);
      setIsViewingDemo(false);
      setCurrentView('landing');
      setLoadingWedding(false);
      return;
    }
    if (pathname === '/portal' || (pathname === '/' && !eventParam && !weddingParam && !guestCode && !modeParam && !checkIsDemoUrl())) {
      setIsViewingDemo(false);
      setCurrentView('portal');
      setLoadingWedding(false);
      return;
    }

    // Check if URL is pointing to demo
    const isDemo = checkIsDemoUrl();
    if (isDemo) {
      const targetCategory = (eventParam ? resolveEventType(eventParam) : eventCategory) as EventCategory;
      setEventCategory(targetCategory);
      setCurrentWeddingId(targetCategory === 'xv' ? DEMO_XV_ID : targetCategory === 'birthday' ? DEMO_BIRTHDAY_ID : DEMO_WEDDING_ID);
      setSettings(targetCategory === 'xv' ? DEFAULT_XV_SETTINGS : targetCategory === 'birthday' ? DEFAULT_BIRTHDAY_SETTINGS : DEFAULT_WEDDING_SETTINGS);
      setIsViewingDemo(true);
      setCurrentView('invitation');
      setLoadingWedding(false);

      // Ensure URL has ?event=xv or ?event=bodas or ?event=birthday explicitly on /demo
      const currentUrl = new URL(window.location.href);
      if (currentUrl.searchParams.get('event') !== targetCategory) {
        currentUrl.searchParams.set('event', targetCategory);
        window.history.replaceState({}, '', currentUrl.toString());
      }
    } else if (modeParam === 'preview_embed') {
      setCurrentView('invitation');
      try {
        const saved = sessionStorage.getItem('atelier_live_settings') || localStorage.getItem('atelier_live_settings');
        if (saved) {
          setSettings(JSON.parse(saved));
        }
      } catch (err) {
        console.warn('Could not read saved preview settings:', err);
      }
      setLoadingWedding(false);
      try {
        window.parent.postMessage({ type: 'ATELIER_EMBED_READY' }, '*');
      } catch (err) {
        console.warn('PostMessage to parent failed:', err);
      }
    } else if (weddingParam || guestCode) {
      if (weddingParam && !isNaN(Number(weddingParam))) {
        setCurrentWeddingId(Number(weddingParam));
      }
      setCurrentView(modeParam === 'admin' ? 'admin' : 'invitation');
    } else if (modeParam === 'dashboard') {
      setCurrentView('dashboard');
    } else if (modeParam === 'invitation') {
      setCurrentView('invitation');
    } else if (modeParam === 'admin') {
      setCurrentView(weddingParam ? 'admin' : 'dashboard');
    } else if (eventParam) {
      const targetCategory = resolveEventType(eventParam) as EventCategory;
      setEventCategory(targetCategory);
      setCurrentWeddingId(targetCategory === 'xv' ? DEMO_XV_ID : targetCategory === 'birthday' ? DEMO_BIRTHDAY_ID : DEMO_WEDDING_ID);
      setSettings(targetCategory === 'xv' ? DEFAULT_XV_SETTINGS : targetCategory === 'birthday' ? DEFAULT_BIRTHDAY_SETTINGS : DEFAULT_WEDDING_SETTINGS);
      setCurrentView('landing');
    } else {
      // Pure root URL default: Global Portal Landing
      setCurrentView('portal');
    }

    const handleScroll = () => {
      if (window.scrollY > 400) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll);

    // Live settings synchronization listener (for real-time atelier canvas simulation)
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'ATELIER_SYNC_SETTINGS' && event.data.settings) {
        React.startTransition(() => {
          setSettings(event.data.settings);
          setPreviewSettingsReady(true);
          setLoadingWedding(false);
        });
      }
    };
    window.addEventListener('message', handleMessage);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  // Fetch wedding configuration whenever currentWeddingId changes
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isEmbed = params.get('mode') === 'preview_embed';

    // In preview embed mode, we receive settings directly from the parent Atelier
    if (isEmbed) {
      return;
    }

    let weddingParam = params.get('w') || params.get('wedding') || getPathSlug();
    const isDemo = checkIsDemoUrl();

    // Do NOT fetch specific wedding or mutate URL if user is simply browsing Portal or generic Landing
    const shouldFetch = currentView === 'invitation' || currentView === 'admin' || Boolean(weddingParam) || isDemo;
    if (!shouldFetch) {
      setLoadingWedding(false);
      return;
    }

    const fetchWeddingConfig = async () => {
      try {
        setLoadingWedding(true);
        setLockedEventMessage('');
        const search = window.location.search;
        let guestCode = params.get('code');

        if (!weddingParam) {
          const wMatch = search.match(/[?&]w=([^&?#]+)/i) || search.match(/[?&]wedding=([^&?#]+)/i);
          if (wMatch) weddingParam = decodeURIComponent(wMatch[1]);
        }
        if (!guestCode) {
          const codeMatch = search.match(/[?&]code=([^&?#]+)/i);
          if (codeMatch) guestCode = decodeURIComponent(codeMatch[1]);
        }

        let url = `/api/wedding-config?weddingId=${currentWeddingId}`;
        if (weddingParam && isNaN(Number(weddingParam))) {
          url = `/api/wedding-config?slug=${encodeURIComponent(weddingParam)}`;
        }
        const invitationBranchSlug = params.get('branch');
        if (invitationBranchSlug) {
          const configUrl = new URL(url, window.location.origin);
          configUrl.searchParams.set('branch', invitationBranchSlug);
          url = `${configUrl.pathname}${configUrl.search}`;
        }

        const res = await fetch(url);
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          if (errorData?.planAccess?.locked) setLockedEventMessage(errorData.error || errorData.planAccess.upgradeMessage || 'El acceso a este evento terminó. Mejora tu suscripción para recuperarlo.');
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data && typeof data === 'object') {
            // Determine if the returned event data is XV or Bodas
            const resolvedCategory = resolveEventType(data.eventType ?? data.category, data.slug ?? weddingParam);
            const isXvData = resolvedCategory === 'xv';

            if (eventCategory !== resolvedCategory) {
              setEventCategory(resolvedCategory);
              try { localStorage.setItem('atelier_event_category', resolvedCategory); } catch (e) { }
            }

            // Cleanly fix conflicting URL event parameter ONLY if one was already present
            if (typeof window !== 'undefined') {
              const currentUrl = new URL(window.location.href);
              if (currentUrl.searchParams.has('event') && currentUrl.searchParams.get('event') !== resolvedCategory) {
                currentUrl.searchParams.set('event', resolvedCategory);
                window.history.replaceState({}, '', currentUrl.toString());
              }
            }

            const baseDefaults = isXvData ? DEFAULT_XV_SETTINGS : DEFAULT_WEDDING_SETTINGS;
            setSettings({ ...baseDefaults, ...data, eventType: resolvedCategory });
            if (data.id) {
              setCurrentWeddingId(data.id);
            }
          }

          // Check if guest code in URL
          if (guestCode && data?.id) {
            try {
              const guestRes = await fetch(`/api/rsvp/find?q=${encodeURIComponent(guestCode)}&weddingId=${data.id}`);
              if (guestRes.ok) {
                const guestData = await guestRes.json();
                setActiveGuest(guestData);
                try {
                  localStorage.setItem(`rsvp_guest_${data.id}`, JSON.stringify(guestData));
                } catch { }
              }
            } catch (guestErr) {
              console.warn('Could not find guest by code:', guestErr);
            }
          } else if (data?.id) {
            // General link: check if this user previously confirmed or filled RSVP on this device
            try {
              const savedGuestRaw = localStorage.getItem(`rsvp_guest_${data.id}`);
              if (savedGuestRaw) {
                const parsed = JSON.parse(savedGuestRaw);
                if (parsed?.accessCode) {
                  const guestRes = await fetch(`/api/rsvp/find?q=${encodeURIComponent(parsed.accessCode)}&weddingId=${data.id}`);
                  if (guestRes.ok) {
                    const freshGuest = await guestRes.json();
                    setActiveGuest(freshGuest);
                    try {
                      localStorage.setItem(`rsvp_guest_${data.id}`, JSON.stringify(freshGuest));
                    } catch { }
                  } else {
                    setActiveGuest(parsed);
                  }
                } else if (parsed?.fullName) {
                  setActiveGuest(parsed);
                }
              }
            } catch (storageErr) {
              console.warn('Could not restore saved guest session:', storageErr);
            }
          }
        }
      } catch (err) {
        console.warn('Could not fetch wedding config from server, using default settings:', err);
      } finally {
        setLoadingWedding(false);
      }
    };

    fetchWeddingConfig();
  }, [currentWeddingId]);

  const primaryHeroImage = getPrimaryHeroImage(settings);
  const heroTheme = settingsEventCategory === 'xv'
    ? (XV_CARD_THEMES[settings?.cardStyle] || XV_CARD_THEMES['romantic-floral'])
    : (CARD_THEMES[settings?.cardStyle] || CARD_THEMES['classic-gold']);
  const heroFontFamily = heroTheme.fontDisplay.match(/font-\["([^"]+)"\]/)?.[1]?.replaceAll('_', ' ') || 'Playfair Display';
  const heroResourceKey = `${settingsEventCategory}:${currentWeddingId}:${primaryHeroImage}:${heroFontFamily}`;

  // Keep the invitation's single loading screen visible until the first hero
  // image is decoded and the typography used above it is ready to render.
  useEffect(() => {
    if (currentView !== 'invitation' || loadingWedding || readyHeroResourceKey === heroResourceKey) return;

    let cancelled = false;
    let imageSettled = false;
    const image = new Image();
    const imageReady = new Promise<void>((resolve) => {
      const finish = () => {
        if (imageSettled) return;
        imageSettled = true;
        resolve();
      };
      const finishAfterDecode = () => {
        if (typeof image.decode === 'function' && image.naturalWidth > 0) {
          void image.decode().catch(() => undefined).finally(finish);
        } else {
          finish();
        }
      };

      image.onload = finishAfterDecode;
      image.onerror = finish;
      image.src = primaryHeroImage;
      if (image.complete) finishAfterDecode();
    });

    const fontsReady = typeof document !== 'undefined' && document.fonts
      ? Promise.allSettled([
        document.fonts.load(`400 48px "${heroFontFamily}"`),
        document.fonts.load('400 16px "Cormorant Garamond"'),
        document.fonts.load('400 16px "Plus Jakarta Sans"'),
        document.fonts.ready,
      ]).then(() => undefined)
      : Promise.resolve();

    void Promise.all([imageReady, fontsReady]).then(() => {
      if (!cancelled) setReadyHeroResourceKey(heroResourceKey);
    });

    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [currentView, loadingWedding, heroResourceKey, primaryHeroImage, heroFontFamily, readyHeroResourceKey]);

  // Precarga del vídeo mientras el invitado ve la carta/puerta: la sección de
  // vídeo no se monta hasta abrir, así que sin esto el búfer empezaría al
  // pulsar play. Calienta lista, póster y primeros MB en segundo plano.
  useEffect(() => {
    if (currentView !== 'invitation' || loadingWedding) return;
    if (!settings?.id || settings.showVideoMemories !== true) return;
    preloadInvitationVideos(settings.id);
  }, [currentView, loadingWedding, settings?.id, settings?.showVideoMemories]);

  const heroCountdownEnabled = settings?.showCountdown !== false && Boolean(settings?.heroShowCountdown);
  const hasVisibleContentSections = Boolean(
    settings?.showWelcomeSection !== false ||
    settings?.showItinerary !== false ||
    settings?.showLocations !== false ||
    settings?.showDressCode !== false ||
    settings?.showGiftRegistry !== false ||
    settings?.showPhotoGallery !== false ||
    Boolean(settings?.showVideoMemories) ||
    Boolean(settings?.showGuestbook) ||
    Boolean(settings?.showHotels) ||
    Boolean(settings?.showTips) ||
    settings?.showRsvpSection !== false
  );
  const isStandaloneHero = !hasVisibleContentSections && (settings?.showCountdown === false || heroCountdownEnabled);

  // When only the hero is active without any additional content sections, lock vertical scroll so the single-screen invitation fits cleanly without scrollbars
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (currentView === 'invitation' && isStandaloneHero) {
      document.documentElement.classList.add('overflow-hidden', 'h-full');
      document.body.classList.add('overflow-hidden', 'h-full');
    } else {
      document.documentElement.classList.remove('overflow-hidden', 'h-full');
      document.body.classList.remove('overflow-hidden', 'h-full');
    }
    return () => {
      document.documentElement.classList.remove('overflow-hidden', 'h-full');
      document.body.classList.remove('overflow-hidden', 'h-full');
    };
  }, [currentView, isStandaloneHero]);

  // Sync user profile to backend & localStorage
  const handleAuthSuccess = async (user: UserProfile, directToAdmin = false) => {
    setCurrentUser(user);
    localStorage.setItem('atelier_user_session', JSON.stringify(user));
    setIsAuthModalOpen(false);

    if (directToAdmin) {
      setCurrentWeddingId(DEMO_WEDDING_ID);
      setCurrentView('admin');
      setShowAdminDashboard(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // If CEO, redirect to CEO Master Dashboard
    if (user.role === 'ceo' || user.email === 'daviex14@gmail.com') {
      setCurrentView('ceo');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // A successful sign-in should always open the account's own event list,
    // including when the auth dialog was opened from an invitation preview.
    setCurrentView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = () => {
    void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
    setCurrentUser(null);
    localStorage.removeItem('atelier_user_session');
    setCurrentView('portal');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdatePlan = async (newPlan: PlanId) => {
    if (!currentUser) return;
    try {
      const res = await fetch('/api/user/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: currentUser.uid, plan: newPlan }),
      });
      if (res.ok) {
        const updated = await res.json();
        const newUser: UserProfile = { ...currentUser, plan: updated.plan };
        setCurrentUser(newUser);
        localStorage.setItem('atelier_user_session', JSON.stringify(newUser));
        toast.success(`¡Tu suscripción ha sido actualizada al ${SUBSCRIPTION_PLANS.find(p => p.id === newPlan)?.name}!`, 'Plan Actualizado');
      } else {
        const error = await res.json().catch(() => ({}));
        toast.error(error.error || 'No se pudo activar el plan seleccionado.', 'Plan no activado');
      }
    } catch (err) {
      console.error('Error updating plan:', err);
      toast.error('Ocurrió un error al actualizar el plan');
    }
  };

  const handleSelectWedding = (weddingId: number, mode: 'invitation' | 'admin', eventType?: string, adminTab?: 'guests' | 'settings') => {
    setIsViewingDemo(false);
    setInitialAdminTab(mode === 'admin' ? adminTab || 'settings' : 'settings');
    setCurrentWeddingId(weddingId);
    const resolvedCat = resolveEventType(eventType);
    setEventCategory(resolvedCat as EventCategory);
    try { localStorage.setItem('atelier_event_category', resolvedCat); } catch (e) { }

    setCurrentView(mode === 'admin' ? 'admin' : 'invitation');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.origin);
      url.pathname = '/';
      url.searchParams.set('w', String(weddingId));
      if (mode === 'admin') {
        url.searchParams.set('mode', 'admin');
      }
      url.searchParams.set('event', resolvedCat);
      window.history.pushState({}, '', url.toString());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateSettings = (updated: Partial<WeddingSettings>) => {
    if (settings) {
      setSettings({ ...settings, ...updated });
    }
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // 1. CEO MASTER DASHBOARD VIEW
  if (currentView === 'ceo') {
    const ceoProfile: UserProfile = currentUser || {
      uid: 'ceo-daviex-master',
      email: 'daviex14@gmail.com',
      name: 'Daviex (CEO)',
      role: 'ceo',
      plan: 'ceo_unlimited',
    };

    return (
      <>
        <React.Suspense fallback={<PageModuleFallback message="Cargando el centro de control..." />}>
          <CeoMasterDashboard
            currentUser={ceoProfile}
            onSelectWedding={handleSelectWedding}
            onBackToUserDashboard={() => {
              setCurrentView('dashboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onLogout={handleLogout}
          />
        </React.Suspense>
        <ToastContainer />
      </>
    );
  }

  // 2. MAIN PORTAL LANDING VIEW (Multi-Event Hub)
  if (currentView === 'portal') {
    return (
      <>
        <React.Suspense fallback={<PageModuleFallback message="Cargando el portal..." />}>
          <MainPortalLanding
            currentUser={currentUser}
            onSelectEventType={(typeId) => {
              if (typeId === 'xv') {
                switchEventCategory('xv');
                setCurrentView('landing');
              } else if (typeId === 'bodas') {
                switchEventCategory('bodas');
                setCurrentView('landing');
              } else if (typeId === 'birthday' || typeId === 'cumpleanos') {
                switchEventCategory('birthday');
                setCurrentView('landing');
              } else {
                toast.info(`La sección de ${typeId} se lanzará próximamente. ¡Mantente atento!`, 'Próximo lanzamiento');
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAuth={(mode) => openAuth(mode)}
            onOpenDashboard={() => {
              if (currentUser?.role === 'ceo' || currentUser?.email === 'daviex14@gmail.com') {
                setCurrentView('ceo');
              } else {
                setCurrentView('dashboard');
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </React.Suspense>
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={closeAuth}
          initialMode={authModalMode}
          selectedPlan={authSelectedPlan}
          onAuthSuccess={handleAuthSuccess}
        />
        <ToastContainer />
      </>
    );
  }

  // 3. LANDING PAGE VIEW (Bodas vs XV Años)
  if (currentView === 'landing') {
    return (
      <>
        <React.Suspense fallback={<PageModuleFallback message="Cargando diseños..." />}>
          {eventCategory === 'xv' ? (
            <XvLandingPage
              user={currentUser}
              isLoggedIn={!!currentUser}
              userEmail={currentUser?.email}
              onBackToPortal={() => {
                setCurrentView('portal');
                if (typeof window !== 'undefined') {
                  window.history.pushState(null, '', '/');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAuth={(mode, plan) => openAuth(mode, plan)}
              onOpenDashboard={() => {
                if (currentUser?.role === 'ceo' || currentUser?.email === 'daviex14@gmail.com') {
                  setCurrentView('ceo');
                } else {
                  setCurrentView('dashboard');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onGoToDashboard={() => {
                if (currentUser?.role === 'ceo' || currentUser?.email === 'daviex14@gmail.com') {
                  setCurrentView('ceo');
                } else {
                  setCurrentView('dashboard');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreDemo={(style) => {
                setCurrentWeddingId(DEMO_XV_ID);
                setIsViewingDemo(true);
                setSettings((prev) => ({ ...(prev?.eventType === 'xv' ? prev : DEFAULT_XV_SETTINGS), cardStyle: style || prev?.cardStyle || 'romantic-floral' }));
                setShowAdminDashboard(false);
                setCurrentView('invitation');
                if (typeof window !== 'undefined' && window.location.pathname !== '/demo') {
                  window.history.pushState({ mode: 'demo' }, '', '/demo?event=xv');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onViewDemo={(style) => {
                setCurrentWeddingId(DEMO_XV_ID);
                setIsViewingDemo(true);
                setSettings((prev) => ({ ...(prev?.eventType === 'xv' ? prev : DEFAULT_XV_SETTINGS), cardStyle: style || prev?.cardStyle || 'romantic-floral' }));
                setShowAdminDashboard(false);
                setCurrentView('invitation');
                if (typeof window !== 'undefined' && window.location.pathname !== '/demo') {
                  window.history.pushState({ mode: 'demo' }, '', '/demo?event=xv');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : eventCategory === 'birthday' ? (
            <BirthdayLandingPage
              settings={settings?.eventType === 'birthday' ? settings : DEFAULT_BIRTHDAY_SETTINGS}
              user={currentUser}
              isLoggedIn={!!currentUser}
              userEmail={currentUser?.email}
              onBackToPortal={() => {
                setCurrentView('portal');
                if (typeof window !== 'undefined') {
                  window.history.pushState(null, '', '/');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAuth={(mode, plan) => openAuth(mode, plan)}
              onOpenDashboard={() => {
                if (currentUser?.role === 'ceo' || currentUser?.email === 'daviex14@gmail.com') {
                  setCurrentView('ceo');
                } else {
                  setCurrentView('dashboard');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onGoToDashboard={() => {
                if (currentUser?.role === 'ceo' || currentUser?.email === 'daviex14@gmail.com') {
                  setCurrentView('ceo');
                } else {
                  setCurrentView('dashboard');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreDemo={(style) => {
                setCurrentWeddingId(DEMO_BIRTHDAY_ID);
                setIsViewingDemo(true);
                setSettings((prev) => ({ ...(prev?.eventType === 'birthday' ? prev : DEFAULT_BIRTHDAY_SETTINGS), cardStyle: style || prev?.cardStyle || 'champagne-glam' }));
                setShowAdminDashboard(false);
                setCurrentView('invitation');
                if (typeof window !== 'undefined' && window.location.pathname !== '/demo') {
                  window.history.pushState({ mode: 'demo' }, '', '/demo?event=birthday');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onViewDemo={(style) => {
                setCurrentWeddingId(DEMO_BIRTHDAY_ID);
                setIsViewingDemo(true);
                setSettings((prev) => ({ ...(prev?.eventType === 'birthday' ? prev : DEFAULT_BIRTHDAY_SETTINGS), cardStyle: style || prev?.cardStyle || 'champagne-glam' }));
                setShowAdminDashboard(false);
                setCurrentView('invitation');
                if (typeof window !== 'undefined' && window.location.pathname !== '/demo') {
                  window.history.pushState({ mode: 'demo' }, '', '/demo?event=birthday');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : (
            <LandingPage
              user={currentUser}
              isLoggedIn={!!currentUser}
              userEmail={currentUser?.email}
              onBackToPortal={() => {
                setCurrentView('portal');
                if (typeof window !== 'undefined') {
                  window.history.pushState(null, '', '/');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAuth={(mode, plan) => openAuth(mode, plan)}
              onOpenDashboard={() => {
                if (currentUser?.role === 'ceo' || currentUser?.email === 'daviex14@gmail.com') {
                  setCurrentView('ceo');
                } else {
                  setCurrentView('dashboard');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onGoToDashboard={() => {
                if (currentUser?.role === 'ceo' || currentUser?.email === 'daviex14@gmail.com') {
                  setCurrentView('ceo');
                } else {
                  setCurrentView('dashboard');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreDemo={(style) => {
                setCurrentWeddingId(DEMO_WEDDING_ID);
                setIsViewingDemo(true);
                if (style && settings) {
                  setSettings({ ...settings, cardStyle: style });
                }
                setShowAdminDashboard(false);
                setCurrentView('invitation');
                if (typeof window !== 'undefined') {
                  window.history.pushState({ mode: 'demo' }, '', '/demo?event=bodas');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onViewDemo={(style) => {
                setCurrentWeddingId(DEMO_WEDDING_ID);
                setIsViewingDemo(true);
                if (style && settings) {
                  setSettings({ ...settings, cardStyle: style });
                }
                setShowAdminDashboard(false);
                setCurrentView('invitation');
                if (typeof window !== 'undefined') {
                  window.history.pushState({ mode: 'demo' }, '', '/demo?event=bodas');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </React.Suspense>

        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={closeAuth}
          initialMode={authModalMode}
          selectedPlan={authSelectedPlan}
          onAuthSuccess={handleAuthSuccess}
        />
        <ToastContainer />
      </>
    );
  }

  // 3. USER DASHBOARD VIEW (CENTRAL MULTI-EVENT & PROJECTS HUB)
  if (currentView === 'dashboard') {
    const activeUser: UserProfile = currentUser || {
      uid: 'demo_user_123',
      email: 'organizador@atelier.com',
      name: 'David & Organizadores (Demo)',
      role: 'wedding_planner',
      plan: 'planner_starter',
    };

    return (
      <>
        <React.Suspense fallback={<PageModuleFallback message="Cargando tus eventos..." />}>
          <UserDashboard
            user={activeUser}
            onSelectWedding={handleSelectWedding}
            onLogout={handleLogout}
            onBackToLanding={() => {
              setCurrentView('portal');
              if (typeof window !== 'undefined') {
                window.history.pushState(null, '', '/');
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onUpdatePlan={handleUpdatePlan}
            onOpenCeoDashboard={() => setCurrentView('ceo')}
          />
        </React.Suspense>
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={closeAuth}
          initialMode={currentUser ? 'register' : 'login'}
          onAuthSuccess={handleAuthSuccess}
        />
        <ToastContainer />
      </>
    );
  }

  if (lockedEventMessage) {
    return (
      <div className="min-h-screen bg-[#FDFCF0] px-5 py-12 flex items-center justify-center">
        <section className="w-full max-w-xl rounded-3xl border border-[#E5E2D0] bg-white p-8 text-center shadow-xl sm:p-12">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-800"><Crown className="h-7 w-7" /></div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-800">Acceso al evento pausado</p>
          <h1 className="mt-2 font-serif text-2xl font-bold text-stone-900 sm:text-3xl">Mejora tu suscripción para recuperar tu evento</h1>
          <p className="mt-3 text-sm leading-6 text-stone-600">{lockedEventMessage}</p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <button type="button" onClick={openSubscriptionUpgrade} className="rounded-xl bg-[#5A5A40] px-6 py-3 text-sm font-bold text-white hover:bg-[#484833]">Mejorar suscripción</button>
            <button type="button" onClick={() => { setCurrentView(currentUser ? 'dashboard' : 'portal'); setLockedEventMessage(''); }} className="rounded-xl border border-[#E5E2D0] bg-white px-6 py-3 text-sm font-semibold text-stone-700 hover:bg-[#FAF9F0]">Volver a mis eventos</button>
          </div>
        </section>
        {!currentUser && <AuthModal isOpen={isAuthModalOpen} onClose={closeAuth} initialMode="login" onAuthSuccess={handleAuthSuccess} />}
        <ToastContainer />
      </div>
    );
  }

  // 3. ADMIN / ATELIER FULL-PAGE VIEW
  if (currentView === 'admin') {
    const isXvAdmin = settingsEventCategory === 'xv';
    const isBirthdayAdmin = settingsEventCategory === 'birthday';

    if (settings?.planAccess?.readOnly) {
      return (
        <div className="min-h-screen bg-[#FDFCF0] px-5 py-12 flex items-center justify-center">
          <section className="w-full max-w-xl rounded-3xl border border-[#E5E2D0] bg-white p-8 text-center shadow-xl sm:p-12">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FAF9F0] text-[#5A5A40]"><Eye className="h-7 w-7" /></div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#5A5A40]">Modo de visualización</p>
            <h1 className="mt-2 font-serif text-2xl font-bold text-stone-900 sm:text-3xl">La edición terminó el día del evento</h1>
            <p className="mt-3 text-sm leading-6 text-stone-600">Tu plan conserva la invitación para que puedas verla, pero ya no permite modificarla. Puedes volver a abrir la invitación o regresar a tus eventos.</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <button type="button" onClick={() => { setCurrentView('invitation'); window.history.replaceState({}, '', `/?w=${settings.id}&event=${settings.eventType || 'bodas'}`); }} className="rounded-xl bg-[#5A5A40] px-6 py-3 text-sm font-bold text-white hover:bg-[#484833]">Ver invitación</button>
              <button type="button" onClick={() => setCurrentView('dashboard')} className="rounded-xl border border-[#E5E2D0] bg-white px-6 py-3 text-sm font-semibold text-stone-700 hover:bg-[#FAF9F0]">Volver a mis eventos</button>
            </div>
          </section>
        </div>
      );
    }

    if (loadingWedding || !settings) {
      return (
        <div className="min-h-screen bg-[#FDFCF0] flex flex-col items-center justify-center text-[#3D3D3D]">
          <motion.div
            animate={{ scale: [1, 1.12, 1] }}
            transition={{ repeat: Infinity, duration: 1.6 }}
            className="w-16 h-16 rounded-full aspect-square shrink-0 circle-badge bg-[#FAF9F0] border border-[#E5E2D0] flex items-center justify-center text-[#5A5A40] mb-4 shadow-sm"
          >
            {isXvAdmin ? (
              <Crown className="w-8 h-8 text-pink-500" />
            ) : isBirthdayAdmin ? (
              <Cake className="w-8 h-8 text-amber-500" />
            ) : (
              <Heart className="w-8 h-8 fill-current text-[#7D8C7A]" />
            )}
          </motion.div>
          <p className="font-serif italic text-xl tracking-wider text-[#5A5A40]">
            {isXvAdmin ? 'Cargando Atelier XV Años...' : isBirthdayAdmin ? 'Cargando Atelier Cumpleaños...' : 'Cargando Atelier & Gestión...'}
          </p>
          <p className="text-[10px] uppercase tracking-widest text-[#7D8C7A] mt-1 font-bold">
            {isXvAdmin ? 'Atelier Quince Años Digital' : isBirthdayAdmin ? 'Atelier Cumpleaños Digital' : 'Atelier Nupcial Digital'}
          </p>
        </div>
      );
    }

    return (
      <>
        <React.Suspense fallback={<PageModuleFallback message={isXvAdmin ? 'Cargando Atelier XV Años...' : isBirthdayAdmin ? 'Cargando Atelier Cumpleaños...' : 'Cargando Atelier & Gestión...'} />}>
          {isXvAdmin ? (
            <XvAdminDashboard
              settings={settings}
              initialTab={initialAdminTab}
              onUpdateSettings={handleUpdateSettings}
              onBackToDashboard={() => {
                setCurrentView('dashboard');
                if (typeof window !== 'undefined') {
                  window.history.pushState({}, '', '/?mode=dashboard');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBackToInvitation={() => {
                setCurrentView('invitation');
                setShowAdminDashboard(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              currentUser={currentUser}
            />
          ) : isBirthdayAdmin ? (
            <BirthdayAdminDashboard
              settings={settings}
              initialTab={initialAdminTab}
              onUpdateSettings={handleUpdateSettings}
              onBackToDashboard={() => {
                setCurrentView('dashboard');
                if (typeof window !== 'undefined') {
                  window.history.pushState({}, '', '/?mode=dashboard');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBackToInvitation={() => {
                setCurrentView('invitation');
                setShowAdminDashboard(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              currentUser={currentUser}
            />
          ) : (
            <AdminDashboard
              settings={settings}
              initialTab={initialAdminTab}
              onUpdateSettings={handleUpdateSettings}
              onBackToDashboard={() => {
                setCurrentView('dashboard');
                if (typeof window !== 'undefined') {
                  window.history.pushState({}, '', '/?mode=dashboard');
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBackToInvitation={() => {
                setCurrentView('invitation');
                setShowAdminDashboard(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              currentUser={currentUser}
            />
          )}
        </React.Suspense>
        <ToastContainer />
      </>
    );
  }

  // Loading state for wedding invitation view
  if (loadingWedding || !settings || !previewSettingsReady || (currentView === 'invitation' && readyHeroResourceKey !== heroResourceKey)) {
    return (
      <>
        {currentView === 'invitation' && settingsEventCategory === 'xv' ? (
          <XvAudioPlayer
            settings={settings}
            audioUrl={settings.audioUrl}
            songTitle={settings.audioTitle}
            artistName={settings.coupleNames}
            eventTitle="Música de XV Años"
            allowAutoplay={false}
            isReadyToPlay={false}
            showControls={false}
            preloadAudio
          />
        ) : currentView === 'invitation' && settingsEventCategory === 'birthday' ? (
          <BirthdayAudioPlayer
            settings={settings}
            audioUrl={settings.audioUrl}
            songTitle={settings.audioTitle}
            artistName={settings.coupleNames}
            eventTitle="Música de Cumpleaños"
            allowAutoplay={false}
            isReadyToPlay={false}
            showControls={false}
            preloadAudio
          />
        ) : currentView === 'invitation' ? (
          <AudioPlayer
            settings={settings}
            audioUrl={settings.audioUrl}
            songTitle={settings.audioTitle}
            artistName={settings.coupleNames}
            eventTitle="Música de Boda"
            eventCategory={settingsEventCategory}
            allowAutoplay={false}
            isReadyToPlay={false}
            showControls={false}
            preloadAudio
          />
        ) : null}

        <div className="min-h-screen bg-[#FDFCF0] flex flex-col items-center justify-center text-[#3D3D3D]">
          <motion.div
            animate={{ scale: [1, 1.12, 1] }}
            transition={{ repeat: Infinity, duration: 1.6 }}
            className="w-16 h-16 rounded-full aspect-square shrink-0 circle-badge bg-[#FAF9F0] border border-[#E5E2D0] flex items-center justify-center text-[#5A5A40] mb-4 shadow-sm"
          >
            {settingsEventCategory === 'xv' ? (
              <Sparkles className="w-8 h-8 text-pink-500" />
            ) : settingsEventCategory === 'birthday' ? (
              <Cake className="w-8 h-8 text-amber-500" />
            ) : (
              <Heart className="w-8 h-8 fill-current text-[#7D8C7A]" />
            )}
          </motion.div>
          <p className="font-serif italic text-xl tracking-wider text-[#5A5A40]">
            Preparando tu invitación...
          </p>
          <p className="text-[10px] uppercase tracking-widest text-[#7D8C7A] mt-1 font-bold">
            {settingsEventCategory === 'xv' ? 'Atelier XV Años Digital' : settingsEventCategory === 'birthday' ? 'Atelier Cumpleaños Digital' : 'Atelier Nupcial Digital'}
          </p>
        </div>
      </>
    );
  }

  if (currentView === 'invitation' && settings && settings.showInvitationLetter !== false && !hasOpenedInvitation) {
    if (settings.entranceType === 'door') {
      return (
        <InvitationDoors
          key={`${currentWeddingId}-${settings.id}-doors`}
          settings={settings}
          guest={activeGuest}
          eventType={settingsEventCategory}
          onOpen={() => {
            setHasOpenedInvitation(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
        />
      );
    }
    return (
      <InvitationLetter
        key={`${currentWeddingId}-${settings.id}-letter`}
        settings={settings}
        guest={activeGuest}
        eventType={settingsEventCategory}
        onOpen={() => {
          setHasOpenedInvitation(true);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
      />
    );
  }

  const activeTheme = resolveInvitationTheme(
    settings,
    settingsEventCategory === 'xv' ? XV_CARD_THEMES : settingsEventCategory === 'birthday' ? BIRTHDAY_CARD_THEMES : CARD_THEMES,
    (settingsEventCategory === 'xv' ? 'romantic-floral' : 'classic-gold') as CardStyleId,
  );
  const globalNumberFontFamily = resolveNumberFontFamily(
    settings.typographyNumberFont,
    settings,
    getThemeFontFamily(activeTheme.fontDisplay, 'Georgia, serif'),
  );
  const invitationFontStyle = {
    '--invitation-font-body': getThemeFontFamily(activeTheme.fontBody, 'Georgia, serif'),
    '--invitation-font-display': getThemeFontFamily(activeTheme.fontDisplay, 'Georgia, serif'),
    '--invitation-font-numbers': globalNumberFontFamily,
    '--invitation-primary-color': activeTheme.primaryColorHex,
    '--invitation-accent-color': activeTheme.accentColorHex,
    '--invitation-secondary-bg': activeTheme.secondaryBgHex,
    '--ornament-accent': activeTheme.accentColorHex,
    '--invitation-type-title': `${Math.min(140, Math.max(80, settings.typographyTitleScale ?? 100)) / 100}`,
    '--invitation-type-heading': `${Math.min(140, Math.max(80, settings.typographyHeadingScale ?? 100)) / 100}`,
    '--invitation-type-body': `${Math.min(140, Math.max(80, settings.typographyBodyScale ?? 100)) / 100}`,
    '--invitation-type-subtitle': `${Math.min(140, Math.max(80, settings.typographySubtitleScale ?? 100)) / 100}`,
    '--invitation-type-detail': `${Math.min(140, Math.max(80, settings.typographyDetailScale ?? 100)) / 100}`,
    '--invitation-type-badge': `${Math.min(200, Math.max(80, settings.typographyBadgeScale ?? 100)) / 100}`,
    '--invitation-type-button': `${Math.min(200, Math.max(80, settings.typographyButtonScale ?? 100)) / 100}`,
    '--invitation-type-toggle': `${Math.min(200, Math.max(80, settings.typographyToggleScale ?? 100)) / 100}`,
    '--hero-type-names': `${Math.min(200, Math.max(50, settings.typographyHeroNamesScale ?? 100)) / 100}`,
    '--hero-type-heading': `${Math.min(200, Math.max(50, settings.typographyHeroHeadingScale ?? 100)) / 100}`,
    '--hero-type-invitation': `${Math.min(200, Math.max(50, settings.typographyHeroInvitationScale ?? 100)) / 100}`,
    '--hero-type-date': `${Math.min(200, Math.max(50, settings.typographyHeroDateScale ?? 100)) / 100}`,
    '--hero-type-quote': `${Math.min(200, Math.max(50, settings.typographyHeroQuoteScale ?? 100)) / 100}`,
    '--hero-type-badge': `${Math.min(200, Math.max(50, settings.typographyHeroBadgeScale ?? 100)) / 100}`,
    '--hero-type-location': `${Math.min(200, Math.max(50, settings.typographyHeroLocationScale ?? 100)) / 100}`,
    '--invitation-map-mobile-width': `${Math.min(100, Math.max(50, settings.mapMobileWidth ?? 100))}%`,
    '--invitation-map-mobile-height': `${Math.min(600, Math.max(140, settings.mapMobileHeight ?? 240))}px`,
    '--invitation-map-desktop-width': `${Math.min(100, Math.max(50, settings.mapDesktopWidth ?? 100))}%`,
    '--invitation-map-desktop-height': `${Math.min(700, Math.max(180, settings.mapDesktopHeight ?? 320))}px`,
  } as React.CSSProperties;

  const isPreviewEmbed = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'preview_embed';
  const isDemoMode = (isViewingDemo || (!currentUser && currentWeddingId === DEMO_WEDDING_ID && !getPathSlug())) && !isPreviewEmbed;
  const openInlineRsvp = () => document.getElementById('rsvp')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const toggleInlineRsvp = () => setIsInlineRsvpOpen((isOpen) => !isOpen);
  const handleRsvpSuccess = (updated: Guest) => {
    setActiveGuest(updated);
    if (settings.id && updated) {
      try {
        localStorage.setItem(`rsvp_guest_${settings.id}`, JSON.stringify(updated));
      } catch (error) {
        console.warn('Could not save guest to localStorage:', error);
      }
    }
  };

  const gallerySection: React.ReactNode = settings.showPhotoGallery !== false ? (
    settingsEventCategory === 'xv' ? (
      <XvPhotoGallery
        key="gallery"
        weddingId={settings.id}
        guestName={activeGuest?.fullName}
        guestCode={activeGuest?.accessCode}
        cardStyle={settings.cardStyle}
        isAdmin={!isDemoMode && Boolean(currentUser)}
        settings={settings}
      />
    ) : settingsEventCategory === 'birthday' ? (
      <BirthdayPhotoGallery
        key="gallery"
        weddingId={settings.id}
        guestName={activeGuest?.fullName}
        guestCode={activeGuest?.accessCode}
        cardStyle={settings.cardStyle}
        isAdmin={!isDemoMode && Boolean(currentUser)}
        settings={settings}
      />
    ) : (
      <PhotoGallery
        key="gallery"
        weddingId={settings.id}
        guestName={activeGuest?.fullName}
        guestCode={activeGuest?.accessCode}
        cardStyle={settings.cardStyle}
        isAdmin={!isDemoMode && Boolean(currentUser)}
        settings={settings}
      />
    )
  ) : null;
  const galleryInEventDetails = settings.galleryPlacement === 'event-details' && settings.showPhotoGallery !== false;
  const inlineRsvp = isInlineRsvpOpen && settings.showRsvpSection !== false
    ? settingsEventCategory === 'xv'
      ? <XvRsvpSection key="rsvp-inline" initialGuest={activeGuest} settings={settings} onRsvpSuccess={handleRsvpSuccess} inline />
      : settingsEventCategory === 'birthday'
        ? <BirthdayRsvpSection key="rsvp-inline" initialGuest={activeGuest} settings={settings} onRsvpSuccess={handleRsvpSuccess} inline />
        : <RsvpSection key="rsvp-inline" initialGuest={activeGuest} settings={settings} onRsvpSuccess={handleRsvpSuccess} inline />
    : null;

  const landingSections: Record<LandingSectionId, React.ReactNode> = {
    invitation: (
      <section id="seccion-invitacion" key="invitation" className={`relative ${isStandaloneHero ? 'h-full max-h-[100svh] overflow-hidden' : ''}`} style={{ backgroundColor: activeTheme.bgHex }}>
        {settingsEventCategory === 'xv' ? (
          <XvEnvelopeCard settings={settings} guest={activeGuest} onOpenRsvp={openInlineRsvp} onToggleInlineRsvp={toggleInlineRsvp} isInlineRsvpOpen={isInlineRsvpOpen} inlineRsvp={inlineRsvp} inlineGallery={galleryInEventDetails ? gallerySection : undefined} />
        ) : settingsEventCategory === 'birthday' ? (
          <BirthdayEnvelopeCard settings={settings} guest={activeGuest} onOpenRsvp={openInlineRsvp} onToggleInlineRsvp={toggleInlineRsvp} isInlineRsvpOpen={isInlineRsvpOpen} inlineRsvp={inlineRsvp} inlineGallery={galleryInEventDetails ? gallerySection : undefined} />
        ) : (
          <EnvelopeCard settings={settings} guest={activeGuest} onOpenRsvp={openInlineRsvp} onToggleInlineRsvp={toggleInlineRsvp} isInlineRsvpOpen={isInlineRsvpOpen} inlineRsvp={inlineRsvp} inlineGallery={galleryInEventDetails ? gallerySection : undefined} />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[60] h-px sm:hidden"
          style={{ backgroundColor: activeTheme.bgHex }}
        />
      </section>
    ),
    gallery: galleryInEventDetails ? null : gallerySection,
    video: settings.showVideoMemories === true ? (
      settingsEventCategory === 'xv' ? (
        <XvVideoSection key="video" weddingId={settings.id} isAdmin={!isDemoMode && Boolean(currentUser)} cardStyle={settings.cardStyle} dividerStyle={settings.dividerStyle} settings={settings} onChange={handleUpdateSettings} />
      ) : settingsEventCategory === 'birthday' ? (
        <BirthdayVideoSection key="video" weddingId={settings.id} isAdmin={!isDemoMode && Boolean(currentUser)} cardStyle={settings.cardStyle} dividerStyle={settings.dividerStyle} settings={settings} onChange={handleUpdateSettings} />
      ) : (
        <VideoSection key="video" weddingId={settings.id} isAdmin={!isDemoMode && Boolean(currentUser)} cardStyle={settings.cardStyle} dividerStyle={settings.dividerStyle} settings={settings} onChange={handleUpdateSettings} />
      )
    ) : null,
    hotels: <HotelsSection key="hotels" settings={settings} eventType={settingsEventCategory} />,
    rsvp: settings.showRsvpSection !== false ? (
      settingsEventCategory === 'xv' ? (
        <XvRsvpSection key="rsvp" initialGuest={activeGuest} settings={settings} onRsvpSuccess={handleRsvpSuccess} />
      ) : settingsEventCategory === 'birthday' ? (
        <BirthdayRsvpSection key="rsvp" initialGuest={activeGuest} settings={settings} onRsvpSuccess={handleRsvpSuccess} />
      ) : (
        <RsvpSection key="rsvp" initialGuest={activeGuest} settings={settings} onRsvpSuccess={handleRsvpSuccess} />
      )
    ) : null,
    guestbook: settings.showGuestbook === true ? (
      settingsEventCategory === 'xv' ? (
        <XvGuestbookSection key="guestbook" weddingId={settings.id} defaultAuthor={activeGuest?.fullName} cardStyle={settings.cardStyle} dividerStyle={settings.dividerStyle} settings={settings} />
      ) : settingsEventCategory === 'birthday' ? (
        <BirthdayGuestbookSection key="guestbook" weddingId={settings.id} defaultAuthor={activeGuest?.fullName} cardStyle={settings.cardStyle} dividerStyle={settings.dividerStyle} settings={settings} />
      ) : (
        <GuestbookSection key="guestbook" weddingId={settings.id} defaultAuthor={activeGuest?.fullName} cardStyle={settings.cardStyle} dividerStyle={settings.dividerStyle} settings={settings} />
      )
    ) : null,
  };

  return (
    <React.Suspense fallback={<PageModuleFallback message="Preparando tu invitación..." />}>
      <NumberFontContext.Provider value={globalNumberFontFamily}>
        <div
          className={`public-invitation ${isStandaloneHero ? 'h-[100svh] max-h-[100svh] overflow-hidden' : 'min-h-screen overflow-x-clip'} w-full max-w-full ${activeTheme.bgClass} text-[#3D3D3D] selection:bg-[#7D8C7A]/20 selection:text-[#5A5A40] relative font-sans`}
          style={{ backgroundColor: activeTheme.bgHex, color: activeTheme.primaryColorHex, ...invitationFontStyle }}
        >
          {settings.planAccess?.confirmationLimitReached && (
            <div role="alert" className="relative z-[100] flex flex-col items-center justify-center gap-2 bg-amber-50 px-4 py-3 text-center text-amber-950 sm:flex-row sm:gap-4">
              <p className="text-xs font-medium">Se alcanzó el límite de {settings.planAccess.maxConfirmations} confirmaciones de este plan. Los anfitriones pueden mejorar la suscripción para recibir más.</p>
              <button type="button" onClick={openSubscriptionUpgrade} className="shrink-0 rounded-full bg-[#5A5A40] px-4 py-2 text-[11px] font-bold text-white hover:bg-[#484833]">Mejorar suscripción</button>
            </div>
          )}
          {/* Interactive Demo Style Selector Bar in Demo Mode */}
          {isDemoMode && (
            settingsEventCategory === 'xv' ? (
              <XvDemoStyleBar
                currentStyle={settings.cardStyle}
                coupleNames={settings.coupleNames}
                onSelectStyle={(newStyle) => {
                  setSettings((prev) => ({ ...prev, cardStyle: newStyle }));
                  toast.info(`Diseño cambiado a ${XV_CARD_THEMES[newStyle]?.name || newStyle}`, 'Estilo XV Actualizado');
                }}
                onChooseDesign={(chosenStyle) => {
                  setSettings((prev) => ({ ...prev, cardStyle: chosenStyle }));
                  openAuth('register', 'atelier');
                }}
                onOpenLogin={() => openAuth('login')}
                onBackToLanding={() => {
                  setIsViewingDemo(false);
                  setCurrentView('landing');
                  if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', '/xv');
                  }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            ) : settingsEventCategory === 'birthday' ? (
              <BirthdayDemoStyleBar
                currentStyle={settings.cardStyle}
                coupleNames={settings.coupleNames}
                onSelectStyle={(newStyle) => {
                  setSettings((prev) => ({ ...prev, cardStyle: newStyle }));
                  toast.info(`Diseño cambiado a ${BIRTHDAY_CARD_THEMES[newStyle]?.name || newStyle}`, 'Estilo Cumpleaños');
                }}
                onChooseDesign={(chosenStyle) => {
                  setSettings((prev) => ({ ...prev, cardStyle: chosenStyle }));
                  openAuth('register', 'atelier');
                }}
                onOpenLogin={() => openAuth('login')}
                onBackToLanding={() => {
                  setIsViewingDemo(false);
                  setCurrentView('landing');
                  if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', '/birthday');
                  }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            ) : (
              <DemoStyleBar
                currentStyle={settings.cardStyle}
                coupleNames={settings.coupleNames}
                onSelectStyle={(newStyle) => {
                  setSettings((prev) => ({ ...prev, cardStyle: newStyle }));
                  toast.info(`Diseño cambiado a ${CARD_THEMES[newStyle]?.name || newStyle}`, 'Estilo Actualizado');
                }}
                onChooseDesign={(chosenStyle) => {
                  setSettings((prev) => ({ ...prev, cardStyle: chosenStyle }));
                  openAuth('register', 'atelier');
                }}
                onOpenLogin={() => openAuth('login')}
                onBackToLanding={() => {
                  setIsViewingDemo(false);
                  setCurrentView('landing');
                  if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', '/boda');
                  }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )
          )}

          {/* Floating Single Clean Fullscreen Control (Top Right, away from audio player) */}
          {!isPreviewEmbed && !isDemoMode && (
            <div className="fixed top-4 right-4 z-40 flex items-center gap-2">
              {currentUser && (
                <button
                  onClick={() => {
                    setCurrentView('admin');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#FAF9F0]/90 hover:bg-white text-[#5A5A40] border border-[#E5E2D0] shadow-md backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer hover:scale-105"
                  title="Panel de Atelier & Gestión"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#7D8C7A] shrink-0" />
                  <span className="hidden sm:inline">Atelier</span>
                </button>
              )}

              <button
                onClick={toggleFullscreen}
                className="p-2.5 sm:px-3.5 sm:py-2 rounded-full bg-[#FAF9F0]/90 hover:bg-white text-[#5A5A40] border border-[#E5E2D0] shadow-md backdrop-blur-md text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer hover:scale-105"
                title={isFullscreen ? 'Salir de pantalla completa' : 'Ver en pantalla completa'}
                id="btn-single-fullscreen"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-4 h-4 text-[#5A5A40] shrink-0" />
                    <span className="hidden sm:inline font-serif text-[11px]">Salir Pantalla Completa</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-4 h-4 text-[#5A5A40] shrink-0" />
                    <span className="hidden sm:inline font-serif text-[11px]">Pantalla Completa</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Floating Audio Player Widget (Bottom Left) */}
          {settingsEventCategory === 'xv' ? (
            <XvAudioPlayer
              settings={settings}
              audioUrl={settings?.audioUrl}
              songTitle={settings?.audioTitle}
              artistName={settings?.coupleNames || 'Vals de Mis XV'}
              eventTitle="Música de XV Años"
              allowAutoplay={currentView === 'invitation'}
              isAdmin={!isDemoMode && Boolean(currentUser)}
              onUpdateSettings={handleUpdateSettings}
              onAudioUpdated={(newUrl, newTitle) => {
                handleUpdateSettings({
                  audioUrl: newUrl,
                  audioTitle: newTitle || settings?.audioTitle,
                });
              }}
            />
          ) : settingsEventCategory === 'birthday' ? (
            <BirthdayAudioPlayer
              settings={settings}
              audioUrl={settings?.audioUrl}
              songTitle={settings?.audioTitle}
              artistName={settings?.coupleNames || 'Música de Cumpleaños'}
              eventTitle="Música de Cumpleaños"
              allowAutoplay={currentView === 'invitation'}
              isAdmin={!isDemoMode && Boolean(currentUser)}
              onUpdateSettings={handleUpdateSettings}
              onAudioUpdated={(newUrl, newTitle) => {
                handleUpdateSettings({
                  audioUrl: newUrl,
                  audioTitle: newTitle || settings?.audioTitle,
                });
              }}
            />
          ) : (
            <AudioPlayer
              settings={settings}
              audioUrl={settings?.audioUrl}
              songTitle={settings?.audioTitle}
              artistName={settings?.coupleNames || 'Música de Boda'}
              eventTitle="Música de Boda"
              eventCategory={settingsEventCategory}
              allowAutoplay={currentView === 'invitation'}
              isAdmin={!isDemoMode && Boolean(currentUser)}
              onUpdateSettings={handleUpdateSettings}
              onAudioUpdated={(newUrl, newTitle) => {
                handleUpdateSettings({
                  audioUrl: newUrl,
                  audioTitle: newTitle || settings?.audioTitle,
                });
              }}
            />
          )}

          <main id="inicio" className={`w-full relative z-10 ${isStandaloneHero ? 'h-full max-h-[100svh] overflow-hidden' : ''}`} style={{ backgroundColor: activeTheme.bgHex }}>
            {getLandingSectionOrder(settings.landingSectionOrder).map((sectionId) => (
              <React.Fragment key={sectionId}>{landingSections[sectionId]}</React.Fragment>
            ))}
          </main>

          {/* Scroll to top button */}
          <AnimatePresence>
            {showScrollTop && (
              <motion.button
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="fixed bottom-6 right-6 z-30 w-12 h-12 rounded-full aspect-square shrink-0 circle-badge bg-[#5A5A40] text-[#FDFCF0] shadow-xl hover:bg-[#484833] transition-colors cursor-pointer border border-[#E5E2D0]/40 flex items-center justify-center"
                title="Volver arriba"
              >
                <ChevronUp className="w-5 h-5 shrink-0" />
              </motion.button>
            )}
          </AnimatePresence>

          {/* Auth Modal for Choosing Design or Logging in */}
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={closeAuth}
            initialMode={authModalMode}
            selectedPlan={authSelectedPlan}
            onAuthSuccess={handleAuthSuccess}
          />

          {/* Global Toast Notifications */}
          <ToastContainer />
        </div>
      </NumberFontContext.Provider>
    </React.Suspense>
  );
}
