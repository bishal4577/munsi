const { DETECTION_RULES } = require('./detection.rules');
const auditService = require('../audit/audit.service');
const alertService = require('../alerts/alert.service');

const signalCounters = new Map();

function resetDetectionState() {
  signalCounters.clear();
}

function recordSignal(ruleKey, actorKey) {
  const rule = DETECTION_RULES[ruleKey];
  if (!rule) return { triggered: false, count: 0, rule: null };

  const key = `${ruleKey}:${actorKey}`;
  const now = Date.now();
  let entry = signalCounters.get(key);

  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + rule.windowMs };
    signalCounters.set(key, entry);
  }

  entry.count += 1;
  return {
    triggered: entry.count >= rule.threshold,
    count: entry.count,
    rule,
  };
}

async function processSecuritySignal({
  ruleKey,
  actorKey,
  userId = null,
  ipAddress = null,
  userAgent = null,
  resourceType = null,
  correlationId = null,
  metadata = {},
}) {
  const { triggered, count, rule } = recordSignal(ruleKey, actorKey);
  if (!rule) return { triggered: false, count: 0 };

  await auditService.logSecurityEvent({
    eventType: rule.ruleId,
    severity: triggered ? rule.severity : 'low',
    userId,
    ipAddress,
    userAgent,
    resourceType,
    ruleId: rule.ruleId,
    outcome: triggered ? 'alert_triggered' : 'observed',
    correlationId,
    metadata: { ...metadata, count, threshold: rule.threshold, riskScore: rule.riskScore },
  });

  let alertResult = null;
  if (triggered && userId) {
    alertResult = await alertService.raiseAlert({
      userId,
      ruleId: rule.ruleId,
      severity: rule.severity,
      riskScore: rule.riskScore,
      title: rule.name,
      description: `${rule.description} (observed ${count} events in window).`,
      recommendedResponse: rule.recommendedResponse,
      cooldownMinutes: rule.cooldownMinutes,
    });
  }

  return {
    triggered,
    count,
    riskScore: rule.riskScore,
    severity: rule.severity,
    alertResult,
  };
}

module.exports = {
  processSecuritySignal,
  resetDetectionState,
};
