const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  role: {
    type: String,
    enum: ['therapist', 'client'],
    default: 'client'
  },
  phone: {
    type: String,
    trim: true
  },
  dateOfBirth: {
    type: Date
  },
  assignedTherapist: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  assignedClients: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  patterns: [{
    title: String,
    description: String,
    category: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  notes: [{
    text: String,
    date: { type: Date, default: Date.now },
    therapist: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Hash hesla před uložením
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Metoda pro porovnání hesel
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Virtuální pole pro celé jméno
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Nastavení pro JSON serializaci
userSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    delete ret.password;
    return ret;
  }
});

module.exports = mongoose.model('User', userSchema);