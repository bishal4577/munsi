import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Archive, Trash2, Check } from 'lucide-react';
import { authApi } from '../../services/api/authApi';
import { financeApi } from '../../services/api/financeApi';
import { getErrorMessage } from '../../services/api/httpClient';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { StateMessage } from '../../components/common/StateMessage';

export function SettingsView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'preferences';

  const { user, refreshUser } = useAuth();
  const { setTheme } = useTheme();
  const { showToast } = useToast();

  // Profile & Password
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });

  // Preferences
  const [settings, setSettings] = useState({
    theme: 'system',
    currency: 'USD',
    dateFormat: 'YYYY-MM-DD',
    openingBalance: '0.00',
    emailNotifications: true,
    repaymentReminders: true,
  });

  // Categories
  const [categories, setCategories] = useState([]);
  const [catForm, setCatForm] = useState({ name: '', type: 'expense', color: '#4338ca' });

  // Notifications
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadSettingsData = useCallback(async () => {
    setLoading(true);
    try {
      const [s, cats, notifs] = await Promise.all([
        financeApi.getSettings(),
        financeApi.listCategories({ includeArchived: 'true' }),
        financeApi.listNotifications(),
      ]);
      setSettings({
        theme: s.theme,
        currency: s.currency,
        dateFormat: s.date_format,
        openingBalance: s.opening_balance ?? '0.00',
        emailNotifications: s.email_notifications,
        repaymentReminders: s.repayment_reminders,
      });
      setCategories(cats);
      setNotifications(notifs.items);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSettingsData();
  }, [loadSettingsData]);

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    try {
      await financeApi.updateSettings(settings);
      setTheme(settings.theme);
      await refreshUser();
      showToast('Preferences saved');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      await authApi.updateProfile({ fullName });
      await refreshUser();
      showToast('Profile updated');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await authApi.changePassword(passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      showToast('Password changed. Please sign in again.');
      await refreshUser();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await financeApi.createCategory(catForm);
      setCatForm({ name: '', type: 'expense', color: '#4338ca' });
      showToast('Category created');
      loadSettingsData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      const res = await financeApi.deleteCategory(id);
      showToast(res.message);
      loadSettingsData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await financeApi.markNotificationRead(id);
      loadSettingsData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await financeApi.markAllNotificationsRead();
      showToast('All notifications marked as read');
      loadSettingsData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Settings &amp; Administration</h1>
          <p>Manage preferences, categories, profile, security, and notifications.</p>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '1.25rem' }}>
        {[
          { id: 'preferences', label: 'Preferences' },
          { id: 'categories', label: 'Categories' },
          { id: 'account', label: 'Profile & Security' },
          { id: 'notifications', label: 'Notifications' },
        ].map((tab) => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setSearchParams({ tab: tab.id })}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {loading && <StateMessage type="loading" title="Loading settings..." />}

      {!loading && activeTab === 'preferences' && (
        <Card title="Financial & Theme Preferences">
          <form className="form-grid" onSubmit={handleSavePreferences}>
            <div className="form-grid form-grid--2">
              <div className="form-field">
                <label htmlFor="pref-theme">Theme</label>
                <select
                  id="pref-theme"
                  className="form-select"
                  value={settings.theme}
                  onChange={(e) => setSettings({ ...settings, theme: e.target.value })}
                >
                  <option value="system">System Preference</option>
                  <option value="light">Light Mode</option>
                  <option value="dark">Dark Mode</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="pref-currency">Currency</label>
                <select
                  id="pref-currency"
                  className="form-select"
                  value={settings.currency}
                  onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                >
                  <option value="USD">USD</option>
                  <option value="INR">INR</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
              </div>
            </div>

            <div className="form-grid form-grid--2">
              <div className="form-field">
                <label htmlFor="pref-date">Date Format</label>
                <select
                  id="pref-date"
                  className="form-select"
                  value={settings.dateFormat}
                  onChange={(e) => setSettings({ ...settings, dateFormat: e.target.value })}
                >
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="pref-opening">Primary Account Opening Balance</label>
                <input
                  id="pref-opening"
                  type="number"
                  step="0.01"
                  min="0"
                  className="form-input"
                  value={settings.openingBalance}
                  onChange={(e) => setSettings({ ...settings, openingBalance: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Button type="submit">Save Preferences</Button>
            </div>
          </form>
        </Card>
      )}

      {!loading && activeTab === 'categories' && (
        <div className="form-grid">
          <Card title="Create Custom Category">
            <form className="filter-bar" onSubmit={handleCreateCategory}>
              <input
                type="text"
                className="form-input"
                placeholder="Category name"
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                required
              />
              <select
                className="form-select"
                value={catForm.type}
                onChange={(e) => setCatForm({ ...catForm, type: e.target.value })}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <input
                type="color"
                aria-label="Category color"
                value={catForm.color}
                onChange={(e) => setCatForm({ ...catForm, color: e.target.value })}
                style={{ width: '48px', height: '38px', border: 'none', background: 'none' }}
              />
              <Button type="submit">
                <Plus size={16} /> Add Category
              </Button>
            </form>
          </Card>

          <Card title="All Categories">
            <div className="table-wrapper">
              <table className="munsi-table">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Type</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td>
                        <span
                          style={{
                            display: 'inline-block',
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            backgroundColor: cat.color,
                            marginRight: 8,
                          }}
                        />
                        {cat.name}
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>{cat.type}</td>
                      <td>
                        <Badge tone={cat.is_archived ? 'warning' : 'success'}>
                          {cat.is_archived ? 'Archived' : 'Active'}
                        </Badge>
                      </td>
                      <td>
                        {!cat.is_archived && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteCategory(cat.id)}
                          >
                            {cat.is_default ? <Archive size={14} /> : <Trash2 size={14} />}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {!loading && activeTab === 'account' && (
        <div className="dashboard-grid">
          <Card title="Profile">
            <form className="form-grid" onSubmit={handleUpdateProfile}>
              <div className="form-field">
                <label htmlFor="prof-name">Full Name</label>
                <input
                  id="prof-name"
                  type="text"
                  className="form-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="prof-email">Email</label>
                <input
                  id="prof-email"
                  type="email"
                  className="form-input"
                  value={user?.email || ''}
                  disabled
                />
              </div>
              <div>
                <Button type="submit">Update Profile</Button>
              </div>
            </form>
          </Card>

          <Card title="Change Password">
            <form className="form-grid" onSubmit={handleChangePassword}>
              <div className="form-field">
                <label htmlFor="cur-pw">Current Password</label>
                <input
                  id="cur-pw"
                  type="password"
                  className="form-input"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="new-pw">New Password</label>
                <input
                  id="new-pw"
                  type="password"
                  className="form-input"
                  minLength={8}
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                  required
                />
              </div>
              <div>
                <Button type="submit">Change Password</Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {!loading && activeTab === 'notifications' && (
        <Card
          title="Notification Center"
          action={
            notifications.length > 0 && (
              <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
                <Check size={14} /> Mark All Read
              </Button>
            )
          }
        >
          {notifications.length === 0 ? (
            <StateMessage title="No notifications" message="You are all caught up." />
          ) : (
            <div className="table-wrapper">
              <table className="munsi-table">
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Message</th>
                    <th scope="col">Status</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {notifications.map((n) => (
                    <tr key={n.id}>
                      <td>
                        <strong>{n.title}</strong>
                      </td>
                      <td>{n.message}</td>
                      <td>
                        <Badge tone={n.is_read ? 'neutral' : 'primary'}>
                          {n.is_read ? 'Read' : 'Unread'}
                        </Badge>
                      </td>
                      <td>
                        {!n.is_read && (
                          <Button variant="ghost" size="sm" onClick={() => handleMarkRead(n.id)}>
                            Mark Read
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
