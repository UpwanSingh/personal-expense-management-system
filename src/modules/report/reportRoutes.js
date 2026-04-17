const express = require('express');
const router = express.Router();
const {
  getMonthlySummary,
  getCategoryBreakdown,
  getMonthlyTrend,
  getTopExpenses,
} = require('./reportController');
const { protect } = require('../../core/middleware/auth');

// All report routes are protected
router.use(protect);

router.get('/monthly', getMonthlySummary);
router.get('/category-breakdown', getCategoryBreakdown);
router.get('/trend', getMonthlyTrend);
router.get('/top-expenses', getTopExpenses);

module.exports = router;
