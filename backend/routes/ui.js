const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const upload = require('../middleware/upload');
const { signToken } = require('../controllers/authController');

const Item = require('../models/Item');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const ApiKey = require('../models/ApiKey');
const crypto = require('crypto');

// ─────────────────────────────────────────
// Public routes (no auth needed)
// ─────────────────────────────────────────

// GET / — redirect based on login state
router.get('/', (req, res) => {
  if (req.cookies && req.cookies.token) {
    return res.redirect('/dashboard');
  }
  return res.redirect('/login');
});

// GET /login
router.get('/login', (req, res) => {
  if (req.cookies && req.cookies.token) {
    return res.redirect('/dashboard');
  }
  res.render('login', {
    title: 'Login',
    layout: 'main',
    hideNav: true,
    error: req.flash('error'),
    success: req.flash('success'),
  });
});

// POST /login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      req.flash('error', 'Username and password are required.');
      return res.redirect('/login');
    }

    const User = require('../models/User');
    const user = await User.findOne({ username: username.toLowerCase().trim() });

    if (!user || !(await user.comparePassword(password))) {
      req.flash('error', 'Invalid username or password.');
      return res.redirect('/login');
    }

    if (!user.isActive) {
      req.flash('error', 'Your account is disabled. Contact an administrator.');
      return res.redirect('/login');
    }

    const token = signToken(user);
    res.cookie('token', token, {
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000,
      sameSite: 'strict',
    });

    return res.redirect('/dashboard');
  } catch (err) {
    console.error('UI login error:', err);
    req.flash('error', 'An error occurred. Please try again.');
    return res.redirect('/login');
  }
});

// GET /logout
router.get('/logout', (req, res) => {
  res.clearCookie('token');
  req.flash('success', 'You have been logged out.');
  return res.redirect('/login');
});

// ─────────────────────────────────────────
// Protected routes (require cookie auth)
// ─────────────────────────────────────────

// GET /dashboard
router.get('/dashboard', auth, async (req, res) => {
  try {
    const [totalItems, availableItems, inUseItems, maintenanceItems, retiredItems,
      totalUsers, recentTransactions] = await Promise.all([
      Item.countDocuments({ isDeleted: false }),
      Item.countDocuments({ isDeleted: false, status: 'Available' }),
      Item.countDocuments({ isDeleted: false, status: 'In-Use' }),
      Item.countDocuments({ isDeleted: false, status: 'Maintenance' }),
      Item.countDocuments({ isDeleted: false, status: 'Retired' }),
      User.countDocuments({ isActive: true }),
      Transaction.find()
        .populate('item', 'itemId model brand')
        .populate('user', 'username')
        .sort({ date: -1 })
        .limit(10)
        .lean(),
    ]);

    const categoryStats = await Item.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    res.render('dashboard', {
      title: 'Dashboard',
      layout: 'main',
      user: req.user,
      stats: { totalItems, availableItems, inUseItems, maintenanceItems, retiredItems, totalUsers },
      recentTransactions,
      categoryStats,
      success: req.flash('success'),
      error: req.flash('error'),
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).render('error', { title: 'Error', message: 'Failed to load dashboard', layout: 'main' });
  }
});

// ─── ITEMS ────────────────────────────────

// GET /items
router.get('/items', auth, async (req, res) => {
  try {
    const filter = { isDeleted: false };
    if (req.query.category) filter.category = req.query.category;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      const rx = new RegExp(req.query.search, 'i');
      filter.$or = [{ itemId: rx }, { serialNumber: rx }, { model: rx }, { brand: rx }];
    }

    const items = await Item.find(filter).sort({ createdAt: -1 }).lean();
    const categories = ['Laptop', 'Desktop', 'Server', 'Monitor', 'Keyboard', 'Mouse', 'Printer', 'Other'];
    const statuses = ['Available', 'In-Use', 'Maintenance', 'Retired'];

    res.render('items/index', {
      title: 'Inventory',
      layout: 'main',
      user: req.user,
      items,
      categories,
      statuses,
      selectedCategory: req.query.category || '',
      selectedStatus: req.query.status || '',
      search: req.query.search || '',
      success: req.flash('success'),
      error: req.flash('error'),
    });
  } catch (err) {
    console.error('Items list error:', err);
    res.status(500).render('error', { title: 'Error', message: 'Failed to load items', layout: 'main' });
  }
});

// GET /items/new
router.get('/items/new', auth, async (req, res) => {
  const categories = ['Laptop', 'Desktop', 'Server', 'Monitor', 'Keyboard', 'Mouse', 'Printer', 'Other'];
  const statuses = ['Available', 'In-Use', 'Maintenance', 'Retired'];
  res.render('items/new', {
    title: 'Add Item',
    layout: 'main',
    user: req.user,
    categories,
    statuses,
    error: req.flash('error'),
  });
});

// POST /items (form submission)
router.post('/items', auth, async (req, res) => {
  try {
    const { itemId, serialNumber, model, brand, category, status, dateAcquired } = req.body;
    const item = new Item({ itemId, serialNumber, model, brand, category, status, dateAcquired });
    await item.save();
    req.flash('success', `Item "${model}" created successfully.`);
    return res.redirect('/items');
  } catch (err) {
    req.flash('error', err.message);
    return res.redirect('/items/new');
  }
});

// GET /items/:id/edit
router.get('/items/:id/edit', auth, async (req, res) => {
  try {
    const item = await Item.findOne({ _id: req.params.id, isDeleted: false }).lean();
    if (!item) {
      req.flash('error', 'Item not found.');
      return res.redirect('/items');
    }
    const categories = ['Laptop', 'Desktop', 'Server', 'Monitor', 'Keyboard', 'Mouse', 'Printer', 'Other'];
    const statuses = ['Available', 'In-Use', 'Maintenance', 'Retired'];
    res.render('items/edit', {
      title: 'Edit Item',
      layout: 'main',
      user: req.user,
      item,
      categories,
      statuses,
      error: req.flash('error'),
    });
  } catch (err) {
    req.flash('error', 'Item not found.');
    return res.redirect('/items');
  }
});

// POST /items/:id/edit (form update)
router.post('/items/:id/edit', auth, async (req, res) => {
  try {
    const { itemId, serialNumber, model, brand, category, status, dateAcquired } = req.body;
    const item = await Item.findOne({ _id: req.params.id, isDeleted: false });
    if (!item) {
      req.flash('error', 'Item not found.');
      return res.redirect('/items');
    }
    if (itemId !== undefined) item.itemId = itemId;
    if (serialNumber !== undefined) item.serialNumber = serialNumber;
    if (model !== undefined) item.model = model;
    if (brand !== undefined) item.brand = brand;
    if (category !== undefined) item.category = category;
    if (status !== undefined) item.status = status;
    if (dateAcquired !== undefined) item.dateAcquired = dateAcquired || undefined;
    await item.save();
    req.flash('success', `Item "${item.model}" updated successfully.`);
    return res.redirect('/items');
  } catch (err) {
    req.flash('error', err.message);
    return res.redirect(`/items/${req.params.id}/edit`);
  }
});

// POST /items/:id/delete (soft delete, admin only)
router.post('/items/:id/delete', auth, adminOnly, async (req, res) => {
  try {
    const item = await Item.findOne({ _id: req.params.id, isDeleted: false });
    if (!item) {
      req.flash('error', 'Item not found.');
      return res.redirect('/items');
    }
    item.isDeleted = true;
    await item.save();
    req.flash('success', `Item "${item.model}" deleted successfully.`);
    return res.redirect('/items');
  } catch (err) {
    req.flash('error', 'Failed to delete item.');
    return res.redirect('/items');
  }
});

// GET /items/:id/history
router.get('/items/:id/history', auth, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id).lean();
    if (!item) {
      req.flash('error', 'Item not found.');
      return res.redirect('/items');
    }
    const transactions = await Transaction.find({ item: req.params.id })
      .populate('user', 'username role')
      .sort({ date: -1 })
      .lean();

    res.render('items/history', {
      title: `History: ${item.model}`,
      layout: 'main',
      user: req.user,
      item,
      transactions,
    });
  } catch (err) {
    req.flash('error', 'Failed to load history.');
    return res.redirect('/items');
  }
});

// ─── USERS ────────────────────────────────

// GET /users
router.get('/users', auth, adminOnly, async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 }).lean();
    res.render('users/index', {
      title: 'User Management',
      layout: 'main',
      user: req.user,
      users,
      success: req.flash('success'),
      error: req.flash('error'),
    });
  } catch (err) {
    res.status(500).render('error', { title: 'Error', message: 'Failed to load users', layout: 'main' });
  }
});

// GET /users/new
router.get('/users/new', auth, adminOnly, (req, res) => {
  res.render('users/new', {
    title: 'Add User',
    layout: 'main',
    user: req.user,
    error: req.flash('error'),
  });
});

// POST /users
router.post('/users', auth, adminOnly, async (req, res) => {
  try {
    const { username, password, role } = req.body;
    if (!username || !password) {
      req.flash('error', 'Username and password are required.');
      return res.redirect('/users/new');
    }
    const existing = await User.findOne({ username: username.toLowerCase().trim() });
    if (existing) {
      req.flash('error', 'Username already exists.');
      return res.redirect('/users/new');
    }
    const newUser = new User({ username: username.toLowerCase().trim(), password, role: role || 'Technician' });
    await newUser.save();
    req.flash('success', `User "${username}" created.`);
    return res.redirect('/users');
  } catch (err) {
    req.flash('error', err.message);
    return res.redirect('/users/new');
  }
});

// POST /users/:id/role
router.post('/users/:id/role', auth, adminOnly, async (req, res) => {
  try {
    const { role } = req.body;
    await User.findByIdAndUpdate(req.params.id, { role });
    req.flash('success', 'User role updated.');
    return res.redirect('/users');
  } catch (err) {
    req.flash('error', 'Failed to update role.');
    return res.redirect('/users');
  }
});

// POST /users/:id/status
router.post('/users/:id/status', auth, adminOnly, async (req, res) => {
  try {
    const { isActive } = req.body;
    if (req.params.id === req.user._id.toString() && isActive === 'false') {
      req.flash('error', 'You cannot disable your own account.');
      return res.redirect('/users');
    }
    await User.findByIdAndUpdate(req.params.id, { isActive: isActive === 'true' });
    req.flash('success', `User ${isActive === 'true' ? 'enabled' : 'disabled'}.`);
    return res.redirect('/users');
  } catch (err) {
    req.flash('error', 'Failed to update user status.');
    return res.redirect('/users');
  }
});

// ─── API KEYS ─────────────────────────────

// GET /keys
router.get('/keys', auth, adminOnly, async (req, res) => {
  try {
    const keys = await ApiKey.find({ isActive: true })
      .populate('createdBy', 'username')
      .sort({ createdAt: -1 });

    const sanitized = keys.map((k) => ({
      _id: k._id,
      label: k.label,
      createdBy: k.createdBy,
      isActive: k.isActive,
      createdAt: k.createdAt,
    }));

    res.render('keys/index', {
      title: 'API Keys',
      layout: 'main',
      user: req.user,
      keys: sanitized,
      newKey: req.flash('newKey')[0] || null,
      success: req.flash('success'),
      error: req.flash('error'),
    });
  } catch (err) {
    res.status(500).render('error', { title: 'Error', message: 'Failed to load API keys', layout: 'main' });
  }
});

// POST /keys
router.post('/keys', auth, adminOnly, async (req, res) => {
  try {
    const { label } = req.body;
    if (!label || label.trim() === '') {
      req.flash('error', 'Label is required.');
      return res.redirect('/keys');
    }
    const rawKey = crypto.randomBytes(32).toString('hex');
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const apiKey = new ApiKey({ keyHash, label: label.trim(), createdBy: req.user._id });
    await apiKey.save();
    req.flash('newKey', rawKey);
    req.flash('success', 'API key created. Copy it now — it will not be shown again.');
    return res.redirect('/keys');
  } catch (err) {
    req.flash('error', 'Failed to create API key.');
    return res.redirect('/keys');
  }
});

// POST /keys/:id/revoke
router.post('/keys/:id/revoke', auth, adminOnly, async (req, res) => {
  try {
    await ApiKey.findByIdAndUpdate(req.params.id, { isActive: false });
    req.flash('success', 'API key revoked.');
    return res.redirect('/keys');
  } catch (err) {
    req.flash('error', 'Failed to revoke API key.');
    return res.redirect('/keys');
  }
});

// ─── TRANSACTIONS ─────────────────────────

// GET /transactions/checkout
router.get('/transactions/checkout', auth, async (req, res) => {
  try {
    const availableItems = await Item.find({ isDeleted: false, status: 'Available' }).sort({ model: 1 }).lean();
    res.render('transactions/checkout', {
      title: 'Checkout Item',
      layout: 'main',
      user: req.user,
      availableItems,
      error: req.flash('error'),
      success: req.flash('success'),
    });
  } catch (err) {
    res.status(500).render('error', { title: 'Error', message: 'Failed to load checkout page', layout: 'main' });
  }
});

// POST /transactions/checkout
router.post('/transactions/checkout', auth, upload.single('document'), async (req, res) => {
  try {
    const { itemId, notes } = req.body;
    const item = await Item.findOne({ _id: itemId, isDeleted: false }).catch(() => null)
      || await Item.findOne({ itemId, isDeleted: false });

    if (!item) {
      req.flash('error', 'Item not found.');
      return res.redirect('/transactions/checkout');
    }
    if (item.status !== 'Available') {
      req.flash('error', `Item is not available for checkout. Status: ${item.status}`);
      return res.redirect('/transactions/checkout');
    }

    const document = req.file ? req.file.filename : undefined;
    const transaction = new Transaction({ item: item._id, user: req.user._id, type: 'checkout', document, notes });
    await transaction.save();
    item.status = 'In-Use';
    await item.save();

    req.flash('success', `Item "${item.model}" checked out successfully.`);
    return res.redirect('/dashboard');
  } catch (err) {
    req.flash('error', 'Checkout failed. Please try again.');
    return res.redirect('/transactions/checkout');
  }
});

// GET /transactions/checkin
router.get('/transactions/checkin', auth, async (req, res) => {
  try {
    const inUseItems = await Item.find({ isDeleted: false, status: 'In-Use' }).sort({ model: 1 }).lean();
    res.render('transactions/checkin', {
      title: 'Check-In Item',
      layout: 'main',
      user: req.user,
      inUseItems,
      error: req.flash('error'),
      success: req.flash('success'),
    });
  } catch (err) {
    res.status(500).render('error', { title: 'Error', message: 'Failed to load check-in page', layout: 'main' });
  }
});

// POST /transactions/checkin
router.post('/transactions/checkin', auth, upload.single('document'), async (req, res) => {
  try {
    const { itemId, notes } = req.body;
    const item = await Item.findOne({ _id: itemId, isDeleted: false }).catch(() => null)
      || await Item.findOne({ itemId, isDeleted: false });

    if (!item) {
      req.flash('error', 'Item not found.');
      return res.redirect('/transactions/checkin');
    }
    if (item.status !== 'In-Use') {
      req.flash('error', `Item cannot be checked in. Status: ${item.status}`);
      return res.redirect('/transactions/checkin');
    }

    const document = req.file ? req.file.filename : undefined;
    const transaction = new Transaction({ item: item._id, user: req.user._id, type: 'checkin', document, notes });
    await transaction.save();
    item.status = 'Available';
    await item.save();

    req.flash('success', `Item "${item.model}" checked in successfully.`);
    return res.redirect('/dashboard');
  } catch (err) {
    req.flash('error', 'Check-in failed. Please try again.');
    return res.redirect('/transactions/checkin');
  }
});

// ─── REPORTS ──────────────────────────────

// GET /reports
router.get('/reports', auth, async (req, res) => {
  try {
    // Inventory summary by category + status
    const inventorySummary = await Item.aggregate([
      { $match: { isDeleted: false } },
      {
        $group: {
          _id: { category: '$category', status: '$status' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.category': 1 } },
    ]);

    // Items older than 3 years
    const threeYearsAgo = new Date();
    threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
    const oldItems = await Item.find({
      isDeleted: false,
      dateAcquired: { $lte: threeYearsAgo },
    }).sort({ dateAcquired: 1 }).lean();

    // User audit — search by username if provided
    let auditTransactions = [];
    let auditUser = null;
    if (req.query.auditUser) {
      auditUser = await User.findOne({ username: new RegExp(req.query.auditUser, 'i') }).select('-password');
      if (auditUser) {
        auditTransactions = await Transaction.find({ user: auditUser._id })
          .populate('item', 'itemId model brand category')
          .sort({ date: -1 })
          .limit(200)
          .lean();
      }
    }

    // Status totals
    const statusTotals = await Item.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    res.render('reports/index', {
      title: 'Reports',
      layout: 'main',
      user: req.user,
      inventorySummary,
      oldItems,
      oldItemCount: oldItems.length,
      auditTransactions,
      auditUser,
      auditUserQuery: req.query.auditUser || '',
      statusTotals,
      success: req.flash('success'),
      error: req.flash('error'),
    });
  } catch (err) {
    console.error('Reports error:', err);
    res.status(500).render('error', { title: 'Error', message: 'Failed to load reports', layout: 'main' });
  }
});

module.exports = router;
