import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { StateMessage } from '../components/common/StateMessage';
import { LoginView } from '../views/auth/LoginView';
import { RegisterView } from '../views/auth/RegisterView';
import { ForgotPasswordView } from '../views/auth/ForgotPasswordView';
import { ResetPasswordView } from '../views/auth/ResetPasswordView';
import { VerifyEmailView } from '../views/auth/VerifyEmailView';
import { DashboardView } from '../views/dashboard/DashboardView';
import { ExpensesView } from '../views/expenses/ExpensesView';
import { IncomeView } from '../views/income/IncomeView';
import { LendingView } from '../views/lending/LendingView';
import { BorrowingView } from '../views/borrowing/BorrowingView';
import { TransactionsView } from '../views/transactions/TransactionsView';
import { ReportsView } from '../views/reports/ReportsView';
import { SettingsView } from '../views/settings/SettingsView';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return <StateMessage type="loading" title="Restoring your Munsi session..." />;
  }
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return <StateMessage type="loading" title="Loading..." />;
  }
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <LoginView />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <RegisterView />
            </PublicOnlyRoute>
          }
        />
        <Route path="/forgot-password" element={<ForgotPasswordView />} />
        <Route path="/reset-password" element={<ResetPasswordView />} />
        <Route path="/verify-email" element={<VerifyEmailView />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardView />} />
          <Route path="/expenses" element={<ExpensesView />} />
          <Route path="/income" element={<IncomeView />} />
          <Route path="/lending" element={<LendingView />} />
          <Route path="/borrowing" element={<BorrowingView />} />
          <Route path="/transactions" element={<TransactionsView />} />
          <Route path="/reports" element={<ReportsView />} />
          <Route path="/settings" element={<SettingsView />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
