import { useCallback, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';

import {
  Bell,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle,
  X,
  Receipt,
  FileText,
  AlertTriangle,
  Info,
  Globe,
  HardDrive,
  ChevronDown,
  Check,
  Lock,
} from 'lucide-react';

import { useOutside } from '../hooks';
import authService from '../services/authService';
import r2Service from '../services/r2Service';
import notificationService from '../services/notificationService';

// ============================================================
// NOTIFICATIONS COMPONENT
// Connects to real MySQL notification records with live badge,
// read/unread management, category icons, and auto-sync.
// ============================================================

function Notifications() {
  const navigate = useNavigate();
  // Controls whether the notification dropdown is visible.
  const [isOpen, setIsOpen] = useState(false);

  // Controls which notifications are displayed.
  const [activeTab, setActiveTab] = useState('all');

  // Stores real notification data from the database.
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Close the notification dropdown.
  const closeNotifications = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Close the dropdown when clicking outside it.
  const notificationRef = useOutside(
    isOpen,
    closeNotifications
  );

  // Fetch real notifications and live unread counter
  const fetchNotifications = useCallback(async () => {
    try {
      const res = await notificationService.getNotifications({ pageSize: 12 });
      if (res && res.data) {
        setNotifications(res.data);
        setUnreadCount(Number(res.unreadCount || 0));
      }
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  }, []);

  // Fetch on mount, listen for real-time update events, and poll periodically
  useEffect(() => {
    fetchNotifications();

    const handleSync = () => {
      fetchNotifications();
    };

    window.addEventListener('notification-read', handleSync);
    window.addEventListener('notifications-cleared', handleSync);
    window.addEventListener('notification-deleted', handleSync);

    const interval = setInterval(fetchNotifications, 25000);

    return () => {
      window.removeEventListener('notification-read', handleSync);
      window.removeEventListener('notifications-cleared', handleSync);
      window.removeEventListener('notification-deleted', handleSync);
      clearInterval(interval);
    };
  }, [fetchNotifications]);

  // Show all notifications or only unread notifications.
  const displayedNotifications = notifications.filter(
    (notification) =>
      activeTab === 'all' || notification.unread
  );

  // Mark every notification as read.
  const markAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          unread: false,
          isRead: true,
        }))
      );
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  // Mark one notification as read and route to its link if present
  const handleNotificationClick = async (notification) => {
    if (notification.unread) {
      try {
        await notificationService.markAsRead(notification.id);
        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id
              ? { ...item, unread: false, isRead: true }
              : item
          )
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch (err) {
        console.error('Failed to mark as read:', err);
      }
    }
    closeNotifications();
    if (notification.link) {
      navigate(notification.link);
    }
  };

  // Helper icon renderer
  const renderIcon = (notif) => {
    if (notif.severity === 'warning') {
      return <AlertTriangle size={15} className="text-amber-500 shrink-0 mt-0.5" />;
    }
    if (notif.type === 'document' || notif.type === 'doc') {
      return <FileText size={15} className="text-purple-500 shrink-0 mt-0.5" />;
    }
    if (notif.type === 'voucher' || notif.type === 'entry') {
      return <Receipt size={15} className="text-emerald-500 shrink-0 mt-0.5" />;
    }
    if (notif.type === 'finance' || notif.type === 'payment') {
      return <FileText size={15} className="text-blue-500 shrink-0 mt-0.5" />;
    }
    return <Info size={15} className="text-brand-500 shrink-0 mt-0.5" />;
  };

  return (
    <div
      className="relative"
      ref={notificationRef}
    >
      {/* Notification bell button */}
      <button
        type="button"
        className="icon-btn"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen((current) => !current);
          if (!isOpen) fetchNotifications();
        }}
      >
        <Bell
          size={20}
          aria-hidden="true"
        />

        {/* Unread notification badge */}
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-sm animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification dropdown */}
      {isOpen && (
        <div className="menu w-[calc(100vw-2rem)] sm:w-96 max-w-sm p-0 shadow-xl border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">

          {/* Dropdown heading and actions */}
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              Notifications
              {unreadCount > 0 && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400">
                  {unreadCount} new
                </span>
              )}
            </h2>

            {unreadCount > 0 && (
              <button
                type="button"
                className="text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400 hover:underline"
                onClick={markAllAsRead}
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Filter tabs */}
          <div className="flex gap-1 px-3 py-2 border-b border-slate-100 dark:border-slate-800/60 bg-white dark:bg-slate-900">
            {['all', 'unread'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${activeTab === tab
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
              >
                {tab} {tab === 'unread' && unreadCount > 0 ? `(${unreadCount})` : ''}
              </button>
            ))}
          </div>

          {/* Notifications list */}
          <ul className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {displayedNotifications.length === 0 && (
              <li className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                <Bell size={28} className="mx-auto mb-2 opacity-30" />
                <p className="font-medium">You're all caught up!</p>
                <p className="text-xs text-slate-400 mt-0.5">No notifications to display right now.</p>
              </li>
            )}

            {displayedNotifications.map((notification) => (
              <li key={notification.id}>
                <button
                  type="button"
                  className={`w-full text-left p-3 flex items-start gap-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${notification.unread
                      ? 'bg-brand-50/30 dark:bg-brand-950/10'
                      : ''
                    }`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  {/* Status dot or icon */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`h-2 w-2 rounded-full ${notification.unread
                          ? 'bg-brand-500'
                          : 'bg-transparent'
                        }`}
                    />
                    {renderIcon(notification)}
                  </div>

                  {/* Notification details */}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={`text-xs ${notification.unread ? 'font-semibold text-slate-900 dark:text-slate-100' : 'font-medium text-slate-700 dark:text-slate-300'}`}>
                        {notification.title}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {notification.time}
                      </span>
                    </span>

                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                      {notification.body}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {/* Link to the complete notifications page */}
          <button
            type="button"
            onClick={() => {
              closeNotifications();
              navigate('/notifications');
            }}
            className="block w-full border-t border-slate-200 dark:border-slate-800 px-4 py-2.5 text-center text-xs font-semibold text-brand-600 dark:text-brand-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            View all notifications →
          </button>
        </div>
      )}
    </div>
  );
}


// ============================================================
// PROFILE COMPONENT
// Displays the current user's profile and account navigation.
// ============================================================

function Profile() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [user, setUser] = useState(() => {
    return authService.getCurrentUser() || { name: 'Admin', email: 'admin@gmail.in', role: 'Admin' };
  });

  const [activeProfileTab, setActiveProfileTab] = useState('profile'); // 'profile' | 'password'

  const [profileData, setProfileData] = useState({
    name: '',
    email: '',
    mobile: '',
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  useEffect(() => {
    const handleUpdate = () => {
      const stored = authService.getCurrentUser();
      if (stored) setUser(stored);
    };
    window.addEventListener('user-profile-updated', handleUpdate);
    return () => window.removeEventListener('user-profile-updated', handleUpdate);
  }, []);

  const closeProfile = useCallback(() => {
    setIsOpen(false);
  }, []);

  const profileRef = useOutside(isOpen, closeProfile);

  const handleOpenProfile = (tab = 'profile') => {
    closeProfile();
    setActiveProfileTab(tab);
    setProfileData({
      name: user.name || '',
      email: user.email || '',
      mobile: user.mobile || '',
    });
    setPasswordData({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
    setProfileError('');
    setProfileSuccess('');
    setShowProfileModal(true);
  };

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileData((prev) => ({ ...prev, [name]: value }));
    setProfileError('');
    setProfileSuccess('');
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));
    setProfileError('');
    setProfileSuccess('');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    if (!profileData.name.trim()) {
      setProfileError('Name is required');
      return;
    }
    if (!profileData.email.trim()) {
      setProfileError('Email address is required');
      return;
    }

    setProfileLoading(true);
    try {
      const payload = {
        name: profileData.name.trim(),
        email: profileData.email.trim(),
        mobile: profileData.mobile?.trim() || '',
      };

      const res = await authService.updateProfile(payload);
      if (res?.success) {
        const updatedUser = res.user || { ...user, ...payload };
        setUser(updatedUser);
        sessionStorage.setItem('user', JSON.stringify(updatedUser));
        localStorage.setItem('user', JSON.stringify(updatedUser));
        window.dispatchEvent(new Event('user-profile-updated'));
        setProfileSuccess(res.message || 'Profile updated successfully!');
        setTimeout(() => setShowProfileModal(false), 1400);
      } else {
        setProfileError(res?.message || 'Failed to update profile');
      }
    } catch (err) {
      setProfileError(err?.response?.data?.message || 'Failed to update profile');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    if (!passwordData.currentPassword) {
      setProfileError('Current password is required');
      return;
    }
    if (!passwordData.newPassword) {
      setProfileError('New password is required');
      return;
    }
    if (passwordData.newPassword.length < 4) {
      setProfileError('New password must be at least 4 characters');
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setProfileError('New password and confirmation do not match');
      return;
    }

    setProfileLoading(true);
    try {
      const res = await authService.changePassword(
        passwordData.currentPassword,
        passwordData.newPassword
      );

      if (res?.success) {
        setProfileSuccess(res.message || 'Password changed successfully!');
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        setTimeout(() => setShowProfileModal(false), 1400);
      } else {
        setProfileError(res?.message || 'Failed to change password');
      }
    } catch (err) {
      setProfileError(err?.response?.data?.message || 'Failed to change password. Please check your current password.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleLogout = () => {
    authService.logout();
    setShowLogoutModal(false);
    navigate('/login', { replace: true });
  };

  const initials = (user.name || 'Admin')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase())
    .slice(0, 2)
    .join('') || 'A';

  return (
    <>
      <div className="relative" ref={profileRef}>
        {/* Profile button */}
        <button
          type="button"
          aria-label="Account menu"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((current) => !current)}
          className="flex items-center gap-2 rounded-lg p-1 transition hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white shadow-sm">
            {initials}
          </span>
          <span className="hidden text-sm font-medium md:block text-slate-700 dark:text-slate-200">
            {user.name || 'Admin'}
          </span>
        </button>

        {/* Profile dropdown */}
        {isOpen && (
          <div className="menu w-64 shadow-xl border border-slate-200 dark:border-slate-800 dark:bg-slate-900">
            <div className="px-3 py-2.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {user.name || 'Admin'}
              </p>
              <p className="muted text-xs truncate">
                {user.email || 'admin@gmail.in'}
              </p>
              <span className="mt-1.5 inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                {user.role || 'Admin'}
              </span>
            </div>

            <hr className="my-1 border-slate-200 dark:border-slate-800" />

            <button
              type="button"
              className="menu-item text-slate-700 dark:text-slate-200"
              onClick={() => handleOpenProfile('profile')}
            >
              <User size={16} aria-hidden="true" />
              <span>My Profile</span>
            </button>

            <button
              type="button"
              className="menu-item text-slate-700 dark:text-slate-200"
              onClick={() => handleOpenProfile('password')}
            >
              <KeyRound size={16} aria-hidden="true" />
              <span>Change Password</span>
            </button>

            <hr className="my-1 border-slate-200 dark:border-slate-800" />

            <button
              type="button"
              className="menu-item text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              onClick={() => {
                closeProfile();
                setShowLogoutModal(true);
              }}
            >
              <LogOut size={16} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn" onMouseDown={() => setShowLogoutModal(false)}>
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp" onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <LogOut size={24} />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
              Confirm Logout
            </h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Are you sure you want to end your current session? You will need to sign in again to access the admin portal.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                className="btn"
                onClick={() => setShowLogoutModal(false)}
              >
                No, Stay
              </button>
              <button
                type="button"
                className="btn bg-rose-600 text-white hover:bg-rose-700"
                onClick={handleLogout}
              >
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Profile & Password Management Modal */}
      {showProfileModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn" onMouseDown={() => setShowProfileModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp overflow-hidden" onMouseDown={(e) => e.stopPropagation()}>

            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {activeProfileTab === 'profile' ? <User size={20} /> : <KeyRound size={20} />}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {activeProfileTab === 'profile' ? 'My Profile' : 'Change Password'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeProfileTab === 'profile' ? 'View and update your personal details' : 'Update your account login password'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                onClick={() => setShowProfileModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 px-5 pt-1">
              <button
                type="button"
                onClick={() => { setActiveProfileTab('profile'); setProfileError(''); setProfileSuccess(''); }}
                className={`flex items-center gap-2 py-2.5 px-4 text-xs font-semibold border-b-2 transition ${activeProfileTab === 'profile'
                    ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-400'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
                  }`}
              >
                <User size={14} /> My Profile
              </button>
              <button
                type="button"
                onClick={() => { setActiveProfileTab('password'); setProfileError(''); setProfileSuccess(''); }}
                className={`flex items-center gap-2 py-2.5 px-4 text-xs font-semibold border-b-2 transition ${activeProfileTab === 'password'
                    ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-400'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
                  }`}
              >
                <KeyRound size={14} /> Change Password
              </button>
            </div>

            {/* Status Feedback */}
            <div className="p-5 pt-4">
              {profileError && (
                <div className="mb-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}
              {profileSuccess && (
                <div className="mb-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
                  <CheckCircle size={16} className="shrink-0" />
                  <span>{profileSuccess}</span>
                </div>
              )}

              {/* TAB 1: MY PROFILE */}
              {activeProfileTab === 'profile' && (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  {/* User Profile Badge */}
                  <div className="flex items-center gap-3.5 p-3 rounded-xl border border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white shadow-sm">
                      {initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                        {user.name || 'Admin'}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {user.email || 'admin@gmail.in'}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      {user.role || 'Admin'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={profileData.name}
                      onChange={handleProfileChange}
                      className="input"
                      placeholder="Your full name"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={profileData.email}
                      onChange={handleProfileChange}
                      className="input"
                      placeholder="name@example.com"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Mobile Number (Optional)
                    </label>
                    <input
                      type="tel"
                      name="mobile"
                      value={profileData.mobile}
                      onChange={handleProfileChange}
                      className="input"
                      placeholder="e.g. +91 98765 43210"
                    />
                  </div>

                  <div className="mt-6 flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setShowProfileModal(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={profileLoading}
                      className="btn-primary"
                    >
                      {profileLoading ? 'Saving...' : 'Save Profile Changes'}
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: MY PASSWORD CHANGE */}
              {activeProfileTab === 'password' && (
                <form onSubmit={handleSavePassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPasswords.current ? 'text' : 'password'}
                        name="currentPassword"
                        placeholder="Enter current password"
                        value={passwordData.currentPassword}
                        onChange={handlePasswordChange}
                        className="input pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(p => ({ ...p, current: !p.current }))}
                        onMouseDown={(e) => e.preventDefault()}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showPasswords.current ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      New Password (min. 4 characters)
                    </label>
                    <div className="relative">
                      <input
                        type={showPasswords.new ? 'text' : 'password'}
                        name="newPassword"
                        placeholder="Enter new password"
                        value={passwordData.newPassword}
                        onChange={handlePasswordChange}
                        className="input pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(p => ({ ...p, new: !p.new }))}
                        onMouseDown={(e) => e.preventDefault()}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showPasswords.new ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPasswords.confirm ? 'text' : 'password'}
                        name="confirmPassword"
                        placeholder="Re-enter new password"
                        value={passwordData.confirmPassword}
                        onChange={handlePasswordChange}
                        className="input pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(p => ({ ...p, confirm: !p.confirm }))}
                        onMouseDown={(e) => e.preventDefault()}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showPasswords.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setShowProfileModal(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={profileLoading}
                      className="btn-primary"
                    >
                      {profileLoading ? 'Updating...' : 'Update Password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}


// ============================================================
// R2 BUCKET DROPDOWN COMPONENT (Near Gear Icon)
// ============================================================

function R2BucketDropdown() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [buckets, setBuckets] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState(
    () => localStorage.getItem('selected_r2_bucket') || ''
  );

  const closeDropdown = useCallback(() => {
    setIsOpen(false);
  }, []);

  const dropdownRef = useOutside(isOpen, closeDropdown);

  useEffect(() => {
    let active = true;
    r2Service.getBuckets().then((res) => {
      if (!active || !res?.success || !Array.isArray(res.data)) return;
      setBuckets(res.data);
      setSelectedBucket((prev) => {
        const valid = prev && res.data.some((b) => b.bucket === prev);
        const next = valid ? prev : (res.data[0]?.bucket || '');
        if (next) localStorage.setItem('selected_r2_bucket', next);
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onChanged = (e) => {
      const next = e?.detail?.bucket;
      if (next) setSelectedBucket(next);
    };
    window.addEventListener('r2-bucket-changed', onChanged);
    return () => window.removeEventListener('r2-bucket-changed', onChanged);
  }, []);

  const handleSelectBucket = (bucketName) => {
    setSelectedBucket(bucketName);
    localStorage.setItem('selected_r2_bucket', bucketName);
    window.dispatchEvent(new CustomEvent('r2-bucket-changed', { detail: { bucket: bucketName } }));
    setIsOpen(false);
    navigate(`/r2-buckets?bucket=${encodeURIComponent(bucketName)}`);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        title={selectedBucket ? `Selected R2 Bucket: ${selectedBucket}` : 'Select R2 Bucket'}
        aria-label="Select R2 Bucket"
        className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
      >
        <HardDrive size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span className="hidden md:inline max-w-[140px] truncate">
          {selectedBucket || 'R2 Buckets'}
        </span>
        <ChevronDown size={13} className="text-slate-400 shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 origin-top-right rounded-2xl border border-slate-200/90 bg-white p-2 shadow-2xl ring-1 ring-black/5 dark:border-slate-800 dark:bg-slate-900 animate-slide-up">
          <div className="px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              R2 Buckets
            </span>
            {selectedBucket && (
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 truncate max-w-[150px]">
                {selectedBucket}
              </span>
            )}
          </div>

          <div className="space-y-1 max-h-64 overflow-y-auto">
            {buckets.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-400">No R2 buckets found</div>
            ) : (
              buckets.map((b) => {
                const isSelected = b.bucket === selectedBucket;
                return (
                  <button
                    key={b.bucket}
                    type="button"
                    onClick={() => handleSelectBucket(b.bucket)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate flex items-center gap-1.5">
                        {b.isPrivate && <Lock size={11} className="text-amber-500 shrink-0" />}
                        <span className="truncate">{b.bucket}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{b.label}</div>
                    </div>
                    {isSelected && <Check size={14} className="text-emerald-600 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate(selectedBucket ? `/r2-buckets?bucket=${encodeURIComponent(selectedBucket)}` : '/r2-buckets');
              }}
              className="w-full rounded-xl bg-emerald-600 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              Open R2 Bucket Manager
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// SETTINGS DROPDOWN COMPONENT (Header Gear Dropdown)
// Quick access to Administration & Geography tools
// ============================================================

function SettingsDropdown() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const closeDropdown = useCallback(() => {
    setIsOpen(false);
  }, []);

  const dropdownRef = useOutside(isOpen, closeDropdown);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        className="icon-btn"
        aria-label="Settings & Geography Tools"
        title="Settings & Geography Tools"
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <Settings size={20} aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right rounded-2xl border border-slate-200/90 bg-white p-2 shadow-2xl ring-1 ring-black/5 dark:border-slate-800 dark:bg-slate-900 animate-slide-up">
          <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Navigation
          </div>

          <div>
            {/* Geo Map Only */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate('/geo-map');
              }}
              className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-emerald-50 dark:hover:bg-emerald-950/40 group"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 group-hover:scale-105 transition-transform">
                <Globe size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-slate-900 group-hover:text-emerald-700 dark:text-slate-100 dark:group-hover:text-emerald-400">
                  Geo Map
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Countries, States &amp; Cities
                </p>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// HEADER COMPONENT
// Main application header with sidebar, search, theme toggle,
// notifications, and profile menu.
// ============================================================

export default function Header({
  dark,
  onTheme,
  onMenu,
  onSearch,
}) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 lg:px-6">

      {/* Sidebar toggle */}
      <button
        type="button"
        className="icon-btn"
        aria-label="Toggle sidebar"
        onClick={onMenu}
      >
        <Menu size={20} aria-hidden="true" />
      </button>


      {/* Desktop search bar */}
      <div
        onClick={() => onSearch?.("")}
        className="hidden h-9 w-full max-w-md items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-400 hover:border-slate-300 focus-within:border-emerald-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:focus-within:bg-slate-900 sm:flex cursor-pointer transition-colors"
      >
        <Search
          size={16}
          aria-hidden="true"
          className="text-slate-400 shrink-0"
        />

        <input
          type="text"
          placeholder="Search products, vouchers, users, companies, pages…"
          onClick={(e) => {
            e.stopPropagation();
            onSearch?.(e.target.value);
          }}
          onChange={(e) => {
            onSearch?.(e.target.value);
          }}
          onFocus={(e) => {
            onSearch?.(e.target.value);
          }}
          className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 outline-none dark:text-slate-200 dark:placeholder:text-slate-500 cursor-pointer"
        />

        <kbd className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 pointer-events-none">
          {typeof navigator !== 'undefined' && navigator?.platform?.toUpperCase()?.indexOf('MAC') >= 0 ? '⌘K' : 'Ctrl+K'}
        </kbd>
      </div>

      {/* Header actions */}
      <div className="ml-auto flex items-center gap-1">

        {/* Mobile search button */}
        <button
          type="button"
          className="icon-btn sm:hidden"
          aria-label="Search"
          onClick={() => onSearch?.("")}
        >
          <Search
            size={20}
            aria-hidden="true"
          />
        </button>

        {/* Light and dark theme toggle */}
        <button
          type="button"
          className="icon-btn"
          aria-label={
            dark
              ? 'Switch to light mode'
              : 'Switch to dark mode'
          }
          onClick={onTheme}
        >
          {dark ? (
            <Sun
              size={20}
              aria-hidden="true"
            />
          ) : (
            <Moon
              size={20}
              aria-hidden="true"
            />
          )}
        </button>

        {/* R2 Bucket Dropdown (near gear icon) */}
        <R2BucketDropdown />

        {/* Settings / Gear icon dropdown */}
        {authService.canAccessPage("geo-map") && <SettingsDropdown />}

        {/* Notifications dropdown */}
        <Notifications />

        {/* User profile dropdown */}
        <Profile />
      </div>
    </header>
  );
}
