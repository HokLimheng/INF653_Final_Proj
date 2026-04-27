const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const { checkout, checkin, getTransactions } = require('../controllers/transactionController');

router.use(auth);

router.get('/', getTransactions);
router.post('/checkout', upload.single('document'), checkout);
router.post('/checkin', upload.single('document'), checkin);

module.exports = router;
