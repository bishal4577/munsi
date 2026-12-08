const dashboardService = require('../services/dashboard.service');

async function summary(req, res, next) {
  try {
    const data = await dashboardService.getSummary(req.user.id, req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function analytics(req, res, next) {
  try {
    const data = await dashboardService.getAnalytics(req.user.id, req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  summary,
  analytics,
};
