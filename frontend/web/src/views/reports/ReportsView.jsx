import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { financeApi } from '../../services/api/financeApi';
import { getErrorMessage } from '../../services/api/httpClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatMoney } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { StateMessage } from '../../components/common/StateMessage';

export function ReportsView() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const currency = user?.currency || 'USD';

  const [tab, setTab] = useState('financial-summary');
  const [range, setRange] = useState({ startDate: '', endDate: '' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (range.startDate) params.startDate = range.startDate;
      if (range.endDate) params.endDate = range.endDate;

      if (tab === 'expenses') {
        setData(await financeApi.getExpenseReport(params));
      } else if (tab === 'income') {
        setData(await financeApi.getIncomeReport(params));
      } else {
        setData(await financeApi.getFinancialSummaryReport(params));
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load report'));
    } finally {
      setLoading(false);
    }
  }, [tab, range]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleDownload = async (format) => {
    try {
      const params = { format };
      if (range.startDate) params.startDate = range.startDate;
      if (range.endDate) params.endDate = range.endDate;

      const blob = await financeApi.downloadReportBlob(tab, params);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `munsi-${tab}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Exported ${format.toUpperCase()} report`);
    } catch (err) {
      showToast(getErrorMessage(err, 'Export failed'), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Reports &amp; Analytics</h1>
          <p>Generate financial summaries and export reports as CSV or PDF.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button variant="secondary" onClick={() => handleDownload('csv')}>
            <Download size={16} /> Export CSV
          </Button>
          <Button onClick={() => handleDownload('pdf')}>
            <Download size={16} /> Export PDF
          </Button>
        </div>
      </div>

      <Card>
        <div className="filter-bar" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {[
              { id: 'financial-summary', label: 'Financial Summary' },
              { id: 'expenses', label: 'Expense Report' },
              { id: 'income', label: 'Income Report' },
            ].map((item) => (
              <Button
                key={item.id}
                variant={tab === item.id ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="date"
              className="form-input"
              aria-label="Report start date"
              value={range.startDate}
              onChange={(e) => setRange((r) => ({ ...r, startDate: e.target.value }))}
            />
            <input
              type="date"
              className="form-input"
              aria-label="Report end date"
              value={range.endDate}
              onChange={(e) => setRange((r) => ({ ...r, endDate: e.target.value }))}
            />
          </div>
        </div>

        {loading ? (
          <StateMessage type="loading" title="Generating report..." />
        ) : error ? (
          <StateMessage type="error" title="Error" message={error} onRetry={loadReport} />
        ) : !data ? null : tab === 'financial-summary' ? (
          <div className="table-wrapper">
            <table className="munsi-table">
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Opening Balance</td>
                  <td>{formatMoney(data.position.openingBalance, currency)}</td>
                </tr>
                <tr>
                  <td>Total Income</td>
                  <td>{formatMoney(data.position.totalIncome, currency)}</td>
                </tr>
                <tr>
                  <td>Total Expenses</td>
                  <td>{formatMoney(data.position.totalExpenses, currency)}</td>
                </tr>
                <tr>
                  <td>Outstanding Receivables (Money Lent)</td>
                  <td>{formatMoney(data.outstandingReceivables, currency)}</td>
                </tr>
                <tr>
                  <td>Outstanding Liabilities (Money Borrowed)</td>
                  <td>{formatMoney(data.outstandingLiabilities, currency)}</td>
                </tr>
                <tr>
                  <td>
                    <strong>Available Balance</strong>
                  </td>
                  <td>
                    <strong>{formatMoney(data.position.availableBalance, currency)}</strong>
                  </td>
                </tr>
                <tr>
                  <td>
                    <strong>Net Financial Position</strong>
                  </td>
                  <td>
                    <strong>{formatMoney(data.position.netFinancialPosition, currency)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div>
            <p style={{ marginBottom: '1rem', fontWeight: 600 }}>
              Total: {formatMoney(data.totalExpenses ?? data.totalIncome, currency)} ({data.count}{' '}
              records)
            </p>
            {data.byCategory?.length > 0 ? (
              <div className="table-wrapper">
                <table className="munsi-table">
                  <thead>
                    <tr>
                      <th scope="col">Category</th>
                      <th scope="col">Transactions</th>
                      <th scope="col">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byCategory.map((row) => (
                      <tr key={row.category_name}>
                        <td>{row.category_name}</td>
                        <td>{row.count}</td>
                        <td>
                          <strong>{formatMoney(row.total_amount, currency)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <StateMessage title="No records in this date range" />
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
