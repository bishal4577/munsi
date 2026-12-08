import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { financeApi } from '../../services/api/financeApi';
import { getErrorMessage } from '../../services/api/httpClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatMoney, todayIso } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Pagination } from '../../components/common/Pagination';
import { StateMessage } from '../../components/common/StateMessage';

const INITIAL_FORM = {
  amount: '',
  categoryId: '',
  transactionDate: todayIso(),
  paymentMethod: 'cash',
  description: '',
  notes: '',
};

export function ExpensesView() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const currency = user?.currency || 'USD';
  const dateFormat = user?.date_format || 'YYYY-MM-DD';

  const [expenses, setExpenses] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    categoryId: '',
    paymentMethod: '',
    startDate: '',
    endDate: '',
    page: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const cleanFilters = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== null)
      );
      const [expRes, catRes] = await Promise.all([
        financeApi.listExpenses(cleanFilters),
        financeApi.listCategories({ type: 'expense' }),
      ]);
      setExpenses(expRes.items);
      setPagination(expRes.pagination);
      setCategories(catRes);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load expenses'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...INITIAL_FORM, categoryId: categories[0]?.id || '', transactionDate: todayIso() });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      amount: item.amount,
      categoryId: item.category_id || '',
      transactionDate: String(item.transaction_date).slice(0, 10),
      paymentMethod: item.payment_method || 'cash',
      description: item.description || '',
      notes: item.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await financeApi.updateExpense(editing.id, form);
        showToast('Expense updated');
      } else {
        await financeApi.createExpense(form);
        showToast('Expense added');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not save expense'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await financeApi.deleteExpense(deleteTarget.id);
      showToast('Expense deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not delete expense'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Spend — Expenses</h1>
          <p>Track, filter, and manage your everyday spending.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus size={16} /> Add Expense
        </Button>
      </div>

      <Card>
        <div className="filter-bar">
          <input
            type="search"
            className="form-input"
            placeholder="Search description or notes..."
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
          />
          <select
            className="form-select"
            value={filters.categoryId}
            onChange={(e) => setFilters((f) => ({ ...f, categoryId: e.target.value, page: 1 }))}
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <select
            className="form-select"
            value={filters.paymentMethod}
            onChange={(e) => setFilters((f) => ({ ...f, paymentMethod: e.target.value, page: 1 }))}
          >
            <option value="">All Payment Methods</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="upi">UPI / Wallet</option>
          </select>
          <input
            type="date"
            className="form-input"
            aria-label="Filter start date"
            value={filters.startDate}
            onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value, page: 1 }))}
          />
          <input
            type="date"
            className="form-input"
            aria-label="Filter end date"
            value={filters.endDate}
            onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value, page: 1 }))}
          />
        </div>

        {loading ? (
          <StateMessage type="loading" title="Loading expenses..." />
        ) : error ? (
          <StateMessage type="error" title="Error" message={error} onRetry={loadData} />
        ) : expenses.length === 0 ? (
          <StateMessage title="No expenses found" message="Add a new expense or adjust filters." />
        ) : (
          <>
            <div className="table-wrapper">
              <table className="munsi-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Category</th>
                    <th scope="col">Description</th>
                    <th scope="col">Method</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((item) => (
                    <tr key={item.id}>
                      <td>{formatDate(item.transaction_date, dateFormat)}</td>
                      <td>{item.category_name || '—'}</td>
                      <td>{item.description || '—'}</td>
                      <td style={{ textTransform: 'capitalize' }}>
                        {item.payment_method?.replace('_', ' ')}
                      </td>
                      <td>
                        <strong>{formatMoney(item.amount, item.currency || currency)}</strong>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                            <Pencil size={14} />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(item)}>
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              pagination={pagination}
              onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
            />
          </>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Expense' : 'Add Expense'}
      >
        <form className="form-grid" onSubmit={handleSave}>
          <div className="form-grid form-grid--2">
            <div className="form-field">
              <label htmlFor="exp-amount">Amount</label>
              <input
                id="exp-amount"
                type="number"
                step="0.01"
                min="0.01"
                className="form-input"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="exp-date">Date</label>
              <input
                id="exp-date"
                type="date"
                className="form-input"
                value={form.transactionDate}
                onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-grid form-grid--2">
            <div className="form-field">
              <label htmlFor="exp-cat">Category</label>
              <select
                id="exp-cat"
                className="form-select"
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="exp-method">Payment Method</label>
              <select
                id="exp-method"
                className="form-select"
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI / Wallet</option>
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="exp-desc">Description</label>
            <input
              id="exp-desc"
              type="text"
              className="form-input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label htmlFor="exp-notes">Notes</label>
            <textarea
              id="exp-notes"
              rows={2}
              className="form-textarea"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Update Expense' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Expense"
        message="Are you sure you want to delete this expense record? Your available balance will be updated."
        confirmLabel="Delete"
        loading={saving}
      />
    </div>
  );
}
