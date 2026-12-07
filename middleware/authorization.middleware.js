const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res
        .status(401)
        .json({
          status: 401,
          message: "Authentication is required",
          data: null,
        });
    }
    if (!req.user.roles.some((role) => allowedRoles.includes(role))) {
      return res
        .status(403)
        .json({
          status: 403,
          message: "You do not have permission for this action",
          data: null,
        });
    }
    next();
  };
};

module.exports = authorize;
