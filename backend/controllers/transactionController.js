const Item = require('../models/Item');
const Transaction = require('../models/Transaction');

// POST /api/transactions/checkout
const checkout = async (req, res) => {
  try {
    const { itemId, notes } = req.body;

    if (!itemId) {
      return res.status(400).json({ message: 'itemId is required' });
    }

    // Find item by ObjectId or custom itemId field
    let item = await Item.findOne({ _id: itemId, isDeleted: false }).catch(() => null);
    if (!item) {
      item = await Item.findOne({ itemId, isDeleted: false });
    }

    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    // Business rule: only Available items can be checked out
    if (item.status !== 'Available') {
      return res.status(400).json({
        message: `Item cannot be checked out. Current status: ${item.status}. Only Available items can be checked out.`,
      });
    }

    const document = req.file ? req.file.filename : undefined;

    const transaction = new Transaction({
      item: item._id,
      user: req.user._id,
      type: 'checkout',
      document,
      notes,
    });

    await transaction.save();

    item.status = 'In-Use';
    await item.save();

    await transaction.populate('user', 'username role');
    await transaction.populate('item');

    return res.status(201).json({
      message: 'Checkout successful',
      transaction,
    });
  } catch (err) {
    console.error('Checkout error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/transactions/checkin
const checkin = async (req, res) => {
  try {
    const { itemId, notes } = req.body;

    if (!itemId) {
      return res.status(400).json({ message: 'itemId is required' });
    }

    // Find item by ObjectId or custom itemId field
    let item = await Item.findOne({ _id: itemId, isDeleted: false }).catch(() => null);
    if (!item) {
      item = await Item.findOne({ itemId, isDeleted: false });
    }

    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    // Business rule: only In-Use items can be checked in
    if (item.status !== 'In-Use') {
      return res.status(400).json({
        message: `Item cannot be checked in. Current status: ${item.status}. Only In-Use items can be checked in.`,
      });
    }

    const document = req.file ? req.file.filename : undefined;

    const transaction = new Transaction({
      item: item._id,
      user: req.user._id,
      type: 'checkin',
      document,
      notes,
    });

    await transaction.save();

    item.status = 'Available';
    await item.save();

    await transaction.populate('user', 'username role');
    await transaction.populate('item');

    return res.status(201).json({
      message: 'Check-in successful',
      transaction,
    });
  } catch (err) {
    console.error('Checkin error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/transactions — list all transactions
const getTransactions = async (req, res) => {
  try {
    const filter = {};
    if (req.query.type) filter.type = req.query.type;
    if (req.query.userId) filter.user = req.query.userId;
    if (req.query.itemId) filter.item = req.query.itemId;

    const transactions = await Transaction.find(filter)
      .populate('item', 'itemId model brand category status')
      .populate('user', 'username role')
      .sort({ date: -1 })
      .limit(500);

    return res.json(transactions);
  } catch (err) {
    console.error('Get transactions error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { checkout, checkin, getTransactions };
