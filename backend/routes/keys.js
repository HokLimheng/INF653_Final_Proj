const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { createKey, getKeys, revokeKey } = require('../controllers/keyController');

// All key routes require JWT + Admin
router.use(auth, adminOnly);

router.get('/', getKeys);
router.post('/', createKey);
router.delete('/:id', revokeKey);

module.exports = router;
