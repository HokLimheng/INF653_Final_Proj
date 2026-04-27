const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const {
  getItems,
  getItem,
  createItem,
  updateItem,
  deleteItem,
  getItemHistory,
} = require('../controllers/itemController');

// All item routes require auth (JWT or API key)
router.use(auth);

router.get('/', getItems);
router.get('/:id/history', getItemHistory);
router.get('/:id', getItem);
router.post('/', createItem);
router.put('/:id', updateItem);
router.delete('/:id', adminOnly, deleteItem);

module.exports = router;
