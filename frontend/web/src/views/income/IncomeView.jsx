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
  source: '',
  categoryId: '',
  transactionDate: todayIso(),
  paymentMethod: 'bank_transfer',
  description: '',
  notes: '',
};

export function IncomeView() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const currency = user?.currency || 'USD';
  const dateFormat = user?.date_format || 'YYYY-MM-DD';

  const [incomeList, setIncomeList] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({ source: '', startDate: '', endDate: '', page: 1 });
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
      const [incRes, catRes] = await Promise.all([
        financeApi.listIncome(cleanFilters),
        financeApi.listCategories({ type: 'income' }),
      ]);
      setIncomeList(incRes.items);
      setPagination(incRes.pagination);
      setCategories(catRes);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load income records'));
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
      source: item.source || '',
      categoryId: item.category_id || '',
      transactionDate: String(item.transaction_date).slice(0, 10),
      paymentMethod: item.payment_method || 'bank_transfer',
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
        await financeApi.updateIncome(editing.id, form);
        showToast('Income updated');
      } else {
        await financeApi.createIncome(form);
        showToast('Income added');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not save income'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await financeApi.deleteIncome(deleteTarget.id);
      showToast('Income deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not delete income'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Earn — Income</h1>
          <p>Record salary, business, freelancing, and investment income.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus size={16} /> Add Income
        </Button>
      </div>

      <Card>
        <div className="filter-bar">
          <input
            type="search"
            className="form-input"
            placeholder="Filter by source..."
            value={filters.source}
            onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value, page: 1 }))}
          />
          <input
            type="date"
            className="form-input"
            aria-label="Start date"
            value={filters.startDate}
            onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value, page: 1 }))}
          />
          <input
            type="date"
            className="form-input"
            aria-label="End date"
            value={filters.endDate}
            onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value, page: 1 }))}
          />
        </div>

        {loading ? (
          <StateMessage type="loading" title="Loading income..." />
        ) : error ? (
          <StateMessage type="error" title="Error" message={error} onRetry={loadData} />
        ) : incomeList.length === 0 ? (
          <StateMessage
            title="No income records found"
            message="Add an income record to get started."
          />
        ) : (
          <>
            <div className="table-wrapper">
              <table className="munsi-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Source</th>
                    <th scope="col">Category</th>
                    <th scope="col">Method</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {incomeList.map((item) => (
                    <tr key={item.id}>
                      <td>{formatDate(item.transaction_date, dateFormat)}</td>
                      <td>{item.source || '—'}</td>
                      <td>{item.category_name || '—'}</td>
                      <td style={{ textTransform: 'capitalize' }}>
                        {item.payment_method?.replace('_', ' ')}
                      </td>
                      <td style={{ color: 'var(--color-success)', fontWeight: 700 }}>
                        {formatMoney(item.amount, item.currency || currency)}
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
        title={editing ? 'Edit Income' : 'Add Income'}
      >
        <form className="form-grid" onSubmit={handleSave}>
          <div className="form-grid form-grid--2">
            <div className="form-field">
              <label htmlFor="inc-amount">Amount</label>
              <input
                id="inc-amount"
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
              <label htmlFor="inc-date">Date</label>
              <input
                id="inc-date"
                type="date"
                className="form-input"
                value={form.transactionDate}
                onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="inc-source">Source</label>
            <input
              id="inc-source"
              type="text"
              className="form-input"
              placeholder="e.g., Employer, Client, Dividend"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              required
            />
          </div>

          <div className="form-grid form-grid--2">
            <div className="form-field">
              <label htmlFor="inc-cat">Category</label>
              <select
                id="inc-cat"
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
              <label htmlFor="inc-method">Payment Method</label>
              <select
                id="inc-method"
                className="form-select"
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              >
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="upi">UPI / Wallet</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="inc-desc">Description</label>
            <input
              id="inc-desc"
              type="text"
              className="form-input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Update Income' : 'Save Income'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Income"
        message="Are you sure you want to delete this income record?"
        confirmLabel="Delete"
        loading={saving}
      />
    </div>
  );
}
