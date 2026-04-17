const mongoose = require('mongoose');
const Expense = require('../expense/expenseModel');
const ApiResponse = require('../../core/utils/ApiResponse');
const asyncHandler = require('../../core/utils/asyncHandler');

/**
 * @desc    Get monthly summary — total spent, category breakdown, daily trend
 * @route   GET /api/reports/monthly
 * @access  Private
 *
 * Query params: month, year
 */
const getMonthlySummary = asyncHandler(async (req, res) => {
  const now = new Date();
  const month = parseInt(req.query.month) || now.getMonth() + 1;
  const year = parseInt(req.query.year) || now.getFullYear();

  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  const userId = req.user._id;

  // Total spent and count
  const [totalAgg] = await Expense.aggregate([
    {
      $match: {
        user: userId,
        date: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: null,
        totalSpent: { $sum: '$amount' },
        count: { $sum: 1 },
        avgExpense: { $avg: '$amount' },
        maxExpense: { $max: '$amount' },
        minExpense: { $min: '$amount' },
      },
    },
  ]);

  // Category breakdown
  const categoryBreakdown = await Expense.aggregate([
    {
      $match: {
        user: userId,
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
    {
      $lookup: {
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: '$category' },
    {
      $project: {
        _id: 0,
        category: {
          _id: '$category._id',
          name: '$category.name',
          icon: '$category.icon',
          color: '$category.color',
        },
        totalSpent: 1,
        count: 1,
      },
    },
    { $sort: { totalSpent: -1 } },
  ]);

  // Daily spending trend
  const dailyTrend = await Expense.aggregate([
    {
      $match: {
        user: userId,
        date: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: { $dayOfMonth: '$date' },
        totalSpent: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        day: '$_id',
        totalSpent: 1,
        count: 1,
      },
    },
  ]);

  new ApiResponse(200, 'Monthly summary fetched successfully', {
    month,
    year,
    overview: totalAgg || {
      totalSpent: 0,
      count: 0,
      avgExpense: 0,
      maxExpense: 0,
      minExpense: 0,
    },
    categoryBreakdown,
    dailyTrend,
  }).send(res);
});

/**
 * @desc    Get category breakdown — pie chart data
 * @route   GET /api/reports/category-breakdown
 * @access  Private
 *
 * Query params: startDate, endDate (or month, year)
 */
const getCategoryBreakdown = asyncHandler(async (req, res) => {
  const now = new Date();
  let startDate, endDate;

  if (req.query.startDate && req.query.endDate) {
    startDate = new Date(req.query.startDate);
    endDate = new Date(req.query.endDate);
  } else {
    const month = parseInt(req.query.month) || now.getMonth() + 1;
    const year = parseInt(req.query.year) || now.getFullYear();
    startDate = new Date(year, month - 1, 1);
    endDate = new Date(year, month, 0, 23, 59, 59, 999);
  }

  const breakdown = await Expense.aggregate([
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
    {
      $lookup: {
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: '$category' },
    {
      $project: {
        _id: 0,
        category: {
          _id: '$category._id',
          name: '$category.name',
          icon: '$category.icon',
          color: '$category.color',
        },
        totalSpent: 1,
        count: 1,
      },
    },
    { $sort: { totalSpent: -1 } },
  ]);

  // Calculate percentages
  const grandTotal = breakdown.reduce((sum, b) => sum + b.totalSpent, 0);
  const withPercentages = breakdown.map((item) => ({
    ...item,
    percentage: grandTotal > 0 ? Math.round((item.totalSpent / grandTotal) * 100 * 10) / 10 : 0,
  }));

  new ApiResponse(200, 'Category breakdown fetched successfully', {
    breakdown: withPercentages,
    grandTotal,
  }).send(res);
});

/**
 * @desc    Get monthly spending trend — last N months
 * @route   GET /api/reports/trend
 * @access  Private
 *
 * Query params: months (default: 6, max: 12)
 */
const getMonthlyTrend = asyncHandler(async (req, res) => {
  const months = Math.min(12, Math.max(1, parseInt(req.query.months) || 6));
  const now = new Date();

  // Calculate start date (N months ago)
  const startDate = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);

  const trend = await Expense.aggregate([
    {
      $match: {
        user: req.user._id,
        date: { $gte: startDate },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' },
        },
        totalSpent: { $sum: '$amount' },
        count: { $sum: 1 },
        avgExpense: { $avg: '$amount' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
    {
      $project: {
        _id: 0,
        year: '$_id.year',
        month: '$_id.month',
        totalSpent: { $round: ['$totalSpent', 2] },
        count: 1,
        avgExpense: { $round: ['$avgExpense', 2] },
      },
    },
  ]);

  new ApiResponse(200, 'Monthly trend fetched successfully', { trend, months }).send(res);
});

/**
 * @desc    Get top N expenses in a given period
 * @route   GET /api/reports/top-expenses
 * @access  Private
 *
 * Query params: limit (default: 5), startDate, endDate (or month, year)
 */
const getTopExpenses = asyncHandler(async (req, res) => {
  const now = new Date();
  const limit = Math.min(20, Math.max(1, parseInt(req.query.limit) || 5));

  let startDate, endDate;

  if (req.query.startDate && req.query.endDate) {
    startDate = new Date(req.query.startDate);
    endDate = new Date(req.query.endDate);
  } else {
    const month = parseInt(req.query.month) || now.getMonth() + 1;
    const year = parseInt(req.query.year) || now.getFullYear();
    startDate = new Date(year, month - 1, 1);
    endDate = new Date(year, month, 0, 23, 59, 59, 999);
  }

  const topExpenses = await Expense.find({
    user: req.user._id,
    date: { $gte: startDate, $lte: endDate },
  })
    .populate('category', 'name icon color')
    .sort({ amount: -1 })
    .limit(limit);

  new ApiResponse(200, 'Top expenses fetched successfully', { topExpenses }).send(res);
});

module.exports = {
  getMonthlySummary,
  getCategoryBreakdown,
  getMonthlyTrend,
  getTopExpenses,
};
