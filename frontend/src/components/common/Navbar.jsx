// src/components/common/Navbar.jsx - Responsive top navigation bar with Night Mode & Dashboard switcher
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Package,
  Sun,
  Moon,
  User,
  LayoutDashboard,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";

export default function Navbar() {
  const { isDark, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors ${
      isActive
        ? "text-brand-600 dark:text-brand-500"
        : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
    }`;

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-light bg-surface-light/90 backdrop-blur-md dark:border-border-dark dark:bg-surface-dark/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <Package className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Naija
            <span className="text-brand-600 dark:text-brand-500">Drop</span>
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden items-center gap-8 md:flex">
          <NavLink to="/" className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/track" className={navLinkClass}>
            Track Package
          </NavLink>
          {user && (
            <NavLink to="/dashboard" className={navLinkClass}>
              Dashboard
            </NavLink>
          )}
        </nav>

        {/* Right Actions: Night Mode Toggle + User Avatar/Icon */}
        <div className="hidden items-center gap-3 md:flex">
          <button
            onClick={toggleTheme}
            aria-label="Toggle Night Mode"
            className="rounded-lg border border-border-light p-2 text-slate-600 transition hover:bg-slate-100 dark:border-border-dark dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-accent-500" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/dashboard"
                title="Open Dashboard"
                className="flex items-center gap-2 rounded-full border border-border-light bg-slate-50 py-1 pr-3 pl-1.5 text-sm font-medium text-slate-800 transition hover:border-brand-500 dark:border-border-dark dark:bg-card-dark dark:text-slate-100"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                    {user.name?.charAt(0).toUpperCase() || (
                      <User className="h-4 w-4" />
                    )}
                  </div>
                )}
                <span className="max-w-[110px] truncate">
                  {user.name.split(" ")[0]}
                </span>
              </Link>

              <button
                onClick={handleLogout}
                title="Logout"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="flex items-center gap-1.5 rounded-lg border border-border-light px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-border-dark dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <User className="h-4 w-4" />
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-brand-700"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            onClick={toggleTheme}
            aria-label="Toggle Night Mode"
            className="rounded-lg border border-border-light p-2 text-slate-600 dark:border-border-dark dark:text-slate-300"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-accent-500" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <Link
            to={user ? "/dashboard" : "/login"}
            aria-label="User Dashboard or Login"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-white"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-9 w-9 rounded-full object-cover"
              />
            ) : (
              <User className="h-4 w-4" />
            )}
          </Link>

          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="rounded-lg p-2 text-slate-600 dark:text-slate-300"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* UPDATE */}
      {/* Mobile Overlay Dropdown Drawer: floats above page/dashboard content without pushing layout */}
      <div
        aria-hidden={!mobileMenuOpen}
        className={`absolute top-full right-0 left-0 z-50 origin-top border-b border-border-light bg-surface-light/98 shadow-xl backdrop-blur-md transition-all duration-500 ease-out md:hidden dark:border-border-dark dark:bg-surface-dark/98 ${
          mobileMenuOpen
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none -translate-y-2 opacity-0"
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4">
          <NavLink
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className={navLinkClass}
          >
            Home
          </NavLink>
          <NavLink
            to="/track"
            onClick={() => setMobileMenuOpen(false)}
            className={navLinkClass}
          >
            Track Package
          </NavLink>
          {user ? (
            <>
              <NavLink
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 text-sm font-medium text-brand-600 dark:text-brand-500"
              >
                <LayoutDashboard className="h-4 w-4" />
                My Dashboard
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 text-left text-sm font-medium text-red-600 dark:text-red-400"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </>
          ) : (
            <div className="mt-2 flex gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 rounded-lg border border-border-light py-2 text-center text-sm font-medium dark:border-border-dark"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 rounded-lg bg-brand-600 py-2 text-center text-sm font-medium text-white"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
