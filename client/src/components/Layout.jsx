import { Suspense, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './ui.jsx';
import { useToast } from './feedback.jsx';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';

const THEME_KEY = 'npwatch:theme';
export function ThemeToggle() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'light');
  const toggle = () => { const t = theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem(THEME_KEY, t); setTheme(t); };
  const label = `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`;
  return <button className="icon-btn" aria-pressed={theme === 'dark'} title={label} onClick={toggle}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /><span className="sr-only">{label}</span></button>;
}

export function PublicHeader({ home = false }) {
  return (
    <>
      <a className="skip" href="#main">Skip to main content</a>
      <header className="pub-header"><div className="wrap pub-header-in">
        <Link to="/" className="brand-link"><span className="logo" aria-hidden="true"><Icon name="chart" /></span><span><b>Naval Public Market</b><small>Agricultural Price Watch</small></span></Link>
        <nav className="pub-nav" aria-label="Page sections">{home ? <><a href="#prices">Prices</a><a href="#trends">Trends</a><a href="#guide">Guide</a><a href="#faq">FAQ</a><a href="#support">Support</a></> : <Link to="/">Market dashboard</Link>}</nav>
        <div className="pub-actions"><ThemeToggle /><Link className="btn btn-ghost sm" to="/auth">Login</Link><Link className="btn btn-primary sm" to="/auth?tab=register">Register</Link></div>
      </div></header>
      <div className="demo-banner" role="note"><Icon name="info" /><span>Prices shown are sample data.</span></div>
    </>
  );
}

export function PublicFooter() {
  return (
    <footer className="pub-footer"><div className="wrap foot-grid">
      <div><b>Naval Public Market Agricultural Price Watch</b><p className="muted small">Municipal Agricultural Services Office (MASO)</p></div>
      <div><b>Pages</b><ul><li><Link to="/">Market dashboard</Link></li><li><Link to="/auth">Vendor &amp; MASO sign in</Link></li><li><Link to="/auth?tab=register">Vendor registration</Link></li></ul></div>
      <div><b>About the data</b><p className="muted small">Prices are the highest approved vendor price for each week.</p></div>
    </div><div className="wrap foot-bottom muted small">© {new Date().getFullYear()} Price Watch</div></footer>
  );
}

export const ADMIN_NAV = [
  ['/admin/dashboard', 'Dashboard', 'home'], ['/admin/price-input', 'Field Price Input', 'clipboard'], ['/admin/price-validation', 'Price Validation', 'checkCircle'],
  ['/admin/products', 'Products', 'tag'], ['/admin/markets', 'Markets', 'map'], ['/admin/vendors', 'Vendors', 'store'], ['/admin/users', 'Users', 'users'],
  ['/admin/reports', 'Reports', 'file'], ['/admin/notifications', 'Notifications', 'bell'], ['/admin/logs', 'Audit Logs', 'list'], ['/admin/settings', 'Settings', 'settings'], ['/admin/help', 'Help', 'help'],
];
export const VENDOR_NAV = [['/vendor/dashboard', 'Dashboard', 'home'], ['/vendor/price-input', 'Submit Prices', 'edit3'], ['/vendor/profile', 'My Profile', 'user'], ['/vendor/help', 'Help', 'help']];

const ShellCtx = createContext({ refreshBadges: () => {} });
export const useShell = () => useContext(ShellCtx);

export function Shell({ role }) {
  const { user, logout } = useAuth();
  const toast = useToast(); const navigate = useNavigate(); const loc = useLocation();
  const [badges, setBadges] = useState({ pending: 0, unread: 0 });
  const [navOpen, setNavOpen] = useState(false); const [menuOpen, setMenuOpen] = useState(false);
  const openBtn = useRef(null); const menuRef = useRef(null); const sidebar = useRef(null);
  const nav = role === 'admin' ? ADMIN_NAV : VENDOR_NAV;
  const refreshBadges = useCallback(() => { if (role === 'admin') api.get('/admin/badges').then(setBadges).catch(() => {}); }, [role]);
  useEffect(() => { refreshBadges(); }, [refreshBadges, loc.pathname]);
  useEffect(() => { setNavOpen(false); setMenuOpen(false); }, [loc.pathname]);
  useEffect(() => { document.body.classList.toggle('nav-open', navOpen); if (navOpen) sidebar.current?.querySelector('a')?.focus(); return () => document.body.classList.remove('nav-open'); }, [navOpen]);
  useEffect(() => { const h = (e) => { if (e.key === 'Escape' && navOpen) { setNavOpen(false); openBtn.current?.focus(); } }; document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h); }, [navOpen]);
  useEffect(() => { if (!menuOpen) return; menuRef.current?.querySelector('[role=menuitem]')?.focus(); const h = () => setMenuOpen(false); document.addEventListener('click', h); return () => document.removeEventListener('click', h); }, [menuOpen]);
  useEffect(() => { const t = setTimeout(() => { const h = document.querySelector('#main h1'); if (h && (document.activeElement === document.body || document.activeElement?.closest('nav'))) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }, 60); window.scrollTo(0, 0); return () => clearTimeout(t); }, [loc.pathname]);

  const signOut = async () => { navigate('/'); await logout(); toast('You have been signed out.', 'info'); };
  const menuKeys = (e) => { const items = [...menuRef.current.querySelectorAll('[role=menuitem]')]; const i = items.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); } if (e.key === 'Escape') { setMenuOpen(false); menuRef.current.previousSibling.focus(); } };
  const initials = (user.name || '?').split(' ').map((s) => s[0]).slice(0, 2).join('');

  return (
    <ShellCtx.Provider value={{ refreshBadges }}>
      <div className="shell">
        <aside className="sidebar" id="sidebar" ref={sidebar} aria-label={`${role === 'admin' ? 'Administrator' : 'Vendor'} navigation`}>
          <div className="brand"><Link to="/" className="brand-link" title="Public market dashboard"><span className="logo" aria-hidden="true"><Icon name="chart" /></span><span><b>Price Watch</b><small>Naval Public Market</small></span></Link>
            <button className="icon-btn only-mobile" aria-label="Close navigation" onClick={() => { setNavOpen(false); openBtn.current?.focus(); }}><Icon name="x" /></button></div>
          <p className={`role-chip ${role}`}>{role === 'admin' ? <><Icon name="key" />MASO Administrator</> : <><Icon name="store" />Vendor · Stall {user.stall}</>}</p>
          <nav><ul>{nav.map(([href, label, ic]) => <li key={href}><NavLink to={href}><Icon name={ic} /><span>{label}</span>
            {href === '/admin/price-validation' && badges.pending ? <span className="count" aria-label={`${badges.pending} pending`}>{badges.pending}</span> : null}
            {href === '/admin/notifications' && badges.unread ? <span className="count" aria-label={`${badges.unread} unread`}>{badges.unread}</span> : null}</NavLink></li>)}</ul></nav>
          <div className="side-foot"><Link to="/"><Icon name="eye" />View public dashboard</Link></div>
        </aside>
        <div className="nav-backdrop" onClick={() => setNavOpen(false)} />
        <div className="main-col">
          <header className="topbar">
            <button ref={openBtn} className="icon-btn only-mobile" aria-label="Open navigation" aria-controls="sidebar" aria-expanded={navOpen} onClick={() => setNavOpen(true)}><Icon name="menu" /></button>
            <div className="tb-title">{nav.find(([h]) => h === loc.pathname)?.[1] || ''}</div>
            <div className="tb-right">
              {role === 'admin' ? <Link className="icon-btn bell" to="/admin/notifications" aria-label={`Notifications${badges.unread ? `, ${badges.unread} unread` : ''}`}><Icon name="bell" />{badges.unread ? <span className="dot">{badges.unread > 9 ? '9+' : badges.unread}</span> : null}</Link> : null}
              <ThemeToggle />
              <div className="user-menu">
                <button className="user-btn" aria-haspopup="menu" aria-expanded={menuOpen} onClick={(e) => { e.stopPropagation(); setMenuOpen((o) => !o); }}><span className="avatar" aria-hidden="true">{initials}</span><span className="un">{user.name}</span></button>
                <div className="menu" role="menu" hidden={!menuOpen} ref={menuRef} onKeyDown={menuKeys}>
                  {role === 'vendor' ? <Link role="menuitem" to="/vendor/profile"><Icon name="user" />My profile</Link> : <Link role="menuitem" to="/admin/settings"><Icon name="settings" />Settings</Link>}
                  <button role="menuitem" onClick={signOut}><Icon name="logout" />Sign out</button>
                </div>
              </div>
            </div>
          </header>
          <main id="main" className="content"><Suspense fallback={<div className="boot" role="status"><span className="spinner" aria-hidden="true" />Loading...</div>}><Outlet /></Suspense></main>
        </div>
      </div>
    </ShellCtx.Provider>
  );
}

export function RequireRole({ role }) {
  const { user } = useAuth(); const loc = useLocation(); const toast = useToast();
  const signedOut = user === null;
  useEffect(() => { if (signedOut) toast(`Please sign in as ${role === 'admin' ? 'a MASO administrator' : 'a vendor'} to continue.`, 'info'); }, [signedOut, role, toast]);
  if (signedOut) return <Navigate to={`/auth?role=${role}&next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (user.role !== role) return <Forbidden user={user} need={role} />;
  return <Shell role={role} />;
}

export function Forbidden({ user, need }) {
  return (
    <div className="center-page"><div className="card narrow"><Icon name="alert" className="big warn" /><h1>This area is for {need === 'admin' ? 'MASO administrators' : 'vendors'}</h1>
      <p>You are signed in as <b>{user.name}</b> ({user.role === 'admin' ? 'administrator' : 'vendor'}).</p>
      <div className="row-actions center"><Link className="btn btn-primary" to={user.role === 'admin' ? '/admin/dashboard' : '/vendor/dashboard'}>Go to my dashboard</Link><Link className="btn btn-ghost" to="/">Public dashboard</Link></div></div></div>
  );
}
export function NotFound() {
  return <div className="center-page"><div className="card narrow"><Icon name="search" className="big" /><h1>Page not found</h1><p>The page you're looking for doesn't exist.</p><div className="row-actions center"><Link className="btn btn-primary" to="/">Go to market dashboard</Link></div></div></div>;
}
