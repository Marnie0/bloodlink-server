const express = require('express');
const rateLimit = require('express-rate-limit');
const register = require('../../controllers/auth/register.controller');
const login = require('../../controllers/auth/login.controller');
const get_me = require('../../controllers/auth/get_me.controller');
const logout = require('../../controllers/auth/logout.controller');
const authenticate = require('../../middleware/authentication.middleware');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 429, message: 'Too many login attempts, try again later', data: null },
});

router.post('/register', register);
router.post('/login', loginLimiter, login);
router.post('/logout', logout);
router.get('/me', authenticate, get_me);

module.exports = router;
