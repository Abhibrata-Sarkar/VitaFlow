import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Building2,
  Calendar,
  ChevronDown,
  FileText,
  FolderOpen,
  History,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  Pill,
  Shield,
  ShoppingBag,
  Stethoscope,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { User } from '../types';
import { useNotifications } from '../context/NotificationContext';
import { Avatar, Button } from '../ui';
import { FADE_FAST, GENTLE_EASE, PILL_SPRING, TACTILE_SPRING } from '../motion/springs';
import styles from './Header.module.css';

interface HeaderProps {
  currentUser: User | null;
  onOpenAuth: () => void;
  onOpenRegister?: () => void;
  onLogout: () => void;
  onGetCare: () => void;
  onGoHome: () => void;
}

interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  isActive: boolean;
  onClick: (e: React.MouseEvent) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  onOpenAuth,
  onOpenRegister,
  onLogout,
  onGetCare,
  onGoHome,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { unreadCount, setDrawerOpen } = useNotifications();

  const isDoctor = currentUser?.role === 'DOCTOR';
  const isPatient = currentUser?.role === 'PATIENT';
  const isAdmin = currentUser?.role === 'ADMIN';
  const isPharmacist = currentUser?.role === 'PHARMACIST';

  const { scrollY, scrollYProgress } = useScroll();
  const smoothScaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 32,
    restDelta: 0.001,
  });

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'home' | 'how-it-works' | 'specialties' | 'reviews'>('home');
  const userDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsScrolled(window.scrollY > 48);
  }, [location.pathname]);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setIsScrolled((prev) => (!prev && latest > 56 ? true : prev && latest < 28 ? false : prev));
  });

  useEffect(() => {
    if (!userDropdownOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserDropdownOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [userDropdownOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
  }, [location.pathname, location.hash]);

  const path = location.pathname;
  const hash = location.hash;

  const isLandingRoute = (path === '/' || path === '') && (!currentUser || isPatient);
  const isOverlayHero = isLandingRoute && !isScrolled && !mobileMenuOpen;

  useEffect(() => {
    if (!isLandingRoute) return;
    const updateActive = () => {
      const y = window.scrollY;
      const offset = 180;
      const how = document.getElementById('how-it-works');
      const specialties = document.getElementById('specialties');
      const reviews = document.getElementById('patient-stories');

      if (reviews && y >= reviews.offsetTop - offset) setActiveSection('reviews');
      else if (specialties && y >= specialties.offsetTop - offset) setActiveSection('specialties');
      else if (how && y >= how.offsetTop - offset) setActiveSection('how-it-works');
      else setActiveSection('home');
    };
    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
    return () => window.removeEventListener('scroll', updateActive);
  }, [isLandingRoute]);

  const isDoctors = path.startsWith('/doctors');
  const isStore = path.startsWith('/store') || path === '/cart' || path.startsWith('/checkout');

  const scrollToOrGo = (id: string, fallbackRoute: string) => {
    if (path === '/') {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate(fallbackRoute);
  };

  const navItems: NavItem[] = !currentUser
    ? [
        {
          id: 'how-it-works',
          label: 'How it works',
          href: '#how-it-works',
          icon: <Activity size={18} aria-hidden="true" />,
          isActive: path === '/' && activeSection === 'how-it-works',
          onClick: (e) => {
            e.preventDefault();
            scrollToOrGo('how-it-works', '/');
            setActiveSection('how-it-works');
          },
        },
        {
          id: 'doctors',
          label: 'Doctors',
          href: '/doctors',
          icon: <Stethoscope size={18} aria-hidden="true" />,
          isActive: isDoctors,
          onClick: (e) => {
            e.preventDefault();
            navigate('/doctors');
          },
        },
        {
          id: 'specialties',
          label: 'Specialties',
          href: '#specialties',
          icon: <LayoutGrid size={18} aria-hidden="true" />,
          isActive: path === '/' && activeSection === 'specialties',
          onClick: (e) => {
            e.preventDefault();
            scrollToOrGo('specialties', '/doctors');
            setActiveSection('specialties');
          },
        },
        {
          id: 'pharmacy-store',
          label: 'Pharmacy',
          href: '/store',
          icon: <ShoppingBag size={18} aria-hidden="true" />,
          isActive: isStore,
          onClick: (e) => {
            e.preventDefault();
            navigate('/store');
          },
        },
        {
          id: 'reviews',
          label: 'Stories',
          href: '#patient-stories',
          icon: <Home size={18} aria-hidden="true" />,
          isActive: path === '/' && activeSection === 'reviews',
          onClick: (e) => {
            e.preventDefault();
            scrollToOrGo('patient-stories', '/');
            setActiveSection('reviews');
          },
        },
      ]
    : isPatient
    ? [
        {
          id: 'dashboard',
          label: 'Home',
          href: '/patient',
          icon: <Home size={18} aria-hidden="true" />,
          isActive: path === '/patient' || path === '/',
          onClick: (e) => {
            e.preventDefault();
            navigate('/patient');
          },
        },
        {
          id: 'book',
          label: 'AI Triage',
          href: '/book',
          icon: <Activity size={18} aria-hidden="true" />,
          isActive: path === '/book',
          onClick: (e) => {
            e.preventDefault();
            navigate('/book');
          },
        },
        {
          id: 'doctors',
          label: 'Find a Doctor',
          href: '/doctors',
          icon: <Stethoscope size={18} aria-hidden="true" />,
          isActive: isDoctors,
          onClick: (e) => {
            e.preventDefault();
            navigate('/doctors');
          },
        },
        {
          id: 'appointments',
          label: 'Visits & Billing',
          href: '/appointments',
          icon: <Calendar size={18} aria-hidden="true" />,
          isActive:
            path.startsWith('/appointments') ||
            path.startsWith('/history') ||
            path.startsWith('/prescriptions') ||
            path.startsWith('/patient/records'),
          onClick: (e) => {
            e.preventDefault();
            navigate('/appointments');
          },
        },
        {
          id: 'pharmacy',
          label: 'Pharmacy',
          href: '/store',
          icon: <ShoppingBag size={18} aria-hidden="true" />,
          isActive: isStore || path.startsWith('/orders'),
          onClick: (e) => {
            e.preventDefault();
            navigate('/store');
          },
        },
      ]
    : isDoctor
    ? [
        {
          id: 'queue',
          label: 'Queue',
          href: '/doctor#my-queue',
          icon: <Home size={18} aria-hidden="true" />,
          isActive: path === '/doctor' && (!hash || hash === '#my-queue' || hash === '#queue'),
          onClick: (e) => {
            e.preventDefault();
            navigate('/doctor#my-queue');
          },
        },
        {
          id: 'avail',
          label: 'Schedule',
          href: '/doctor#availability',
          icon: <Calendar size={18} aria-hidden="true" />,
          isActive: path === '/doctor' && hash === '#availability',
          onClick: (e) => {
            e.preventDefault();
            navigate('/doctor#availability');
          },
        },
        {
          id: 'patients',
          label: 'Patients',
          href: '/doctor#patients',
          icon: <UserIcon size={18} aria-hidden="true" />,
          isActive: path === '/doctor' && hash === '#patients',
          onClick: (e) => {
            e.preventDefault();
            navigate('/doctor#patients');
          },
        },
        {
          id: 'prescriptions',
          label: 'Prescriptions',
          href: '/doctor/prescriptions',
          icon: <Pill size={18} aria-hidden="true" />,
          isActive: path.startsWith('/doctor/prescriptions') || (path === '/doctor' && hash === '#prescriptions'),
          onClick: (e) => {
            e.preventDefault();
            navigate('/doctor/prescriptions');
          },
        },
        {
          id: 'transcripts',
          label: 'Summaries',
          href: '/doctor#transcripts',
          icon: <FileText size={18} aria-hidden="true" />,
          isActive: path === '/doctor' && hash === '#transcripts',
          onClick: (e) => {
            e.preventDefault();
            navigate('/doctor#transcripts');
          },
        },
      ]
    : isAdmin
    ? [
        {
          id: 'admin-overview',
          label: 'Overview',
          href: '/admin#overview',
          icon: <Home size={18} aria-hidden="true" />,
          isActive: path.startsWith('/admin') && (!hash || hash === '#overview'),
          onClick: (e) => {
            e.preventDefault();
            navigate('/admin#overview');
          },
        },
        {
          id: 'admin-doctors',
          label: 'Doctors',
          href: '/admin#doctors',
          icon: <Stethoscope size={18} aria-hidden="true" />,
          isActive: path === '/admin/doctors' || (path.startsWith('/admin') && hash === '#doctors'),
          onClick: (e) => {
            e.preventDefault();
            navigate('/admin#doctors');
          },
        },
        {
          id: 'admin-consultations',
          label: 'Consultations',
          href: '/admin#consultations',
          icon: <Calendar size={18} aria-hidden="true" />,
          isActive: path.startsWith('/admin') && (hash === '#consultations' || hash === '#appointments'),
          onClick: (e) => {
            e.preventDefault();
            navigate('/admin#consultations');
          },
        },
        {
          id: 'admin-analytics',
          label: 'Analytics',
          href: '/admin#analytics',
          icon: <LayoutGrid size={18} aria-hidden="true" />,
          isActive: path.startsWith('/admin') && hash === '#analytics',
          onClick: (e) => {
            e.preventDefault();
            navigate('/admin#analytics');
          },
        },
        {
          id: 'admin-payments',
          label: 'Ledger',
          href: '/admin#payments',
          icon: <FileText size={18} aria-hidden="true" />,
          isActive: path.startsWith('/admin') && hash === '#payments',
          onClick: (e) => {
            e.preventDefault();
            navigate('/admin#payments');
          },
        },
      ]
    : isPharmacist
    ? [
        {
          id: 'pharmacy',
          label: 'Pharmacy Queue',
          href: '/pharmacy',
          icon: <Pill size={18} aria-hidden="true" />,
          isActive: path.startsWith('/pharmacy'),
          onClick: (e) => {
            e.preventDefault();
            navigate('/pharmacy');
          },
        },
      ]
    : [];

  const goMenu = (target: string) => {
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    navigate(target);
  };

  return (
    <>
      <header
        className={[
          styles.headerWrap,
          isLandingRoute ? styles.headerOverlayRoute : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div
          className={[
            styles.floatingBar,
            isOverlayHero ? styles.floatingBarOverlay : styles.floatingBarFrosted,
            isScrolled && !isOverlayHero ? styles.floatingBarScrolled : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <button
            type="button"
            onClick={onGoHome}
            className={styles.brandBtn}
            aria-label="VitaFlow Home"
          >
            <span
              className={`${styles.brandMark} ${isOverlayHero ? styles.brandMarkOverlay : ''}`.trim()}
              aria-hidden="true"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M2 12h4l3-7 4 14 3-7h6"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span
              className={`${styles.wordmark} ${isOverlayHero ? styles.wordmarkOverlay : ''}`.trim()}
            >
              vitaflow
            </span>
          </button>

          {navItems.length > 0 && (
            <nav
              aria-label="Primary navigation"
              className={`${styles.nav} ${isOverlayHero ? styles.navOverlay : ''} ${styles.desktopOnly}`.trim()}
            >
              {navItems.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={item.onClick}
                  aria-current={item.isActive ? 'page' : undefined}
                  className={[
                    styles.navLink,
                    isOverlayHero ? styles.navLinkOverlay : '',
                    item.isActive
                      ? isOverlayHero
                        ? styles.navLinkOverlayActive
                        : styles.navLinkActive
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {item.isActive && !isOverlayHero && (
                    <motion.span
                      layoutId="header-active-pill"
                      transition={PILL_SPRING}
                      aria-hidden="true"
                      className={styles.navPill}
                    />
                  )}
                  <span>{item.label}</span>
                </a>
              ))}
            </nav>
          )}

          <div className={styles.actions}>
            {!currentUser ? (
              <>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className={`${styles.textActionBtn} ${isOverlayHero ? styles.textActionOverlay : ''} ${styles.desktopOnly}`.trim()}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={onGetCare}
                  className={`${styles.primaryCtaPill} ${isOverlayHero ? styles.primaryCtaOverlay : ''}`.trim()}
                >
                  <span>Check Symptoms</span>
                  <ArrowUpRight size={14} strokeWidth={2.3} aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <motion.button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Notifications"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.94 }}
                  transition={TACTILE_SPRING}
                  className={`${styles.iconBtn} ${isOverlayHero ? styles.iconBtnOverlay : ''}`.trim()}
                >
                  <Bell size={18} strokeWidth={1.9} aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className={styles.badgeCount}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </motion.button>

                <div ref={userDropdownRef} className={`${styles.userWrap} ${styles.desktopOnly}`}>
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen((prev) => !prev)}
                    aria-expanded={userDropdownOpen}
                    aria-haspopup="menu"
                    className={[
                      styles.userTrigger,
                      isOverlayHero ? styles.userTriggerOverlay : '',
                      userDropdownOpen ? styles.userTriggerOpen : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <Avatar name={currentUser.fullName} size={30} />
                    <span className={styles.userName}>
                      {currentUser.fullName || (isDoctor ? 'Doctor' : isAdmin ? 'Admin' : 'Patient')}
                    </span>
                    <ChevronDown
                      size={14}
                      aria-hidden="true"
                      className={`${styles.chevron} ${userDropdownOpen ? styles.chevronOpen : ''}`.trim()}
                    />
                  </button>

                  <AnimatePresence>
                    {userDropdownOpen && (
                      <motion.div
                        role="menu"
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={FADE_FAST}
                        className={styles.dropdown}
                      >
                        <div className={styles.dropdownHeader}>
                          <div className={styles.dropdownName}>{currentUser.fullName}</div>
                          {currentUser.email && (
                            <div className={styles.dropdownEmail}>{currentUser.email}</div>
                          )}
                          <span className={styles.dropdownRole}>{currentUser.role || 'PATIENT'}</span>
                        </div>

                        {isPatient && (
                          <>
                            <div className={styles.menuSectionLabel}>Health record</div>
                            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => goMenu('/prescriptions')}>
                              <Pill size={15} className={styles.menuItemIcon} aria-hidden="true" />
                              <span>Prescriptions</span>
                            </button>
                            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => goMenu('/patient/records')}>
                              <FolderOpen size={15} className={styles.menuItemIcon} aria-hidden="true" />
                              <span>Medical Records</span>
                            </button>
                            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => goMenu('/history')}>
                              <History size={15} className={styles.menuItemIcon} aria-hidden="true" />
                              <span>Visit History</span>
                            </button>
                            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => goMenu('/hospitals')}>
                              <Building2 size={15} className={styles.menuItemIcon} aria-hidden="true" />
                              <span>Hospitals</span>
                            </button>
                            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => goMenu('/orders/pharmacy')}>
                              <ShoppingBag size={15} className={styles.menuItemIcon} aria-hidden="true" />
                              <span>Pharmacy Orders</span>
                            </button>
                            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => goMenu('/orders')}>
                              <FileText size={15} className={styles.menuItemIcon} aria-hidden="true" />
                              <span>Rx Fulfillment</span>
                            </button>
                            <div className={styles.menuDivider} />
                          </>
                        )}

                        {isAdmin ? (
                          <button type="button" role="menuitem" className={styles.menuItem} onClick={() => goMenu('/admin')}>
                            <Shield size={15} className={styles.menuItemIcon} aria-hidden="true" />
                            <span>Operations &amp; Admin</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            role="menuitem"
                            className={styles.menuItem}
                            onClick={() => goMenu(isDoctor ? '/doctor/profile' : '/profile')}
                          >
                            <UserIcon size={15} className={styles.menuItemIcon} aria-hidden="true" />
                            <span>Profile &amp; Settings</span>
                          </button>
                        )}

                        <div className={styles.menuDivider} />

                        <button
                          type="button"
                          role="menuitem"
                          className={`${styles.menuItem} ${styles.menuDanger}`}
                          onClick={() => {
                            setUserDropdownOpen(false);
                            onLogout();
                          }}
                        >
                          <LogOut size={15} className={styles.menuItemIcon} aria-hidden="true" />
                          <span>Sign out</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle Navigation Menu"
              aria-expanded={mobileMenuOpen}
              className={`${styles.mobileToggle} ${isOverlayHero ? styles.mobileToggleOverlay : ''} ${styles.mobileOnly}`.trim()}
            >
              {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>

          {!isOverlayHero && (
            <motion.div
              aria-hidden="true"
              className={styles.progressTrack}
              style={{ scaleX: smoothScaleX }}
            />
          )}
        </div>
      </header>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: GENTLE_EASE }}
            className={`${styles.mobilePanel} ${styles.mobileOnly}`}
          >
            <div className={styles.mobileInner}>
              {currentUser && (
                <div className={styles.mobileUserRow}>
                  <Avatar name={currentUser.fullName} size={38} />
                  <div>
                    <div className={styles.dropdownName}>{currentUser.fullName}</div>
                    <div className={styles.dropdownEmail}>{currentUser.email}</div>
                  </div>
                </div>
              )}

              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => {
                    item.onClick(e);
                    setMobileMenuOpen(false);
                  }}
                  className={`${styles.mobileLink} ${item.isActive ? styles.mobileLinkActive : ''}`.trim()}
                >
                  <span className={styles.mobileLinkLeft}>
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                </button>
              ))}

              {isPatient && (
                <>
                  <div className={styles.menuDivider} />
                  <button type="button" className={styles.mobileLink} onClick={() => goMenu('/prescriptions')}>
                    <span className={styles.mobileLinkLeft}>
                      <Pill size={16} aria-hidden="true" />
                      <span>Prescriptions</span>
                    </span>
                  </button>
                  <button type="button" className={styles.mobileLink} onClick={() => goMenu('/patient/records')}>
                    <span className={styles.mobileLinkLeft}>
                      <FolderOpen size={16} aria-hidden="true" />
                      <span>Medical Records</span>
                    </span>
                  </button>
                  <button type="button" className={styles.mobileLink} onClick={() => goMenu('/hospitals')}>
                    <span className={styles.mobileLinkLeft}>
                      <Building2 size={16} aria-hidden="true" />
                      <span>Hospitals</span>
                    </span>
                  </button>
                  <button type="button" className={styles.mobileLink} onClick={() => goMenu('/orders/pharmacy')}>
                    <span className={styles.mobileLinkLeft}>
                      <ShoppingBag size={16} aria-hidden="true" />
                      <span>Pharmacy Orders</span>
                    </span>
                  </button>
                  <button type="button" className={styles.mobileLink} onClick={() => goMenu('/history')}>
                    <span className={styles.mobileLinkLeft}>
                      <History size={16} aria-hidden="true" />
                      <span>Visit History</span>
                    </span>
                  </button>
                </>
              )}

              {currentUser ? (
                <>
                  <div className={styles.menuDivider} />
                  <button
                    type="button"
                    className={styles.mobileLink}
                    onClick={() => goMenu(isDoctor ? '/doctor/profile' : isAdmin ? '/admin' : '/profile')}
                  >
                    <span className={styles.mobileLinkLeft}>
                      <UserIcon size={16} aria-hidden="true" />
                      <span>{isAdmin ? 'Operations & Admin' : 'Profile & Settings'}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`${styles.mobileLink} ${styles.menuDanger}`}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                  >
                    <span className={styles.mobileLinkLeft}>
                      <LogOut size={16} aria-hidden="true" />
                      <span>Sign out</span>
                    </span>
                  </button>
                </>
              ) : (
                <div className={styles.mobileAuthActions}>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth();
                    }}
                  >
                    Sign in
                  </Button>
                  <Button
                    variant="obsidian"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      (onOpenRegister || onOpenAuth)();
                    }}
                  >
                    Sign up
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {navItems.length > 0 && (
        <nav aria-label="Mobile navigation dock" className={`${styles.mobileDock} ${styles.mobileOnly}`}>
          {navItems.slice(0, 5).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-label={item.label}
              aria-current={item.isActive ? 'page' : undefined}
              className={`${styles.dockItem} ${item.isActive ? styles.dockItemActive : ''}`.trim()}
            >
              {item.isActive && (
                <motion.span
                  layoutId="mobile-dock-active-pill"
                  transition={PILL_SPRING}
                  aria-hidden="true"
                  className={styles.dockPill}
                />
              )}
              <span className={styles.dockIcon}>{item.icon}</span>
            </button>
          ))}
        </nav>
      )}
    </>
  );
};
