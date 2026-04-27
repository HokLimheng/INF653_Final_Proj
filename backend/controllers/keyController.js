const crypto = require('crypto');
const ApiKey = require('../models/ApiKey');

// POST /api/keys — generate a new API key (Admin only)
const createKey = async (req, res) => {
  try {
    const { label } = req.body;

    if (!label || label.trim() === '') {
      return res.status(400).json({ message: 'Label is required' });
    }

    // Generate raw key
    const rawKey = crypto.randomBytes(32).toString('hex');
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

    const apiKey = new ApiKey({
      keyHash,
      label: label.trim(),
      createdBy: req.user._id,
    });

    await apiKey.save();
    await apiKey.populate('createdBy', 'username');

    // Return raw key ONCE — never stored in plain text
    return res.status(201).json({
      message: 'API key created. Store this key securely — it will not be shown again.',
      rawKey,
      apiKey: {
        _id: apiKey._id,
        label: apiKey.label,
        createdBy: apiKey.createdBy,
        isActive: apiKey.isActive,
        createdAt: apiKey.createdAt,
      },
    });
  } catch (err) {
    console.error('Create key error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/keys — list active API keys (Admin only)
const getKeys = async (req, res) => {
  try {
    const keys = await ApiKey.find({ isActive: true })
      .populate('createdBy', 'username')
      .sort({ createdAt: -1 });

    // Never return keyHash
    const sanitized = keys.map((k) => ({
      _id: k._id,
      label: k.label,
      createdBy: k.createdBy,
      isActive: k.isActive,
      createdAt: k.createdAt,
    }));

    return res.json(sanitized);
  } catch (err) {
    console.error('Get keys error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// DELETE /api/keys/:id — revoke API key (Admin only)
const revokeKey = async (req, res) => {
  try {
    const apiKey = await ApiKey.findById(req.params.id);
    if (!apiKey) {
      return res.status(404).json({ message: 'API key not found' });
    }

    apiKey.isActive = false;
    await apiKey.save();

    return res.json({ message: 'API key revoked successfully' });
  } catch (err) {
    console.error('Revoke key error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { createKey, getKeys, revokeKey };
