const express = require('express');
const router = express.Router();
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('./categoryController');
const { protect } = require('../../core/middleware/auth');

// All category routes are protected
router.use(protect);

router
  .route('/')
  .get(getCategories)
  .post(createCategory);

router
  .route('/:id')
  .put(updateCategory)
  .delete(deleteCategory);

module.exports = router;
