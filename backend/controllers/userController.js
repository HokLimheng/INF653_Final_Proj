const User = require('../models/User');

// POST /api/users — create user (Admin only)
const createUser = async (req, res) => {
  try {
    const { username, password, role } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }

    const existing = await User.findOne({ username: username.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'Username already exists' });
    }

    const user = new User({
      username: username.toLowerCase().trim(),
      password,
      role: role || 'Technician',
    });

    await user.save();

    return res.status(201).json({
      message: 'User created successfully',
      user,
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    console.error('Create user error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/users — list all users (Admin only)
const getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    return res.json(users);
  } catch (err) {
    console.error('Get users error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// PATCH /api/users/:id/role — update role (Admin only)
const updateRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!role || !['Admin', 'Technician'].includes(role)) {
      return res.status(400).json({ message: 'Valid role (Admin or Technician) is required' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json({ message: 'Role updated', user });
  } catch (err) {
    console.error('Update role error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// PATCH /api/users/:id/status — enable/disable user (Admin only)
const updateStatus = async (req, res) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive (boolean) is required' });
    }

    // Prevent admin from disabling themselves
    if (req.params.id === req.user._id.toString() && !isActive) {
      return res.status(400).json({ message: 'You cannot disable your own account' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json({
      message: `User ${isActive ? 'enabled' : 'disabled'} successfully`,
      user,
    });
  } catch (err) {
    console.error('Update status error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { createUser, getUsers, updateRole, updateStatus };
