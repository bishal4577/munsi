import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { DashboardView } from '../views/dashboard/DashboardView';
import { financeApi } from '../services/api/financeApi';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', full_name: 'Test User', currency: 'USD', date_format: 'YYYY-MM-DD' },
  }),
}));

vi.mock('../services/api/financeApi', () => ({
  financeApi: {
    getDashboardSummary: vi.fn(),
    getDashboardAnalytics: vi.fn(),
  },
}));

describe('DashboardView', () => {
  it('renders financial KPI cards from API response', async () => {
    financeApi.getDashboardSummary.mockResolvedValue({
      position: {
        availableBalance: '3350.00',
        totalIncome: '5000.00',
        totalExpenses: '1200.00',
        outstandingLent: '300.00',
        outstandingBorrowed: '150.00',
        netFinancialPosition: '3500.00',
      },
      spendingSummary: {
        today: '25.00',
        thisWeek: '120.00',
        thisMonth: '450.00',
        thisYear: '1200.00',
      },
      recentTransactions: [],
      topCategories: [],
      repayments: { pending: [], overdue: [], upcoming: [] },
    });
    financeApi.getDashboardAnalytics.mockResolvedValue({
      monthlySeries: [],
      categoryBreakdown: [],
    });

    render(<DashboardView />);

    await waitFor(() => {
      expect(screen.getByText(/Financial Overview/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Available Balance/i)).toBeInTheDocument();
    expect(screen.getByText(/Net Financial Position/i)).toBeInTheDocument();
  });
});
