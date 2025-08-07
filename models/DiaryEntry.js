const mongoose = require('mongoose');

const diaryEntrySchema = new mongoose.Schema({
  client: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    required: true
  },
  mood: {
    type: String,
    enum: ['velmi špatná', 'špatná', 'neutrální', 'dobrá', 'velmi dobrá'],
    default: 'neutrální'
  },
  isPrivate: {
    type: Boolean,
    default: false
  },
  therapistNotes: {
    type: String,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Aktualizace updatedAt před uložením
diaryEntrySchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index pro rychlé vyhledávání
diaryEntrySchema.index({ client: 1, createdAt: -1 });

module.exports = mongoose.model('DiaryEntry', diaryEntrySchema);