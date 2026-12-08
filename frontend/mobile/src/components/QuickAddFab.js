import { useState } from 'react';
import { FAB, Portal } from 'react-native-paper';

export function QuickAddFab({ onSelectAction }) {
  const [open, setOpen] = useState(false);

  return (
    <Portal>
      <FAB.Group
        open={open}
        visible
        icon={open ? 'close' : 'plus'}
        actions={[
          {
            icon: 'arrow-up-circle',
            label: 'Add Expense',
            onPress: () => onSelectAction('expense'),
          },
          {
            icon: 'arrow-down-circle',
            label: 'Add Income',
            onPress: () => onSelectAction('income'),
          },
          {
            icon: 'hand-coin',
            label: 'Record Lending',
            onPress: () => onSelectAction('lending'),
          },
          {
            icon: 'bank',
            label: 'Record Borrowing',
            onPress: () => onSelectAction('borrowing'),
          },
        ]}
        onStateChange={({ open: nextOpen }) => setOpen(nextOpen)}
        style={{ paddingBottom: 72 }}
      />
    </Portal>
  );
}
