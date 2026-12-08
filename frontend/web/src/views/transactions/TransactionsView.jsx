import { useCallback, useEffect, useState } from 'react';
import { financeApi } from '../../services/api/financeApi';
import { getErrorMessage } from '../../services/api/httpClient';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatMoney } from '../../utils/formatters';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Pagination } from '../../components/common/Pagination';
import { StateMessage } from '../../components/common/StateMessage';

export function TransactionsView() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const dateFormat = user?.date_format || 'YYYY-MM-DD';

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    type: '',
    startDate: '',
    endDate: '',
    sortBy: 'date',
    sortOrder: 'desc',
    page: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const clean = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== null)
      );
      const res = await financeApi.listTransactions(clean);
      setItems(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load transactions'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Unified Transactions</h1>
          <p>Centralized ledger across income, expenses, lending, borrowing, and repayments.</p>
        </div>
      </div>

      <Card>
        <div className="filter-bar">
          <input
            type="search"
            className="form-input"
            placeholder="Search description, source, or category..."
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
          />
          <select
            className="form-select"
            value={filters.type}
            onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value, page: 1 }))}
          >
            <option value="">All Types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
            <option value="lending">Lending</option>
            <option value="borrowing">Borrowing</option>
            <option value="lending_repayment">Lending Repayment</option>
            <option value="borrowing_repayment">Borrowing Repayment</option>
          </select>
          <input
            type="date"
            className="form-input"
            value={filters.startDate}
            onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value, page: 1 }))}
          />
          <input
            type="date"
            className="form-input"
            value={filters.endDate}
            onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value, page: 1 }))}
          />
          <select
            className="form-select"
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(':');
              setFilters((f) => ({ ...f, sortBy, sortOrder, page: 1 }));
            }}
          >
            <option value="date:desc">Newest First</option>
            <option value="date:asc">Oldest First</option>
            <option value="amount:desc">Highest Amount</option>
            <option value="amount:asc">Lowest Amount</option>
          </select>
        </div>

        {loading ? (
          <StateMessage type="loading" title="Loading transactions..." />
        ) : error ? (
          <StateMessage type="error" title="Error" message={error} onRetry={loadTransactions} />
        ) : items.length === 0 ? (
          <StateMessage title="No transactions found" />
        ) : (
          <>
            <div className="table-wrapper">
              <table className="munsi-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Type</th>
                    <th scope="col">Category / Party</th>
                    <th scope="col">Description</th>
                    <th scope="col">Method</th>
                    <th scope="col">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((tx) => (
                    <tr key={tx.id}>
                      <td>{formatDate(tx.transaction_date, dateFormat)}</td>
                      <td>
                        <Badge
                          tone={
                            tx.type === 'income' || tx.type === 'lending_repayment'
                              ? 'success'
                              : tx.type === 'expense'
                                ? 'danger'
                                : 'primary'
                          }
                        >
                          {tx.type.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td>{tx.category_name || tx.source || '—'}</td>
                      <td>{tx.description || '—'}</td>
                      <td style={{ textTransform: 'capitalize' }}>
                        {tx.payment_method?.replace('_', ' ')}
                      </td>
                      <td>
                        <strong>{formatMoney(tx.amount, tx.currency || currency)}</strong>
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
    </div>
  );
}
