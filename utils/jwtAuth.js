const crypto = require('crypto');

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecret() {
  return process.env.SESSION_SECRET || 'KnowledgeGate AI with Complete Coding';
}

function toBase64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signAuthToken(user) {
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = toBase64Url(JSON.stringify({
    sub: String(user._id),
    email: user.email,
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    userType: user.userType || 'guest',
    profilePicture: user.profilePicture || '',
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  }));
  const signature = crypto
    .createHmac('sha256', getSecret())
    .update(`${header}.${payload}`)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${payload}.${signature}`;
}

function verifyAuthToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSecret())
    .update(`${header}.${payload}`)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(fromBase64Url(payload));
    if (!decoded.sub || (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000))) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function getRequestUser(req) {
  if (req.session?.isLoggedIn && req.session?.user?._id) {
    return req.session.user;
  }
  if (req.authUser?._id) {
    return req.authUser;
  }
  return null;
}

function attachBearerAuth(req, _res, next) {
  const authHeader = req.headers?.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const payload = verifyAuthToken(authHeader.slice(7).trim());
    if (payload?.sub) {
      req.authUser = {
        _id: payload.sub,
        email: payload.email,
        firstName: payload.firstName,
        lastName: payload.lastName,
        userType: payload.userType,
        profilePicture: payload.profilePicture,
      };
      req.isLoggedIn = true;
    }
  }
  next();
}

async function verifyGoogleCredential({ credential, accessToken }) {
  const expectedClientId =
    process.env.GOOGLE_CLIENT_ID ||
    process.env.VITE_GOOGLE_CLIENT_ID ||
    '574688010358-lkl0cvjo2rmpoleii57mtjka5ll5re1c.apps.googleusercontent.com';

  if (accessToken) {
    const [infoRes, profileRes] = await Promise.all([
      fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`),
      fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
    ]);
    if (!infoRes.ok || !profileRes.ok) {
      throw new Error('Invalid or expired Google access token');
    }
    const tokenInfo = await infoRes.json();
    const tokenAud = tokenInfo.aud || tokenInfo.azp;
    if (expectedClientId && tokenAud && tokenAud !== expectedClientId) {
      throw new Error('Google access token client ID mismatch');
    }
    const profile = await profileRes.json();
    if (!profile.email) {
      throw new Error('Google account email is unavailable');
    }
    return {
      email: profile.email,
      name: profile.name || profile.given_name || 'Google User',
      picture: profile.picture || '',
      sub: profile.sub || tokenInfo.sub,
    };
  }

  if (credential) {
    const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('Invalid or expired Google ID token');
    }
    const profile = await res.json();
    if (expectedClientId && profile.aud && profile.aud !== expectedClientId) {
      throw new Error('Google token client ID mismatch');
    }
    if (!profile.email) {
      throw new Error('Google account email is unavailable');
    }
    return {
      email: profile.email,
      name: profile.name || profile.given_name || 'Google User',
      picture: profile.picture || '',
      sub: profile.sub,
    };
  }

  throw new Error('Missing Google credential or access token');
}

module.exports = {
  signAuthToken,
  verifyAuthToken,
  getRequestUser,
  attachBearerAuth,
  verifyGoogleCredential,
};
