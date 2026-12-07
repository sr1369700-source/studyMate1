const { getRequestUser } = require('../utils/jwtAuth');

const requireAuth = (req, res, next) => {
  const user = getRequestUser(req);
  if (!user || !user._id) {
    return res.status(401).json({
      success: false,
      error: 'Not authenticated',
      message: 'Unauthorized. Please login to continue.',
    });
  }
  req.authUser = user;
  req.isLoggedIn = true;
  next();
};

module.exports = requireAuth;
module.exports.requireAuth = requireAuth;
module.exports.getRequestUser = getRequestUser;
