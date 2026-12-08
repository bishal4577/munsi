const reportService = require('../services/report.service');

async function expenses(req, res, next) {
  try {
    const format = (req.query.format || 'json').toLowerCase();
    if (format === 'csv' || format === 'pdf') {
      const exported = await reportService.exportExpenseReport(req.user.id, req.query, format);
      res.setHeader('Content-Type', exported.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      return res.status(200).send(exported.body);
    }

    const report = await reportService.getExpenseReport(req.user.id, req.query);
    return res.status(200).json({ success: true, data: report });
  } catch (error) {
    return next(error);
  }
}

async function income(req, res, next) {
  try {
    const format = (req.query.format || 'json').toLowerCase();
    if (format === 'csv' || format === 'pdf') {
      const exported = await reportService.exportIncomeReport(req.user.id, req.query, format);
      res.setHeader('Content-Type', exported.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      return res.status(200).send(exported.body);
    }

    const report = await reportService.getIncomeReport(req.user.id, req.query);
    return res.status(200).json({ success: true, data: report });
  } catch (error) {
    return next(error);
  }
}

async function financialSummary(req, res, next) {
  try {
    const format = (req.query.format || 'json').toLowerCase();
    if (format === 'csv' || format === 'pdf') {
      const exported = await reportService.exportFinancialSummaryReport(
        req.user.id,
        req.query,
        format
      );
      res.setHeader('Content-Type', exported.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      return res.status(200).send(exported.body);
    }

    const summary = await reportService.getFinancialSummaryReport(req.user.id, req.query);
    return res.status(200).json({ success: true, data: summary });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  expenses,
  income,
  financialSummary,
};
