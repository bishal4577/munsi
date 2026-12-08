import { useCallback, useEffect, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { Chip, List, Searchbar, Text } from 'react-native-paper';
import { mobileApi } from '../services/financeApi';
import { getErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatMoney } from '../utils/formatters';
import { ScreenState } from '../components/ScreenState';

const TYPES = [
  { value: '', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
  { value: 'lending', label: 'Lending' },
  { value: 'borrowing', label: 'Borrowing' },
];

export function TransactionsScreen() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const dateFormat = user?.date_format || 'YYYY-MM-DD';

  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (type) params.type = type;
      const res = await mobileApi.listTransactions(params);
      setItems(res.items);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load transactions'));
    } finally {
      setLoading(false);
    }
  }, [search, type]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        <Searchbar placeholder="Search transactions..." value={search} onChangeText={setSearch} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {TYPES.map((t) => (
            <Chip key={t.label} selected={type === t.value} onPress={() => setType(t.value)}>
              {t.label}
            </Chip>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ScreenState type="loading" title="Loading transactions..." />
      ) : error ? (
        <ScreenState type="error" title="Error" message={error} onRetry={loadTransactions} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<ScreenState type="empty" title="No transactions found" />}
          renderItem={({ item }) => (
            <List.Item
              title={item.description || item.category_name || item.source || item.type}
              description={`${item.type.replace('_', ' ')} · ${formatDate(item.transaction_date, dateFormat)}`}
              right={() => (
                <Text style={styles.amount}>
                  {formatMoney(item.amount, item.currency || currency)}
                </Text>
              )}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  filters: { padding: 12, gap: 10 },
  chips: { gap: 8 },
  list: { paddingHorizontal: 12, paddingBottom: 96 },
  amount: { alignSelf: 'center', fontWeight: '700' },
});
