import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { financeApi } from '../../services/api/financeApi';
import { getErrorMessage } from '../../services/api/httpClient';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatMoney, statusTone, todayIso } from '../../utils/formatters';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { StateMessage } from '../../components/common/StateMessage';
import './DashboardView.css';

function getPresetRange(preset) {
  const now = new Date();
  const today = todayIso();
  if (preset === 'today') return { startDate: today, endDate: today };
  if (preset === 'week') {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay());
    return { startDate: start.toISOString().slice(0, 10), endDate: today };
  }
  if (preset === 'month') {
    return { startDate: `${today.slice(0, 7)}-01`, endDate: today };
  }
  if (preset === 'year') {
    return { startDate: `${today.slice(0, 4)}-01-01`, endDate: today };
  }
  return { startDate: '', endDate: '' };
}

export function DashboardView() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const dateFormat = user?.date_format || 'YYYY-MM-DD';

  const [preset, setPreset] = useState('month');
  const [customRange, setCustomRange] = useState({ startDate: '', endDate: '' });
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const range = preset === 'custom' ? customRange : getPresetRange(preset);
      const params = {};
      if (range.startDate) params.startDate = range.startDate;
      if (range.endDate) params.endDate = range.endDate;

      const [sumData, anaData] = await Promise.all([
        financeApi.getDashboardSummary(params),
        financeApi.getDashboardAnalytics(params),
      ]);
      setSummary(sumData);
      setAnalytics(anaData);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
    }
  }, [preset, customRange]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <StateMessage type="loading" title="Loading your financial dashboard..." />;
  if (error)
    return (
      <StateMessage type="error" title="Dashboard Error" message={error} onRetry={loadDashboard} />
    );
  if (!summary) return null;

  const { position, spendingSummary, recentTransactions, topCategories, repayments } = summary;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Financial Overview</h1>
          <p>Real-time position across income, expenses, lending, and borrowing.</p>
        </div>

        <div className="date-presets">
          {[
            { id: 'today', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'year', label: 'This Year' },
            { id: 'custom', label: 'Custom' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`preset-btn ${preset === item.id ? 'preset-btn--active' : ''}`}
              onClick={() => setPreset(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {preset === 'custom' && (
        <div className="filter-bar" style={{ marginBottom: '1.25rem' }}>
          <input
            type="date"
            className="form-input"
            aria-label="Start date"
            value={customRange.startDate}
            onChange={(e) => setCustomRange((r) => ({ ...r, startDate: e.target.value }))}
          />
          <input
            type="date"
            className="form-input"
            aria-label="End date"
            value={customRange.endDate}
            onChange={(e) => setCustomRange((r) => ({ ...r, endDate: e.target.value }))}
          />
        </div>
      )}

      {/* 6 Main Financial Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-card__label">Available Balance</span>
          <div className="kpi-card__value kpi-card__value--primary">
            {formatMoney(position.availableBalance, currency)}
          </div>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__label">Total Income</span>
          <div className="kpi-card__value kpi-card__value--success">
            {formatMoney(position.totalIncome, currency)}
          </div>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__label">Total Expenses</span>
          <div className="kpi-card__value kpi-card__value--danger">
            {formatMoney(position.totalExpenses, currency)}
          </div>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__label">Outstanding Lent</span>
          <div className="kpi-card__value kpi-card__value--warning">
            {formatMoney(position.outstandingLent, currency)}
          </div>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__label">Outstanding Borrowed</span>
          <div className="kpi-card__value kpi-card__value--danger">
            {formatMoney(position.outstandingBorrowed, currency)}
          </div>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__label">Net Financial Position</span>
          <div className="kpi-card__value">
            {formatMoney(position.netFinancialPosition, currency)}
          </div>
        </div>
      </div>

      {/* Spending Summaries */}
      <div className="spending-strip">
        <div className="spending-pill">
          <span>Today&apos;s Spending</span>
          <strong>{formatMoney(spendingSummary.today, currency)}</strong>
        </div>
        <div className="spending-pill">
          <span>This Week</span>
          <strong>{formatMoney(spendingSummary.thisWeek, currency)}</strong>
        </div>
        <div className="spending-pill">
          <span>This Month</span>
          <strong>{formatMoney(spendingSummary.thisMonth, currency)}</strong>
        </div>
        <div className="spending-pill">
          <span>This Year</span>
          <strong>{formatMoney(spendingSummary.thisYear, currency)}</strong>
        </div>
      </div>

      {/* Charts */}
      <div className="dashboard-grid">
        <Card title="Income vs Expenses" subtitle="Monthly trend (last 6 months)">
          {analytics?.monthlySeries?.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={analytics.monthlySeries.map((m) => ({
                  month: m.month,
                  Income: Number(m.income),
                  Expenses: Number(m.expenses),
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={12} />
                <YAxis stroke="var(--text-muted)" fontSize={12} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Income" fill="#16a34a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <StateMessage
              title="No chart data yet"
              message="Add income or expenses to view trends."
            />
          )}
        </Card>

        <Card title="Category-wise Expenses" subtitle="Breakdown for selected period">
          {analytics?.categoryBreakdown?.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={analytics.categoryBreakdown.map((c) => ({
                    name: c.category_name,
                    value: Number(c.total_amount),
                    color: c.color || '#4338ca',
                  }))}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={90}
                  label
                >
                  {analytics.categoryBreakdown.map((entry, idx) => (
                    <Cell key={entry.category_id || idx} fill={entry.color || '#4338ca'} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <StateMessage
              title="No expense breakdown"
              message="Expenses will appear here by category."
            />
          )}
        </Card>
      </div>

      {/* Recent Transactions & Repayments */}
      <div className="dashboard-grid">
        <Card title="Recent Transactions">
          {recentTransactions.length === 0 ? (
            <StateMessage
              title="No transactions yet"
              message="Record your first expense or income."
            />
          ) : (
            <div className="table-wrapper">
              <table className="munsi-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Description</th>
                    <th scope="col">Type</th>
                    <th scope="col">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTransactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>{formatDate(tx.transaction_date, dateFormat)}</td>
                      <td>{tx.description || tx.category_name || tx.source || '—'}</td>
                      <td>
                        <Badge tone={tx.type === 'income' ? 'success' : 'neutral'}>
                          {tx.type.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td>{formatMoney(tx.amount, tx.currency || currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card
          title="Repayment Reminders"
          subtitle={`${repayments.overdue.length} overdue · ${repayments.pending.length} pending`}
        >
          {repayments.pending.length === 0 ? (
            <StateMessage
              title="All clear"
              message="No pending or overdue lending/borrowing repayments."
            />
          ) : (
            <div className="table-wrapper">
              <table className="munsi-table">
                <thead>
                  <tr>
                    <th scope="col">Party</th>
                    <th scope="col">Kind</th>
                    <th scope="col">Due Date</th>
                    <th scope="col">Remaining</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {repayments.pending.slice(0, 6).map((item) => (
                    <tr key={item.id}>
                      <td>{item.party_name}</td>
                      <td style={{ textTransform: 'capitalize' }}>{item.kind}</td>
                      <td>{formatDate(item.expected_repayment_date, dateFormat)}</td>
                      <td>{formatMoney(item.remaining_amount, item.currency || currency)}</td>
                      <td>
                        <Badge tone={statusTone(item.status)}>
                          {item.status.replace('_', ' ')}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card title="Top Spending Categories">
        {topCategories.length === 0 ? (
          <StateMessage title="No category spending yet" />
        ) : (
          <div className="spending-strip" style={{ marginBottom: 0 }}>
            {topCategories.map((cat) => (
              <div key={cat.category_id} className="spending-pill">
                <span>{cat.category_name}</span>
                <strong>{formatMoney(cat.total_amount, currency)}</strong>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
