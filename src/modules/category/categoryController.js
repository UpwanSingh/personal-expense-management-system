const Category = require('./categoryModel');
const Expense = require('../expense/expenseModel');
const ApiError = require('../../core/utils/ApiError');
const ApiResponse = require('../../core/utils/ApiResponse');
const asyncHandler = require('../../core/utils/asyncHandler');

/**
 * @desc    Get all categories (default + user's custom)
 * @route   GET /api/categories
 * @access  Private
 */
const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({
    $or: [
      { isDefault: true },         // System defaults
      { user: req.user._id },      // User's custom categories
    ],
  }).sort({ isDefault: -1, name: 1 }); // Defaults first, then alphabetical

  new ApiResponse(200, 'Categories fetched successfully', { categories }).send(res);
});

/**
 * @desc    Create a custom category
 * @route   POST /api/categories
 * @access  Private
 */
const createCategory = asyncHandler(async (req, res) => {
  const { name, icon, color } = req.body;

  // Check if user already has a category with this name
  const existing = await Category.findOne({
    name: { $regex: new RegExp(`^${name}$`, 'i') },
    $or: [{ user: req.user._id }, { isDefault: true }],
  });

  if (existing) {
    throw new ApiError(409, 'A category with this name already exists');
  }

  const category = await Category.create({
    name,
    icon: icon || '📦',
    color: color || '#6366f1',
    user: req.user._id,
    isDefault: false,
  });

  new ApiResponse(201, 'Category created successfully', { category }).send(res);
});

/**
 * @desc    Update a custom category
 * @route   PUT /api/categories/:id
 * @access  Private
 */
const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  // Don't allow editing default categories
  if (category.isDefault) {
    throw new ApiError(403, 'Cannot modify default categories');
  }

  // Ensure user owns this category
  if (category.user.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Not authorized to update this category');
  }

  const allowedFields = ['name', 'icon', 'color'];
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      category[field] = req.body[field];
    }
  });

  await category.save();

  new ApiResponse(200, 'Category updated successfully', { category }).send(res);
});

/**
 * @desc    Delete a custom category
 * @route   DELETE /api/categories/:id
 * @access  Private
 */
const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  if (category.isDefault) {
    throw new ApiError(403, 'Cannot delete default categories');
  }

  if (category.user.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Not authorized to delete this category');
  }

  // Check if any expenses use this category
  const expenseCount = await Expense.countDocuments({
    category: category._id,
    user: req.user._id,
  });

  if (expenseCount > 0) {
    throw new ApiError(
      400,
      `Cannot delete this category — ${expenseCount} expense(s) are still using it. Reassign them first.`
    );
  }

  await Category.findByIdAndDelete(req.params.id);

  new ApiResponse(200, 'Category deleted successfully').send(res);
});

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
