import { financeApi } from '../../services/api/financeApi';
import { DebtLedgerView } from '../../features/debt/DebtLedgerView';

export function BorrowingView() {
  return (
    <DebtLedgerView
      title="Money Borrowed"
      subtitle="Track money borrowed from others and repayments made."
      partyLabel="Lender"
      createButtonLabel="Record Borrowing"
      listFn={financeApi.listBorrowing}
      getFn={financeApi.getBorrowing}
      createFn={financeApi.createBorrowing}
      addRepaymentFn={financeApi.addBorrowingRepayment}
      partyField="lenderName"
      contactField="lenderContact"
      dateField="borrowingDate"
    />
  );
}
