const Expense = require('./expenseModel');
const ApiError = require('../../core/utils/ApiError');
const ApiResponse = require('../../core/utils/ApiResponse');
const asyncHandler = require('../../core/utils/asyncHandler');

/**
 * @desc    Create a new expense
 * @route   POST /api/expenses
 * @access  Private
 */
const createExpense = asyncHandler(async (req, res) => {
  const { title, amount, category, date, paymentMethod, notes, isRecurring, tags } = req.body;

  const expense = await Expense.create({
    user: req.user._id,
    title,
    amount,
    category,
    date: date || Date.now(),
    paymentMethod,
    notes,
    isRecurring,
    tags,
  });

  const populated = await expense.populate('category', 'name icon color');

  new ApiResponse(201, 'Expense created successfully', { expense: populated }).send(res);
});

/**
 * @desc    Get all expenses for the authenticated user (with filters & pagination)
 * @route   GET /api/expenses
 * @access  Private
 *
 * Query params:
 *   - page, limit          Pagination
 *   - startDate, endDate   Date range filter
 *   - category             Category ID filter
 *   - minAmount, maxAmount Amount range filter
 *   - paymentMethod        Payment method filter
 *   - search               Search in title & notes
 *   - sortBy               Field to sort by (default: date)
 *   - sortOrder            asc | desc (default: desc)
 */
const getExpenses = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    startDate,
    endDate,
    category,
    minAmount,
    maxAmount,
    paymentMethod,
    search,
    sortBy = 'date',
    sortOrder = 'desc',
  } = req.query;

  // Build filter
  const filter = { user: req.user._id };

  if (startDate || endDate) {
    filter.date = {};
    if (startDate) filter.date.$gte = new Date(startDate);
    if (endDate) filter.date.$lte = new Date(endDate);
  }

  if (category) filter.category = category;

  if (minAmount || maxAmount) {
    filter.amount = {};
    if (minAmount) filter.amount.$gte = Number(minAmount);
    if (maxAmount) filter.amount.$lte = Number(maxAmount);
  }

  if (paymentMethod) filter.paymentMethod = paymentMethod;

  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { notes: { $regex: search, $options: 'i' } },
    ];
  }

  // Pagination
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
  const skip = (pageNum - 1) * limitNum;

  // Sort
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [expenses, totalCount] = await Promise.all([
    Expense.find(filter)
      .populate('category', 'name icon color')
      .sort(sort)
      .skip(skip)
      .limit(limitNum),
    Expense.countDocuments(filter),
  ]);

  new ApiResponse(200, 'Expenses fetched successfully', {
    expenses,
    pagination: {
      currentPage: pageNum,
      totalPages: Math.ceil(totalCount / limitNum),
      totalCount,
      limit: limitNum,
      hasNextPage: pageNum < Math.ceil(totalCount / limitNum),
      hasPrevPage: pageNum > 1,
    },
  }).send(res);
});

/**
 * @desc    Get a single expense by ID
 * @route   GET /api/expenses/:id
 * @access  Private
 */
const getExpenseById = asyncHandler(async (req, res) => {
  const expense = await Expense.findOne({
    _id: req.params.id,
    user: req.user._id,
  }).populate('category', 'name icon color');

  if (!expense) {
    throw new ApiError(404, 'Expense not found');
  }

  new ApiResponse(200, 'Expense fetched successfully', { expense }).send(res);
});

/**
 * @desc    Update an expense
 * @route   PUT /api/expenses/:id
 * @access  Private
 */
const updateExpense = asyncHandler(async (req, res) => {
  const allowedFields = [
    'title', 'amount', 'category', 'date', 'paymentMethod',
    'notes', 'receiptUrl', 'isRecurring', 'tags',
  ];
  const updates = {};

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  });

  const expense = await Expense.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    updates,
    { new: true, runValidators: true }
  ).populate('category', 'name icon color');

  if (!expense) {
    throw new ApiError(404, 'Expense not found');
  }

  new ApiResponse(200, 'Expense updated successfully', { expense }).send(res);
});

/**
 * @desc    Delete an expense
 * @route   DELETE /api/expenses/:id
 * @access  Private
 */
const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!expense) {
    throw new ApiError(404, 'Expense not found');
  }

  new ApiResponse(200, 'Expense deleted successfully').send(res);
});

module.exports = {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
};
