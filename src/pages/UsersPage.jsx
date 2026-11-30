import React, { useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Input, Select } from '../components/ui/Input';
import StatusChip from '../components/ui/StatusChip';
import DataTable from '../components/shared/DataTable';
import { Plus, Shield, User, Key, CheckCircle, AlertCircle } from 'lucide-react';

const INITIAL_FORM = {
  full_name: '',
  email: '',
  role: '',
  password: '',
  confirm_password: ''
};

export default function UsersPage() {
  const { user, createStaffAccount } = useAuth();
  const { data, updateSettings, logActivity } = useData();

  const users = useMemo(() => {
    const saved = Array.isArray(data.settings?.staff_users) ? data.settings.staff_users : [];
    if (!user?.email) return saved;
    const hasCurrentUser = saved.some(
      (entry) => entry.email?.toLowerCase() === user.email.toLowerCase()
    );
    if (hasCurrentUser) return saved;
    return [
      {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        status: 'Active'
      },
      ...saved
    ];
  }, [data.settings?.staff_users, user]);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);

  const openAddModal = () => {
    setForm(INITIAL_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.role) {
      setFormError('Select a role for this staff account.');
      return;
    }
    if (form.password.length < 6) {
      setFormError('Password must be at least 6 characters long.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setFormError('Passwords do not match.');
      return;
    }

    const emailLower = form.email.trim().toLowerCase();
    if (users.some((u) => u.email?.toLowerCase() === emailLower)) {
      setFormError('A staff account with this email already exists in the directory.');
      return;
    }

    setSubmitting(true);
    const res = await createStaffAccount({
      full_name: form.full_name,
      email: form.email,
      password: form.password,
      role: form.role
    });
    setSubmitting(false);

    if (!res.success) {
      setFormError(res.error || 'Could not create staff account.');
      return;
    }

    const nextUsers = [...users, res.user];
    updateSettings({ staff_users: nextUsers });
    logActivity('Staff Account Created', `Created ${res.user.role} account for ${res.user.email}`);

    setModalOpen(false);
    setForm(INITIAL_FORM);
    setNotice({
      type: 'success',
      message: res.needsConfirmation
        ? `Account created for ${res.user.email}. If email confirmation is enabled in Supabase, they must confirm their email before signing in.`
        : `Account created for ${res.user.email}. They can now sign in with their email and password.`
    });
  };

  const columns = [
    {
      header: 'Staff Member',
      render: (r) => (
        <div>
          <div className="font-bold text-sm">{r.full_name}</div>
          <div className="text-xs text-muted">{r.email}</div>
        </div>
      )
    },
    {
      header: 'Assigned Role',
      align: 'center',
      render: (r) => (
        <StatusChip
          status={r.role === 'Admin' ? 'completed' : r.role === 'Cashier' ? 'new' : 'pending'}
          label={r.role}
        />
      )
    },
    {
      header: 'Permissions Scope',
      render: (r) => (
        <span className="text-xs font-bold text-muted">
          {r.role === 'Admin' ? 'Full Access: POS, Inventory, Purchases, Expenses, Financials & Reports' :
           r.role === 'Cashier' ? 'POS Terminal, Customer Walk-in Sales & Receipts only' :
           'Inventory Counting, Variant Inspection & Receiving only'}
        </span>
      )
    },
    {
      header: 'Status',
      align: 'center',
      render: (r) => (
        <StatusChip
          status={r.status === 'Pending Confirmation' ? 'pending' : 'completed'}
          label={r.status || 'Active'}
        />
      )
    }
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="pos-title text-2xl" style={{ margin: 0 }}>Staff & Access Control</h1>
          <p className="text-sm text-muted font-bold" style={{ margin: '0.2rem 0 0 0' }}>
            System Users, Role-Based Access Guards & Authorization
          </p>
        </div>
        <Button variant="primary" onClick={openAddModal}>
          <Plus size={18} />
          <span>Add Staff Account</span>
        </Button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 p-3 mb-4 text-sm font-bold"
          style={{
            background: notice.type === 'success' ? 'var(--mint)' : 'var(--coral)',
            border: '2px solid var(--ink)',
            borderRadius: '12px'
          }}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            <span>{notice.message}</span>
          </div>
          <Button size="sm" onClick={() => setNotice(null)}>Dismiss</Button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card tape="blue">
          <div className="flex items-center gap-2 mb-1">
            <Shield size={18} />
            <span className="font-bold text-sm">ADMINISTRATOR</span>
          </div>
          <p className="text-xs text-muted font-bold">
            Full management of stock purchases, operating expenses, capital tracking, voiding, and permanent deletion.
          </p>
        </Card>

        <Card tape="pink">
          <div className="flex items-center gap-2 mb-1">
            <User size={18} />
            <span className="font-bold text-sm">CASHIER</span>
          </div>
          <p className="text-xs text-muted font-bold">
            Counter sales checkout, scanning footwear variants, issuing thermal receipts and receiving payments.
          </p>
        </Card>

        <Card variant="butter">
          <div className="flex items-center gap-2 mb-1">
            <Key size={18} />
            <span className="font-bold text-sm">STAFF / WAREHOUSE</span>
          </div>
          <p className="text-xs text-muted font-bold">
            Viewing inventory levels, restocking assistance, and packaging customer orders.
          </p>
        </Card>
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={users}
          searchKey="full_name"
          searchPlaceholder="Search staff by name or email..."
          exportFileName="Jewels_Users_Directory"
          exportSheetName="Users"
        />
      </Card>

      {/* Add Staff Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title="Add Staff User"
        tape="pink"
      >
        <form onSubmit={handleAddUser}>
          {formError && (
            <div
              role="alert"
              style={{
                background: 'var(--coral)',
                color: 'var(--ink)',
                border: '2px solid var(--ink)',
                borderRadius: '12px',
                padding: '0.6rem',
                marginBottom: '1rem',
                fontWeight: 800,
                fontSize: '0.85rem'
              }}
            >
              {formError}
            </div>
          )}

          <Input
            label="Staff Full Name"
            required
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            placeholder="e.g. Maria Cashier"
          />

          <Input
            label="Email Address"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="staff@jewelssandals.ph"
          />

          <Select
            label="System Role"
            required
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="" disabled>Select a role</option>
            <option value="Cashier">Cashier</option>
            <option value="Staff">Warehouse Staff</option>
            <option value="Admin">Administrator (Owner)</option>
          </Select>

          <Input
            label="Initial Password"
            type="password"
            required
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="At least 6 characters"
          />

          <Input
            label="Confirm Password"
            type="password"
            required
            minLength={6}
            value={form.confirm_password}
            onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
            placeholder="Re-enter password"
          />

          <div className="flex justify-end gap-2 mt-4">
            <Button type="button" onClick={() => setModalOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Creating Account...' : 'Create Staff User'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
