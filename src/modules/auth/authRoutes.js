const express = require('express');
const router = express.Router();
const {
  register,
  login,
  logout,
  refreshAccessToken,
  getProfile,
  updateProfile,
} = require('./authController');
const {
  registerValidation,
  loginValidation,
  updateProfileValidation,
} = require('./authValidation');
const validate = require('../../core/middleware/validate');
const { protect } = require('../../core/middleware/auth');

// Public routes
router.post('/register', registerValidation, validate, register);
router.post('/login', loginValidation, validate, login);
router.post('/refresh', refreshAccessToken);

// Protected routes
router.post('/logout', protect, logout);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfileValidation, validate, updateProfile);

module.exports = router;
