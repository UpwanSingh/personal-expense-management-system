const Budget = require('./budgetModel');
const Expense = require('../expense/expenseModel');
const ApiError = require('../../core/utils/ApiError');
const ApiResponse = require('../../core/utils/ApiResponse');
const asyncHandler = require('../../core/utils/asyncHandler');

/**
 * @desc    Set or update a budget for a category/month
 * @route   POST /api/budgets
 * @access  Private
 */
const setBudget = asyncHandler(async (req, res) => {
  const { category, amount, month, year } = req.body;

  // Upsert: create if not exists, update if exists
  const budget = await Budget.findOneAndUpdate(
    { user: req.user._id, category, month, year },
    { amount },
    { new: true, upsert: true, runValidators: true }
  ).populate('category', 'name icon color');

  new ApiResponse(200, 'Budget set successfully', { budget }).send(res);
});

/**
 * @desc    Get all budgets for a specific month/year
 * @route   GET /api/budgets
 * @access  Private
 *
 * Query params: month, year (defaults to current month/year)
 */
const getBudgets = asyncHandler(async (req, res) => {
  const now = new Date();
  const month = parseInt(req.query.month) || now.getMonth() + 1;
  const year = parseInt(req.query.year) || now.getFullYear();

  const budgets = await Budget.find({
    user: req.user._id,
    month,
    year,
  }).populate('category', 'name icon color');

  new ApiResponse(200, 'Budgets fetched successfully', { budgets, month, year }).send(res);
});

/**
 * @desc    Get budget status — budget vs actual spending for each category
 * @route   GET /api/budgets/status
 * @access  Private
 *
 * Query params: month, year (defaults to current month/year)
 */
const getBudgetStatus = asyncHandler(async (req, res) => {
  const now = new Date();
  const month = parseInt(req.query.month) || now.getMonth() + 1;
  const year = parseInt(req.query.year) || now.getFullYear();

  // Get all budgets for the month
  const budgets = await Budget.find({
    user: req.user._id,
    month,
    year,
  }).populate('category', 'name icon color');

  // Date range for the month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  // Aggregate actual spending per category for the month
  const spending = await Expense.aggregate([
    {
      $match: {
        user: req.user._id,
        date: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: '$category',
        totalSpent: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);

  // Create a map of category spending
  const spendingMap = {};
  spending.forEach((s) => {
    spendingMap[s._id.toString()] = {
      totalSpent: s.totalSpent,
      count: s.count,
    };
  });

  // Build status for each budget
  const status = budgets.map((budget) => {
    const categoryId = budget.category._id.toString();
    const spent = spendingMap[categoryId]?.totalSpent || 0;
    const expenseCount = spendingMap[categoryId]?.count || 0;
    const remaining = budget.amount - spent;
    const percentUsed = Math.round((spent / budget.amount) * 100);

    let alertLevel = 'normal'; // green
    if (percentUsed >= 100) alertLevel = 'exceeded';     // red
    else if (percentUsed >= 80) alertLevel = 'warning';  // orange
    else if (percentUsed >= 60) alertLevel = 'caution';  // yellow

    return {
      budget: {
        _id: budget._id,
        amount: budget.amount,
        month: budget.month,
        year: budget.year,
      },
      category: budget.category,
      spent,
      remaining,
      percentUsed,
      expenseCount,
      alertLevel,
    };
  });

  // Overall totals
  const totalBudget = budgets.reduce((sum, b) => sum + b.amount, 0);
  const totalSpent = status.reduce((sum, s) => sum + s.spent, 0);

  new ApiResponse(200, 'Budget status fetched successfully', {
    status,
    summary: {
      totalBudget,
      totalSpent,
      totalRemaining: totalBudget - totalSpent,
      overallPercentUsed: totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0,
    },
    month,
    year,
  }).send(res);
});

/**
 * @desc    Delete a budget
 * @route   DELETE /api/budgets/:id
 * @access  Private
 */
const deleteBudget = asyncHandler(async (req, res) => {
  const budget = await Budget.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!budget) {
    throw new ApiError(404, 'Budget not found');
  }

  new ApiResponse(200, 'Budget deleted successfully').send(res);
});

module.exports = {
  setBudget,
  getBudgets,
  getBudgetStatus,
  deleteBudget,
};
