import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { ExpensesView } from '../views/expenses/ExpensesView';
import { financeApi } from '../services/api/financeApi';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', full_name: 'Test User', currency: 'USD', date_format: 'YYYY-MM-DD' },
  }),
}));

vi.mock('../context/ToastContext', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('../services/api/financeApi', () => ({
  financeApi: {
    listExpenses: vi.fn(),
    listCategories: vi.fn(),
    createExpense: vi.fn(),
    updateExpense: vi.fn(),
    deleteExpense: vi.fn(),
  },
}));

describe('ExpensesView', () => {
  it('renders expense rows loaded from API', async () => {
    financeApi.listExpenses.mockResolvedValue({
      items: [
        {
          id: 'exp-1',
          transaction_date: '2026-12-08',
          category_name: 'Food',
          description: 'Lunch',
          payment_method: 'cash',
          amount: '18.50',
          currency: 'USD',
        },
      ],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    financeApi.listCategories.mockResolvedValue([{ id: 'cat-1', name: 'Food' }]);

    render(<ExpensesView />);

    await waitFor(() => {
      expect(screen.getByText('Lunch')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /add expense/i })).toBeInTheDocument();
  });
});
