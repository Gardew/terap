const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'Přístup zamítnut - token chybí' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({ message: 'Neplatný token' });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Neplatný token' });
  }
};

const authorizeRole = (roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: 'Přístup zamítnut - nedostatečná oprávnění' 
      });
    }
    next();
  };
};

module.exports = { auth, authorizeRole };