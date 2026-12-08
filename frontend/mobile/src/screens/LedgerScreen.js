import { useCallback, useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import {
  Button,
  Chip,
  Dialog,
  List,
  Modal,
  Portal,
  SegmentedButtons,
  Text,
  TextInput,
  useTheme,
} from 'react-native-paper';
import { mobileApi } from '../services/financeApi';
import { getErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatMoney, todayIso } from '../utils/formatters';
import { ScreenState } from '../components/ScreenState';

export function LedgerScreen({ route }) {
  const { user } = useAuth();
  const theme = useTheme();
  const currency = user?.currency || 'USD';
  const dateFormat = user?.date_format || 'YYYY-MM-DD';

  const [tab, setTab] = useState(route?.params?.initialTab || 'expense');
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create Modal
  const [modalOpen, setModalOpen] = useState(Boolean(route?.params?.openAdd));
  const [amount, setAmount] = useState('');
  const [partyOrSource, setPartyOrSource] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Repayment Dialog
  const [repayItem, setRepayItem] = useState(null);
  const [repayAmount, setRepayAmount] = useState('');

  useEffect(() => {
    if (route?.params?.initialTab) setTab(route.params.initialTab);
    if (route?.params?.openAdd) setModalOpen(true);
  }, [route?.params]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'expense') {
        const [res, cats] = await Promise.all([
          mobileApi.listExpenses(),
          mobileApi.listCategories({ type: 'expense' }),
        ]);
        setItems(res.items);
        setCategories(cats);
        if (cats[0]) setCategoryId(cats[0].id);
      } else if (tab === 'income') {
        const [res, cats] = await Promise.all([
          mobileApi.listIncome(),
          mobileApi.listCategories({ type: 'income' }),
        ]);
        setItems(res.items);
        setCategories(cats);
        if (cats[0]) setCategoryId(cats[0].id);
      } else if (tab === 'lending') {
        const res = await mobileApi.listLending();
        setItems(res.items);
      } else {
        const res = await mobileApi.listBorrowing();
        setItems(res.items);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load ledger'));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async () => {
    setSaving(true);
    try {
      if (tab === 'expense') {
        await mobileApi.createExpense({
          amount,
          categoryId,
          transactionDate: date,
          description,
        });
      } else if (tab === 'income') {
        await mobileApi.createIncome({
          amount,
          source: partyOrSource || 'Income',
          categoryId,
          transactionDate: date,
          description,
        });
      } else if (tab === 'lending') {
        await mobileApi.createLending({
          borrowerName: partyOrSource,
          amount,
          lendingDate: date,
          expectedRepaymentDate: dueDate || null,
          notes: description,
        });
      } else {
        await mobileApi.createBorrowing({
          lenderName: partyOrSource,
          amount,
          borrowingDate: date,
          expectedRepaymentDate: dueDate || null,
          notes: description,
        });
      }
      setModalOpen(false);
      setAmount('');
      setPartyOrSource('');
      setDescription('');
      setDueDate('');
      loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save entry'));
    } finally {
      setSaving(false);
    }
  };

  const handleRepayment = async () => {
    if (!repayItem) return;
    setSaving(true);
    try {
      const idempotencyKey = `${repayItem.id}-${Date.now()}`;
      if (tab === 'lending') {
        await mobileApi.addLendingRepayment(
          repayItem.id,
          { amount: repayAmount, repaymentDate: todayIso() },
          idempotencyKey
        );
      } else {
        await mobileApi.addBorrowingRepayment(
          repayItem.id,
          { amount: repayAmount, repaymentDate: todayIso() },
          idempotencyKey
        );
      }
      setRepayItem(null);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Repayment failed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <SegmentedButtons
          value={tab}
          onValueChange={setTab}
          buttons={[
            { value: 'expense', label: 'Spend' },
            { value: 'income', label: 'Earn' },
            { value: 'lending', label: 'Lent' },
            { value: 'borrowing', label: 'Borrowed' },
          ]}
        />
        <Button
          mode="contained"
          icon="plus"
          onPress={() => setModalOpen(true)}
          style={styles.addBtn}
        >
          Add {tab}
        </Button>
      </View>

      {loading ? (
        <ScreenState type="loading" title="Loading..." />
      ) : error ? (
        <ScreenState type="error" title="Error" message={error} onRetry={loadData} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<ScreenState type="empty" title="No records yet" />}
          renderItem={({ item }) => {
            const isDebt = tab === 'lending' || tab === 'borrowing';
            const titleText = isDebt
              ? item.borrower_name || item.lender_name
              : item.description || item.category_name || item.source || 'Entry';
            const dateText = formatDate(
              item.transaction_date || item.lending_date || item.borrowing_date,
              dateFormat
            );

            return (
              <List.Item
                title={titleText}
                description={
                  isDebt
                    ? `${dateText} · Status: ${item.status.replace('_', ' ')}`
                    : `${dateText} · ${item.category_name || ''}`
                }
                right={() => (
                  <View style={styles.rightCol}>
                    <Text style={styles.amount}>
                      {formatMoney(isDebt ? item.remaining_amount : item.amount, currency)}
                    </Text>
                    {isDebt && Number(item.remaining_amount) > 0 && (
                      <Button
                        compact
                        mode="outlined"
                        onPress={() => {
                          setRepayItem(item);
                          setRepayAmount(String(item.remaining_amount));
                        }}
                      >
                        Repay
                      </Button>
                    )}
                  </View>
                )}
              />
            );
          }}
        />
      )}

      <Portal>
        <Modal
          visible={modalOpen}
          onDismiss={() => setModalOpen(false)}
          contentContainerStyle={[styles.modalCard, { backgroundColor: theme.colors.surface }]}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Text variant="titleMedium" style={styles.modalTitle}>
              Add {tab}
            </Text>

            <TextInput
              label="Amount"
              mode="outlined"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              style={styles.input}
            />

            {tab !== 'expense' && (
              <TextInput
                label={
                  tab === 'income' ? 'Source' : tab === 'lending' ? 'Borrower Name' : 'Lender Name'
                }
                mode="outlined"
                value={partyOrSource}
                onChangeText={setPartyOrSource}
                style={styles.input}
              />
            )}

            {(tab === 'expense' || tab === 'income') && (
              <View style={styles.chipsWrap}>
                {categories.slice(0, 6).map((cat) => (
                  <Chip
                    key={cat.id}
                    selected={categoryId === cat.id}
                    onPress={() => setCategoryId(cat.id)}
                  >
                    {cat.name}
                  </Chip>
                ))}
              </View>
            )}

            <TextInput
              label="Date (YYYY-MM-DD)"
              mode="outlined"
              value={date}
              onChangeText={setDate}
              style={styles.input}
            />

            {(tab === 'lending' || tab === 'borrowing') && (
              <TextInput
                label="Expected Repayment Date (YYYY-MM-DD)"
                mode="outlined"
                value={dueDate}
                onChangeText={setDueDate}
                style={styles.input}
              />
            )}

            <TextInput
              label="Description / Notes"
              mode="outlined"
              value={description}
              onChangeText={setDescription}
              style={styles.input}
            />

            <View style={styles.modalActions}>
              <Button onPress={() => setModalOpen(false)}>Cancel</Button>
              <Button mode="contained" onPress={handleSave} loading={saving} disabled={saving}>
                Save
              </Button>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        <Dialog visible={Boolean(repayItem)} onDismiss={() => setRepayItem(null)}>
          <Dialog.Title>Record Repayment</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Repayment Amount"
              mode="outlined"
              keyboardType="decimal-pad"
              value={repayAmount}
              onChangeText={setRepayAmount}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setRepayItem(null)}>Cancel</Button>
            <Button onPress={handleRepayment} loading={saving}>
              Confirm
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: 12, gap: 10 },
  addBtn: { alignSelf: 'flex-end' },
  listContent: { paddingHorizontal: 12, paddingBottom: 96 },
  rightCol: { alignItems: 'flex-end', justifyContent: 'center', gap: 4 },
  amount: { fontWeight: '700' },
  modalCard: { backgroundColor: '#ffffff', margin: 16, padding: 20, borderRadius: 12 },
  modalTitle: { fontWeight: '700', marginBottom: 12 },
  input: { marginBottom: 10 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
});
