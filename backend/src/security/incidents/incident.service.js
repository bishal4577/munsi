const incidentRepository = require('./incident.repository');
const authRepository = require('../../repositories/auth.repository');
const auditService = require('../audit/audit.service');

async function createIncident(payload) {
  const incident = await incidentRepository.createIncident(payload);
  await auditService.logSecurityEvent({
    eventType: 'SECURITY_INCIDENT_CREATED',
    severity: payload.severity || 'high',
    userId: payload.affectedUserId || null,
    resourceType: 'security_incident',
    outcome: 'recorded',
    metadata: { incidentId: incident.id, title: payload.title },
  });
  return incident;
}

async function listIncidents(filters) {
  return incidentRepository.listIncidents(filters);
}

/**
 * Executes account containment: revokes all refresh tokens, optionally disables
 * the user account, records an incident, and emits an audit log.
 */
async function containCompromisedUser(userId, { reason = 'Suspicious activity containment', disableAccount = false } = {}) {
  await authRepository.revokeAllUserRefreshTokens(userId);
  const actions = ['revoked_all_refresh_tokens'];

  if (disableAccount) {
    await authRepository.setUserActiveStatus(userId, false);
    actions.push('disabled_user_account');
  }

  const incident = await incidentRepository.createIncident({
    title: 'Account Containment Executed',
    severity: 'critical',
    status: 'contained',
    affectedUserId: userId,
    summary: reason,
    containmentActions: actions,
  });

  await auditService.logSecurityEvent({
    eventType: 'SECURITY_CONTAINMENT_EXECUTED',
    severity: 'critical',
    userId,
    resourceType: 'user_account',
    outcome: 'contained',
    metadata: { incidentId: incident.id, actions },
  });

  return { incident, actions };
}

module.exports = {
  createIncident,
  listIncidents,
  containCompromisedUser,
};
