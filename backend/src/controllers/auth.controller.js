const env = require('../config/env');
const authService = require('../services/auth.service');

function extractRequestContext(req) {
  return {
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.headers['user-agent'] || null,
    userId: req.user?.id || null,
  };
}

function setAuthCookies(res, { accessToken, refreshToken, csrfToken }) {
  const baseCookieOptions = {
    httpOnly: true,
    secure: env.isDeployed,
    sameSite: env.isDeployed ? 'none' : 'lax',
    path: '/',
  };

  res.cookie('munsi_access_token', accessToken, {
    ...baseCookieOptions,
    maxAge: 15 * 60 * 1000,
  });

  res.cookie('munsi_refresh_token', refreshToken, {
    ...baseCookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.cookie('munsi_csrf_token', csrfToken, {
    httpOnly: false,
    secure: env.isDeployed,
    sameSite: env.isDeployed ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  // Expose token via header as well so cross-origin SPAs (Vercel -> Render)
  // can read it into memory when document.cookie cannot read third-party cookies.
  res.setHeader('X-CSRF-Token', csrfToken);
}

function clearAuthCookies(res) {
  const options = {
    secure: env.isDeployed,
    sameSite: env.isDeployed ? 'none' : 'lax',
    path: '/',
  };
  res.clearCookie('munsi_access_token', options);
  res.clearCookie('munsi_refresh_token', options);
  res.clearCookie('munsi_csrf_token', options);
}

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body, extractRequestContext(req));
    setAuthCookies(res, result);
    res.status(201).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body, extractRequestContext(req));
    setAuthCookies(res, result);
    res.status(200).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function refresh(req, res, next) {
  try {
    const rawRefreshToken =
      (req.body && req.body.refreshToken) || (req.cookies && req.cookies.munsi_refresh_token);

    const result = await authService.refreshSession(rawRefreshToken, extractRequestContext(req));
    setAuthCookies(res, result);
    res.status(200).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function logout(req, res, next) {
  try {
    const rawRefreshToken =
      (req.body && req.body.refreshToken) || (req.cookies && req.cookies.munsi_refresh_token);

    await authService.logout(rawRefreshToken, extractRequestContext(req));
    clearAuthCookies(res);
    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
}

async function me(req, res, next) {
  try {
    const user = await authService.getCurrentUser(req.user.id);
    if (req.cookies && req.cookies.munsi_csrf_token) {
      res.setHeader('X-CSRF-Token', req.cookies.munsi_csrf_token);
    }
    res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}

async function updateProfile(req, res, next) {
  try {
    const user = await authService.updateProfile(req.user.id, req.body);
    res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}

async function verifyEmail(req, res, next) {
  try {
    await authService.verifyEmail(req.body.token);
    res.status(200).json({ success: true, message: 'Email verified successfully' });
  } catch (error) {
    next(error);
  }
}

async function forgotPassword(req, res, next) {
  try {
    await authService.forgotPassword(req.body.email, extractRequestContext(req));
    res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent.',
    });
  } catch (error) {
    next(error);
  }
}

async function resetPassword(req, res, next) {
  try {
    await authService.resetPassword(req.body, extractRequestContext(req));
    res.status(200).json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    await authService.changePassword(req.user.id, req.body, extractRequestContext(req));
    clearAuthCookies(res);
    res.status(200).json({
      success: true,
      message: 'Password changed successfully. Please sign in again.',
    });
  } catch (error) {
    next(error);
  }
}

async function setupMfa(req, res, next) {
  try {
    const result = await authService.setupMfa(req.user.id);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

async function enableMfa(req, res, next) {
  try {
    const result = await authService.enableMfa(
      req.user.id,
      req.body.code,
      extractRequestContext(req)
    );
    res.status(200).json({
      success: true,
      message: 'MFA enabled. Store your recovery codes securely.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

async function disableMfa(req, res, next) {
  try {
    await authService.disableMfa(req.user.id, req.body, extractRequestContext(req));
    res.status(200).json({ success: true, message: 'MFA disabled successfully' });
  } catch (error) {
    next(error);
  }
}

async function listSessions(req, res, next) {
  try {
    const sessions = await authService.listSessions(req.user.id, req.user.sessionFamilyId);
    res.status(200).json({ success: true, data: { sessions } });
  } catch (error) {
    next(error);
  }
}

async function revokeSession(req, res, next) {
  try {
    await authService.revokeSession(req.user.id, req.params.id, extractRequestContext(req));
    res.status(200).json({ success: true, message: 'Session revoked' });
  } catch (error) {
    next(error);
  }
}

async function revokeAllSessions(req, res, next) {
  try {
    await authService.revokeAllSessions(req.user.id, extractRequestContext(req));
    clearAuthCookies(res);
    res.status(200).json({ success: true, message: 'All sessions revoked' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
  updateProfile,
  verifyEmail,
  forgotPassword,
  resetPassword,
  changePassword,
  setupMfa,
  enableMfa,
  disableMfa,
  listSessions,
  revokeSession,
  revokeAllSessions,
};
