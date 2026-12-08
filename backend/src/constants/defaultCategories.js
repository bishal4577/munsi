const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Food', icon: 'utensils', color: '#ea580c' },
  { name: 'Clothing', icon: 'shirt', color: '#db2777' },
  { name: 'Transportation', icon: 'car', color: '#2563eb' },
  { name: 'Education', icon: 'graduation-cap', color: '#4f46e5' },
  { name: 'Entertainment', icon: 'film', color: '#7c3aed' },
  { name: 'Healthcare', icon: 'heart-pulse', color: '#dc2626' },
  { name: 'Shopping', icon: 'shopping-bag', color: '#0891b2' },
  { name: 'Bills and Utilities', icon: 'zap', color: '#d97706' },
  { name: 'Rent', icon: 'home', color: '#059669' },
  { name: 'Travel', icon: 'plane', color: '#0284c7' },
  { name: 'Materials', icon: 'package', color: '#64748b' },
  { name: 'Other', icon: 'tag', color: '#475569' },
];

const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Salary', icon: 'briefcase', color: '#16a34a' },
  { name: 'Business', icon: 'building-2', color: '#0d9488' },
  { name: 'Freelancing', icon: 'laptop', color: '#4338ca' },
  { name: 'Investment Returns', icon: 'trending-up', color: '#7c3aed' },
  { name: 'Gifts', icon: 'gift', color: '#db2777' },
  { name: 'Other', icon: 'wallet', color: '#475569' },
];

module.exports = {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
};
