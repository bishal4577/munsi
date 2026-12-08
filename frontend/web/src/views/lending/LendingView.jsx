import { financeApi } from '../../services/api/financeApi';
import { DebtLedgerView } from '../../features/debt/DebtLedgerView';

export function LendingView() {
  return (
    <DebtLedgerView
      title="Money Lent"
      subtitle="Track money lent to others and partial or full repayments received."
      partyLabel="Borrower"
      createButtonLabel="Record Lending"
      listFn={financeApi.listLending}
      getFn={financeApi.getLending}
      createFn={financeApi.createLending}
      addRepaymentFn={financeApi.addLendingRepayment}
      partyField="borrowerName"
      contactField="borrowerContact"
      dateField="lendingDate"
    />
  );
}
