const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { createUser, getUsers, updateRole, updateStatus } = require('../controllers/userController');

// All user routes require JWT + Admin
router.use(auth, adminOnly);

router.get('/', getUsers);
router.post('/', createUser);
router.patch('/:id/role', updateRole);
router.patch('/:id/status', updateStatus);

module.exports = router;
