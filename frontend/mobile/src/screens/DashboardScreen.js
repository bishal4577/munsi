import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, List, Text } from 'react-native-paper';
import { mobileApi } from '../services/financeApi';
import { getErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatMoney } from '../utils/formatters';
import { KpiCard } from '../components/KpiCard';
import { ScreenState } from '../components/ScreenState';

export function DashboardScreen() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const dateFormat = user?.date_format || 'YYYY-MM-DD';

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const data = await mobileApi.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  if (loading) return <ScreenState type="loading" title="Loading dashboard..." />;
  if (error)
    return <ScreenState type="error" title="Error" message={error} onRetry={() => loadSummary()} />;
  if (!summary) return null;

  const { position, spendingSummary, recentTransactions, repayments } = summary;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => loadSummary(true)} />
      }
    >
      <Text variant="titleLarge" style={styles.heading}>
        Financial Position
      </Text>

      <View style={styles.kpiRow}>
        <KpiCard
          label="Available Balance"
          value={formatMoney(position.availableBalance, currency)}
          color="#4338ca"
        />
        <KpiCard
          label="Net Position"
          value={formatMoney(position.netFinancialPosition, currency)}
        />
      </View>
      <View style={styles.kpiRow}>
        <KpiCard
          label="Total Income"
          value={formatMoney(position.totalIncome, currency)}
          color="#16a34a"
        />
        <KpiCard
          label="Total Expenses"
          value={formatMoney(position.totalExpenses, currency)}
          color="#dc2626"
        />
      </View>
      <View style={styles.kpiRow}>
        <KpiCard
          label="Money Lent"
          value={formatMoney(position.outstandingLent, currency)}
          color="#d97706"
        />
        <KpiCard
          label="Borrowed"
          value={formatMoney(position.outstandingBorrowed, currency)}
          color="#dc2626"
        />
      </View>

      <Card style={styles.sectionCard}>
        <Card.Title title="Spending Summaries" />
        <Card.Content style={styles.spendingGrid}>
          <View style={styles.spendingItem}>
            <Text variant="labelSmall">Today</Text>
            <Text variant="titleSmall">{formatMoney(spendingSummary.today, currency)}</Text>
          </View>
          <View style={styles.spendingItem}>
            <Text variant="labelSmall">This Week</Text>
            <Text variant="titleSmall">{formatMoney(spendingSummary.thisWeek, currency)}</Text>
          </View>
          <View style={styles.spendingItem}>
            <Text variant="labelSmall">This Month</Text>
            <Text variant="titleSmall">{formatMoney(spendingSummary.thisMonth, currency)}</Text>
          </View>
          <View style={styles.spendingItem}>
            <Text variant="labelSmall">This Year</Text>
            <Text variant="titleSmall">{formatMoney(spendingSummary.thisYear, currency)}</Text>
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.sectionCard}>
        <Card.Title
          title="Repayment Reminders"
          subtitle={`${repayments.overdue.length} overdue · ${repayments.pending.length} pending`}
        />
        <Card.Content>
          {repayments.pending.length === 0 ? (
            <Text variant="bodyMedium">No pending repayments.</Text>
          ) : (
            repayments.pending
              .slice(0, 5)
              .map((item) => (
                <List.Item
                  key={item.id}
                  title={item.party_name}
                  description={`${item.kind.toUpperCase()} · Due ${formatDate(item.expected_repayment_date, dateFormat)}`}
                  right={() => (
                    <Text style={styles.amountText}>
                      {formatMoney(item.remaining_amount, item.currency || currency)}
                    </Text>
                  )}
                />
              ))
          )}
        </Card.Content>
      </Card>

      <Card style={styles.sectionCard}>
        <Card.Title title="Recent Transactions" />
        <Card.Content>
          {recentTransactions.length === 0 ? (
            <Text variant="bodyMedium">No transactions yet.</Text>
          ) : (
            recentTransactions
              .slice(0, 6)
              .map((tx) => (
                <List.Item
                  key={tx.id}
                  title={tx.description || tx.category_name || tx.source || tx.type}
                  description={`${tx.type.replace('_', ' ')} · ${formatDate(tx.transaction_date, dateFormat)}`}
                  right={() => (
                    <Text style={styles.amountText}>
                      {formatMoney(tx.amount, tx.currency || currency)}
                    </Text>
                  )}
                />
              ))
          )}
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 96 },
  heading: { fontWeight: '700', marginBottom: 12 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  sectionCard: { marginTop: 12 },
  spendingGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  spendingItem: { minWidth: '42%' },
  amountText: { alignSelf: 'center', fontWeight: '700' },
});
