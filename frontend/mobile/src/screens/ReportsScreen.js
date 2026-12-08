import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { Card, List, Text } from 'react-native-paper';
import { mobileApi } from '../services/financeApi';
import { getErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/formatters';
import { ScreenState } from '../components/ScreenState';

export function ReportsScreen() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [summary, setSummary] = useState(null);
  const [expenses, setExpenses] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, expRes] = await Promise.all([
        mobileApi.getFinancialSummaryReport(),
        mobileApi.getExpenseReport(),
      ]);
      setSummary(sumRes);
      setExpenses(expRes);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load reports'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (loading) return <ScreenState type="loading" title="Loading reports..." />;
  if (error)
    return <ScreenState type="error" title="Error" message={error} onRetry={loadReports} />;
  if (!summary) return null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadReports} />}
    >
      <Card style={styles.card}>
        <Card.Title title="Financial Summary" />
        <Card.Content>
          <List.Item
            title="Available Balance"
            right={() => <Text>{formatMoney(summary.position.availableBalance, currency)}</Text>}
          />
          <List.Item
            title="Total Income"
            right={() => <Text>{formatMoney(summary.position.totalIncome, currency)}</Text>}
          />
          <List.Item
            title="Total Expenses"
            right={() => <Text>{formatMoney(summary.position.totalExpenses, currency)}</Text>}
          />
          <List.Item
            title="Outstanding Receivables"
            right={() => <Text>{formatMoney(summary.outstandingReceivables, currency)}</Text>}
          />
          <List.Item
            title="Outstanding Liabilities"
            right={() => <Text>{formatMoney(summary.outstandingLiabilities, currency)}</Text>}
          />
          <List.Item
            title="Net Financial Position"
            right={() => (
              <Text style={styles.bold}>
                {formatMoney(summary.position.netFinancialPosition, currency)}
              </Text>
            )}
          />
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Title title="Category-wise Expenses" />
        <Card.Content>
          {expenses?.byCategory?.length ? (
            expenses.byCategory.map((cat) => (
              <List.Item
                key={cat.category_name}
                title={cat.category_name}
                description={`${cat.count} transactions`}
                right={() => <Text>{formatMoney(cat.total_amount, currency)}</Text>}
              />
            ))
          ) : (
            <Text>No expense data yet.</Text>
          )}
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 96 },
  card: { marginBottom: 14 },
  bold: { fontWeight: '700' },
});
