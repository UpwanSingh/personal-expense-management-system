const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: [30, 'Category name cannot exceed 30 characters'],
    },
    icon: {
      type: String,
      default: '📦',
    },
    color: {
      type: String,
      default: '#6366f1',
      match: [/^#([0-9A-Fa-f]{6})$/, 'Color must be a valid hex code'],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null, // null = default/system category
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index: same user can't have duplicate category names
categorySchema.index({ name: 1, user: 1 }, { unique: true });

/**
 * Static method: Seed default categories if they don't exist.
 */
categorySchema.statics.seedDefaults = async function () {
  const count = await this.countDocuments({ isDefault: true });
  if (count > 0) return; // Already seeded

  const defaults = [
    { name: 'Food & Dining', icon: '🍔', color: '#ef4444', isDefault: true },
    { name: 'Transport', icon: '🚗', color: '#f97316', isDefault: true },
    { name: 'Shopping', icon: '🛍️', color: '#eab308', isDefault: true },
    { name: 'Bills & Utilities', icon: '💡', color: '#22c55e', isDefault: true },
    { name: 'Health', icon: '🏥', color: '#14b8a6', isDefault: true },
    { name: 'Entertainment', icon: '🎬', color: '#3b82f6', isDefault: true },
    { name: 'Education', icon: '📚', color: '#6366f1', isDefault: true },
    { name: 'Groceries', icon: '🛒', color: '#8b5cf6', isDefault: true },
    { name: 'Rent & Housing', icon: '🏠', color: '#ec4899', isDefault: true },
    { name: 'Personal Care', icon: '💅', color: '#f43f5e', isDefault: true },
    { name: 'Travel', icon: '✈️', color: '#06b6d4', isDefault: true },
    { name: 'Other', icon: '📦', color: '#64748b', isDefault: true },
  ];

  await this.insertMany(defaults);
  console.log('✅ Default categories seeded');
};

const Category = mongoose.model('Category', categorySchema);

module.exports = Category;
