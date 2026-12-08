const { query } = require('../config/db');

/**
 * Scheduled Background Job: Repayment Reminders.
 *
 * Developer Note (Intermediate):
 * Scans active lending & borrowing records for overdue or upcoming (next 3 days)
 * due dates and inserts in-app notifications if one hasn't already been created
 * for that record today.
 */
async function generateRepaymentReminders() {
  await query(`
    INSERT INTO notifications (user_id, type, title, message, reference_id)
    SELECT lr.user_id,
           CASE
             WHEN lr.expected_repayment_date < CURRENT_DATE THEN 'overdue_repayment'
             ELSE 'upcoming_repayment'
           END,
           CASE
             WHEN lr.expected_repayment_date < CURRENT_DATE
               THEN 'Overdue Lending Repayment: ' || lr.borrower_name
             ELSE 'Upcoming Lending Repayment: ' || lr.borrower_name
           END,
           'Remaining amount ' || lr.remaining_amount || ' ' || lr.currency ||
             ' (due ' || lr.expected_repayment_date || ')',
           lr.id
    FROM lending_records lr
    JOIN user_settings us ON us.user_id = lr.user_id
    WHERE us.repayment_reminders = TRUE
      AND lr.remaining_amount > 0
      AND lr.expected_repayment_date IS NOT NULL
      AND lr.expected_repayment_date <= CURRENT_DATE + INTERVAL '3 days'
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.reference_id = lr.id
          AND n.created_at::date = CURRENT_DATE
      )
  `);

  await query(`
    INSERT INTO notifications (user_id, type, title, message, reference_id)
    SELECT br.user_id,
           CASE
             WHEN br.expected_repayment_date < CURRENT_DATE THEN 'overdue_repayment'
             ELSE 'upcoming_repayment'
           END,
           CASE
             WHEN br.expected_repayment_date < CURRENT_DATE
               THEN 'Overdue Borrowing Repayment: ' || br.lender_name
             ELSE 'Upcoming Borrowing Repayment: ' || br.lender_name
           END,
           'Remaining payable ' || br.remaining_amount || ' ' || br.currency ||
             ' (due ' || br.expected_repayment_date || ')',
           br.id
    FROM borrowing_records br
    JOIN user_settings us ON us.user_id = br.user_id
    WHERE us.repayment_reminders = TRUE
      AND br.remaining_amount > 0
      AND br.expected_repayment_date IS NOT NULL
      AND br.expected_repayment_date <= CURRENT_DATE + INTERVAL '3 days'
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.reference_id = br.id
          AND n.created_at::date = CURRENT_DATE
      )
  `);
}

function startReminderScheduler(intervalMs = 6 * 60 * 60 * 1000) {
  const timer = setInterval(() => {
    generateRepaymentReminders().catch((err) => {
      console.error('[RepaymentReminderJob] Failed:', err.message);
    });
  }, intervalMs);
  timer.unref();
  return timer;
}

module.exports = {
  generateRepaymentReminders,
  startReminderScheduler,
};
