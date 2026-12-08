import { useCallback, useEffect, useState } from 'react';
import { Plus, History, CheckSquare } from 'lucide-react';
import { getErrorMessage } from '../../services/api/httpClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatMoney, todayIso } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Modal } from '../../components/common/Modal';
import { Badge, statusTone } from '../../components/common/Badge';
import { Pagination } from '../../components/common/Pagination';
import { StateMessage } from '../../components/common/StateMessage';

export function DebtLedgerView({
  title,
  subtitle,
  partyLabel,
  createButtonLabel,
  listFn,
  getFn,
  createFn,
  addRepaymentFn,
  partyField,
  contactField,
  dateField,
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const currency = user?.currency || 'USD';
  const dateFormat = user?.date_format || 'YYYY-MM-DD';

  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [filters, setFilters] = useState({ status: '', search: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    partyName: '',
    partyContact: '',
    amount: '',
    recordDate: todayIso(),
    expectedRepaymentDate: '',
    paymentMethod: 'cash',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const [repayTarget, setRepayTarget] = useState(null);
  const [repayForm, setRepayForm] = useState({
    amount: '',
    repaymentDate: todayIso(),
    paymentMethod: 'cash',
    notes: '',
  });

  const [historyData, setHistoryData] = useState(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const clean = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== null)
      );
      const res = await listFn(clean);
      setRecords(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load records'));
    } finally {
      setLoading(false);
    }
  }, [filters, listFn]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createFn({
        [partyField]: createForm.partyName,
        [contactField]: createForm.partyContact,
        amount: createForm.amount,
        [dateField]: createForm.recordDate,
        expectedRepaymentDate: createForm.expectedRepaymentDate || null,
        paymentMethod: createForm.paymentMethod,
        notes: createForm.notes,
      });
      showToast('Record saved');
      setCreateOpen(false);
      setCreateForm({
        partyName: '',
        partyContact: '',
        amount: '',
        recordDate: todayIso(),
        expectedRepaymentDate: '',
        paymentMethod: 'cash',
        notes: '',
      });
      loadRecords();
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not save record'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openRepay = (item) => {
    setRepayTarget(item);
    setRepayForm({
      amount: item.remaining_amount,
      repaymentDate: todayIso(),
      paymentMethod: 'cash',
      notes: '',
    });
  };

  const handleRepay = async (e) => {
    e.preventDefault();
    if (!repayTarget) return;
    setSaving(true);
    try {
      const idempotencyKey = `${repayTarget.id}-${Date.now()}`;
      await addRepaymentFn(repayTarget.id, repayForm, idempotencyKey);
      showToast('Repayment recorded');
      setRepayTarget(null);
      loadRecords();
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not record repayment'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (item) => {
    try {
      const data = await getFn(item.id);
      setHistoryData(data);
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not load repayment history'), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus size={16} /> {createButtonLabel}
        </Button>
      </div>

      <Card>
        <div className="filter-bar">
          <input
            type="search"
            className="form-input"
            placeholder={`Search ${partyLabel.toLowerCase()}...`}
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
          />
          <select
            className="form-select"
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
          </select>
        </div>

        {loading ? (
          <StateMessage type="loading" title="Loading records..." />
        ) : error ? (
          <StateMessage type="error" title="Error" message={error} onRetry={loadRecords} />
        ) : records.length === 0 ? (
          <StateMessage title="No records found" message="Create a record to start tracking." />
        ) : (
          <>
            <div className="table-wrapper">
              <table className="munsi-table">
                <thead>
                  <tr>
                    <th scope="col">{partyLabel}</th>
                    <th scope="col">Date</th>
                    <th scope="col">Due Date</th>
                    <th scope="col">Original</th>
                    <th scope="col">Remaining</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>
                          {item[partyField === 'borrowerName' ? 'borrower_name' : 'lender_name']}
                        </strong>
                      </td>
                      <td>
                        {formatDate(
                          item[dateField === 'lendingDate' ? 'lending_date' : 'borrowing_date'],
                          dateFormat
                        )}
                      </td>
                      <td>{formatDate(item.expected_repayment_date, dateFormat)}</td>
                      <td>{formatMoney(item.original_amount, item.currency || currency)}</td>
                      <td>
                        <strong>
                          {formatMoney(item.remaining_amount, item.currency || currency)}
                        </strong>
                      </td>
                      <td>
                        <Badge tone={statusTone(item.status)}>
                          {item.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          {Number(item.remaining_amount) > 0 && (
                            <Button variant="secondary" size="sm" onClick={() => openRepay(item)}>
                              <CheckSquare size={14} /> Repay
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => openHistory(item)}>
                            <History size={14} /> History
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={createButtonLabel}>
        <form className="form-grid" onSubmit={handleCreate}>
          <div className="form-grid form-grid--2">
            <div className="form-field">
              <label htmlFor="debt-party">{partyLabel} Name</label>
              <input
                id="debt-party"
                type="text"
                className="form-input"
                value={createForm.partyName}
                onChange={(e) => setCreateForm({ ...createForm, partyName: e.target.value })}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="debt-contact">Contact (Phone / Email)</label>
              <input
                id="debt-contact"
                type="text"
                className="form-input"
                value={createForm.partyContact}
                onChange={(e) => setCreateForm({ ...createForm, partyContact: e.target.value })}
              />
            </div>
          </div>

          <div className="form-grid form-grid--2">
            <div className="form-field">
              <label htmlFor="debt-amount">Amount</label>
              <input
                id="debt-amount"
                type="number"
                step="0.01"
                min="0.01"
                className="form-input"
                value={createForm.amount}
                onChange={(e) => setCreateForm({ ...createForm, amount: e.target.value })}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="debt-date">Date</label>
              <input
                id="debt-date"
                type="date"
                className="form-input"
                value={createForm.recordDate}
                onChange={(e) => setCreateForm({ ...createForm, recordDate: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-grid form-grid--2">
            <div className="form-field">
              <label htmlFor="debt-due">Expected Repayment Date</label>
              <input
                id="debt-due"
                type="date"
                className="form-input"
                value={createForm.expectedRepaymentDate}
                onChange={(e) =>
                  setCreateForm({ ...createForm, expectedRepaymentDate: e.target.value })
                }
              />
            </div>
            <div className="form-field">
              <label htmlFor="debt-method">Payment Method</label>
              <select
                id="debt-method"
                className="form-select"
                value={createForm.paymentMethod}
                onChange={(e) => setCreateForm({ ...createForm, paymentMethod: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI / Wallet</option>
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="debt-notes">Notes</label>
            <textarea
              id="debt-notes"
              rows={2}
              className="form-textarea"
              value={createForm.notes}
              onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Record
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(repayTarget)}
        onClose={() => setRepayTarget(null)}
        title="Record Repayment"
      >
        {repayTarget && (
          <form className="form-grid" onSubmit={handleRepay}>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Remaining balance:{' '}
              <strong>{formatMoney(repayTarget.remaining_amount, currency)}</strong>
            </p>
            <div className="form-grid form-grid--2">
              <div className="form-field">
                <label htmlFor="repay-amount">Repayment Amount</label>
                <input
                  id="repay-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={repayTarget.remaining_amount}
                  className="form-input"
                  value={repayForm.amount}
                  onChange={(e) => setRepayForm({ ...repayForm, amount: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="repay-date">Repayment Date</label>
                <input
                  id="repay-date"
                  type="date"
                  className="form-input"
                  value={repayForm.repaymentDate}
                  onChange={(e) => setRepayForm({ ...repayForm, repaymentDate: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="repay-notes">Notes</label>
              <input
                id="repay-notes"
                type="text"
                className="form-input"
                value={repayForm.notes}
                onChange={(e) => setRepayForm({ ...repayForm, notes: e.target.value })}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <Button variant="secondary" onClick={() => setRepayTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Confirm Repayment
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(historyData)}
        onClose={() => setHistoryData(null)}
        title="Repayment History"
      >
        {historyData && (
          <div>
            {historyData.repayments.length === 0 ? (
              <StateMessage
                title="No repayments yet"
                message="Repayments will appear here once recorded."
              />
            ) : (
              <div className="table-wrapper">
                <table className="munsi-table">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Amount</th>
                      <th scope="col">Method</th>
                      <th scope="col">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyData.repayments.map((rep) => (
                      <tr key={rep.id}>
                        <td>{formatDate(rep.repayment_date, dateFormat)}</td>
                        <td>{formatMoney(rep.amount, currency)}</td>
                        <td style={{ textTransform: 'capitalize' }}>
                          {rep.payment_method?.replace('_', ' ')}
                        </td>
                        <td>{rep.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
