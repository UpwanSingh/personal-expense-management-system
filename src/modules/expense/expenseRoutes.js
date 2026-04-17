const express = require('express');
const router = express.Router();
const {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
} = require('./expenseController');
const {
  createExpenseValidation,
  updateExpenseValidation,
} = require('./expenseValidation');
const validate = require('../../core/middleware/validate');
const { protect } = require('../../core/middleware/auth');

// All expense routes are protected
router.use(protect);

router
  .route('/')
  .get(getExpenses)
  .post(createExpenseValidation, validate, createExpense);

router
  .route('/:id')
  .get(getExpenseById)
  .put(updateExpenseValidation, validate, updateExpense)
  .delete(deleteExpense);

module.exports = router;
