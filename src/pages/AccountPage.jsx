import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import StatusChip from '../components/ui/StatusChip';
import { User, KeyRound, CheckCircle, AlertCircle, Shield } from 'lucide-react';

export default function AccountPage() {
  const { user, changePassword } = useAuth();
  const { logActivity } = useData();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from your current password.');
      return;
    }

    setSaving(true);
    const res = await changePassword(currentPassword, newPassword);
    setSaving(false);

    if (!res.success) {
      setError(res.error || 'Failed to update password.');
      return;
    }

    logActivity('Password Changed', `Updated account password for ${user?.email}`);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSuccessMsg('Your password has been updated successfully.');
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="pos-title text-2xl" style={{ margin: 0 }}>My Account</h1>
          <p className="text-sm text-muted font-bold" style={{ margin: '0.2rem 0 0 0' }}>
            Account Profile & Password Security
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Account Details */}
        <Card tape="blue">
          <div className="flex items-center gap-2 mb-4">
            <User size={20} />
            <h2 className="pos-title text-lg" style={{ margin: 0 }}>Account Information</h2>
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <div className="text-xs text-muted font-bold">Full Name</div>
              <div className="font-bold text-base">{user?.full_name || '—'}</div>
            </div>

            <div>
              <div className="text-xs text-muted font-bold">Email Address</div>
              <div className="font-bold text-base">{user?.email || '—'}</div>
            </div>

            <div>
              <div className="text-xs text-muted font-bold mb-1">Assigned Role</div>
              <StatusChip
                status={user?.role === 'Admin' ? 'completed' : user?.role === 'Cashier' ? 'new' : 'pending'}
                label={user?.role || 'Staff'}
              />
            </div>

            <div
              className="p-3 mt-2 text-xs font-bold"
              style={{
                background: 'var(--butter-soft)',
                border: '2px solid var(--ink)',
                borderRadius: '12px'
              }}
            >
              <div className="flex items-center gap-1 mb-1">
                <Shield size={14} />
                <span>Access Scope</span>
              </div>
              <span className="text-muted">
                {user?.role === 'Admin'
                  ? 'Full Access: POS, Inventory, Purchases, Expenses, Financials, Staff & Settings.'
                  : user?.role === 'Cashier'
                  ? 'POS Terminal, Customer Walk-in Sales & Receipts.'
                  : 'Inventory Counting, Variant Inspection & Receiving.'}
              </span>
            </div>
          </div>
        </Card>

        {/* Change Password */}
        <Card tape="pink">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound size={20} />
            <h2 className="pos-title text-lg" style={{ margin: 0 }}>Change Password</h2>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 p-2 mb-3 text-xs font-bold"
              style={{
                background: 'var(--coral)',
                border: '2px solid var(--ink)',
                borderRadius: '10px'
              }}
            >
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-center gap-2 p-2 mb-3 text-xs font-bold"
              style={{
                background: 'var(--mint)',
                border: '2px solid var(--ink)',
                borderRadius: '10px'
              }}
            >
              <CheckCircle size={16} />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <Input
              label="Current Password"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
            />

            <Input
              label="New Password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
            />

            <Input
              label="Confirm New Password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full mt-2"
              disabled={saving}
            >
              <KeyRound size={16} />
              <span>{saving ? 'Updating Password...' : 'Update Password'}</span>
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
