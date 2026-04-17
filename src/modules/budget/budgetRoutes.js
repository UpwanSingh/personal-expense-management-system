const express = require('express');
const router = express.Router();
const {
  setBudget,
  getBudgets,
  getBudgetStatus,
  deleteBudget,
} = require('./budgetController');
const { protect } = require('../../core/middleware/auth');

// All budget routes are protected
router.use(protect);

router.route('/').get(getBudgets).post(setBudget);
router.get('/status', getBudgetStatus);
router.delete('/:id', deleteBudget);

module.exports = router;
