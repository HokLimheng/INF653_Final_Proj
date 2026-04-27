const mongoose = require('mongoose');
const crypto = require('crypto');

const itemSchema = new mongoose.Schema(
  {
    itemId: {
      type: String,
      unique: true,
      trim: true,
    },
    serialNumber: {
      type: String,
      trim: true,
    },
    model: {
      type: String,
      required: [true, 'Model is required'],
      trim: true,
    },
    brand: {
      type: String,
      required: [true, 'Brand is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ['Laptop', 'Desktop', 'Server', 'Monitor', 'Keyboard', 'Mouse', 'Printer', 'Other'],
    },
    status: {
      type: String,
      enum: ['Available', 'In-Use', 'Maintenance', 'Retired'],
      default: 'Available',
    },
    dateAcquired: {
      type: Date,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Auto-generate itemId if not provided
itemSchema.pre('save', function (next) {
  if (!this.itemId) {
    this.itemId = 'ITEM-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  }
  next();
});

module.exports = mongoose.model('Item', itemSchema);
