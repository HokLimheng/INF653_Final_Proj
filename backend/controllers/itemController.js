const Item = require('../models/Item');
const Transaction = require('../models/Transaction');

// GET /api/items — list all non-deleted items with optional filters
const getItems = async (req, res) => {
  try {
    const filter = { isDeleted: false };

    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.search) {
      const rx = new RegExp(req.query.search, 'i');
      filter.$or = [
        { itemId: rx },
        { serialNumber: rx },
        { model: rx },
        { brand: rx },
      ];
    }

    const items = await Item.find(filter).sort({ createdAt: -1 });
    return res.json(items);
  } catch (err) {
    console.error('Get items error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/items/:id
const getItem = async (req, res) => {
  try {
    const item = await Item.findOne({ _id: req.params.id, isDeleted: false });
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }
    return res.json(item);
  } catch (err) {
    console.error('Get item error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/items — create item
const createItem = async (req, res) => {
  try {
    const { itemId, serialNumber, model, brand, category, status, dateAcquired } = req.body;

    const item = new Item({
      itemId,
      serialNumber,
      model,
      brand,
      category,
      status,
      dateAcquired,
    });

    await item.save();
    return res.status(201).json({ message: 'Item created', item });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Item ID already exists' });
    }
    console.error('Create item error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/items/:id — update item
const updateItem = async (req, res) => {
  try {
    const { itemId, serialNumber, model, brand, category, status, dateAcquired } = req.body;

    const item = await Item.findOne({ _id: req.params.id, isDeleted: false });
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (itemId !== undefined) item.itemId = itemId;
    if (serialNumber !== undefined) item.serialNumber = serialNumber;
    if (model !== undefined) item.model = model;
    if (brand !== undefined) item.brand = brand;
    if (category !== undefined) item.category = category;
    if (status !== undefined) item.status = status;
    if (dateAcquired !== undefined) item.dateAcquired = dateAcquired;

    await item.save();
    return res.json({ message: 'Item updated', item });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Item ID already exists' });
    }
    console.error('Update item error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// DELETE /api/items/:id — soft delete (Admin only)
const deleteItem = async (req, res) => {
  try {
    const item = await Item.findOne({ _id: req.params.id, isDeleted: false });
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    item.isDeleted = true;
    await item.save();

    return res.json({ message: 'Item deleted successfully' });
  } catch (err) {
    console.error('Delete item error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/items/:id/history — full transaction history for an item
const getItemHistory = async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    const transactions = await Transaction.find({ item: req.params.id })
      .populate('user', 'username role')
      .sort({ date: -1 });

    return res.json({ item, transactions });
  } catch (err) {
    console.error('Get item history error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { getItems, getItem, createItem, updateItem, deleteItem, getItemHistory };
