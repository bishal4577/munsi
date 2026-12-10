const express = require('express');
const { z } = require('zod');
const authenticate = require('../middlewares/auth');
const requireIncidentAdmin = require('../middlewares/incidentAdmin');
const validate = require('../middlewares/validate');
const { uuidParamSchema } = require('../validators/common.validator');
const auditService = require('../security/audit/audit.service');
const alertService = require('../security/alerts/alert.service');
const incidentService = require('../security/incidents/incident.service');

const router = express.Router();

const containUserSchema = z.object({
  reason: z.string().trim().min(3).max(500).optional(),
  disableAccount: z.boolean().optional(),
});

const createIncidentSchema = z.object({
  title: z.string().trim().min(3).max(200),
  severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
  status: z.enum(['open', 'investigating', 'contained', 'resolved']).optional(),
  affectedUserId: z.string().uuid().optional(),
  summary: z.string().trim().min(3).max(2000),
  containmentActions: z.array(z.string().trim().max(200)).optional(),
});

// User-scoped security audit events & alerts
router.get('/events', authenticate, async (req, res, next) => {
  try {
    const events = await auditService.getUserSecurityEvents(req.user.id, {
      limit: req.query.limit,
    });
    res.status(200).json({ success: true, data: events });
  } catch (err) {
    next(err);
  }
});

router.get('/alerts', authenticate, async (req, res, next) => {
  try {
    const alerts = await alertService.getUserAlerts(req.user.id, {
      status: req.query.status,
      limit: req.query.limit,
    });
    res.status(200).json({ success: true, data: alerts });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/alerts/:id/acknowledge',
  authenticate,
  validate(uuidParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const updated = await alertService.acknowledgeUserAlert(req.user.id, req.params.id);
      res.status(200).json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Incident-admin endpoints (protected by independent INCIDENT_ADMIN_KEY)
router.get('/incidents', requireIncidentAdmin, async (req, res, next) => {
  try {
    const incidents = await incidentService.listIncidents({
      status: req.query.status,
      limit: req.query.limit,
    });
    res.status(200).json({ success: true, data: incidents });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/incidents',
  requireIncidentAdmin,
  validate(createIncidentSchema),
  async (req, res, next) => {
    try {
      const incident = await incidentService.createIncident(req.body);
      res.status(201).json({ success: true, data: incident });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/incidents/:id/contain',
  requireIncidentAdmin,
  validate(uuidParamSchema, 'params'),
  validate(containUserSchema),
  async (req, res, next) => {
    try {
      const result = await incidentService.containCompromisedUser(req.params.id, req.body);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
