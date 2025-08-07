const express = require('express');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const { auth, authorizeRole } = require('../middleware/auth');

const router = express.Router();

// Získání všech klientů (pouze pro terapeuty)
router.get('/', auth, authorizeRole(['therapist']), async (req, res) => {
  try {
    const clients = await User.find({ role: 'client' })
      .select('firstName lastName email assignedTherapist patterns');
    res.json(clients);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání profilu klienta
router.get('/profile', auth, authorizeRole(['client']), async (req, res) => {
  try {
    const client = await User.findById(req.user._id)
      .populate('assignedTherapist', 'firstName lastName email');
    
    res.json(client);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Aktualizace profilu klienta
router.put('/profile', auth, authorizeRole(['client']), async (req, res) => {
  try {
    const { firstName, lastName, phone, dateOfBirth } = req.body;
    
    const client = await User.findById(req.user._id);
    client.firstName = firstName || client.firstName;
    client.lastName = lastName || client.lastName;
    client.phone = phone || client.phone;
    client.dateOfBirth = dateOfBirth || client.dateOfBirth;
    
    await client.save();
    
    res.json(client);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání schůzek klienta
router.get('/appointments', auth, authorizeRole(['client']), async (req, res) => {
  try {
    const appointments = await Appointment.find({ client: req.user._id })
      .populate('therapist', 'firstName lastName email')
      .sort({ date: 1 });

    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání terapeuta klienta
router.get('/therapist', auth, authorizeRole(['client']), async (req, res) => {
  try {
    const client = await User.findById(req.user._id)
      .populate('assignedTherapist', 'firstName lastName email');
    
    if (!client.assignedTherapist) {
      return res.status(404).json({ message: 'Nemáte přiřazeného terapeuta' });
    }
    
    res.json(client.assignedTherapist);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání vzorců klienta
router.get('/patterns', auth, authorizeRole(['client']), async (req, res) => {
  try {
    const client = await User.findById(req.user._id);
    res.json(client.patterns);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání volných klientů (bez přiřazeného terapeuta)
router.get('/unassigned', auth, authorizeRole(['therapist']), async (req, res) => {
  try {
    console.log('--- ZACATEK /api/clients/unassigned ---');
    const query = {
      role: 'client',
      $or: [
        { assignedTherapist: { $exists: false } },
        { assignedTherapist: null },
        {
          $and: [
            { assignedTherapist: { $type: 4 } },
            { $expr: { $eq: [ { $size: "$assignedTherapist" }, 0 ] } }
          ]
        }
      ]
    };
    console.log('Dotaz na volné klienty:', JSON.stringify(query, null, 2));
    const clients = await User.find(query).select('firstName lastName email patterns assignedTherapist');
    console.log('VOLNI KLIENTI nalezeni:', clients);
    res.json(clients);
  } catch (error) {
    console.error('CHYBA PRI ZISKAVANI VOLNYCH KLIENTU:', error);
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

module.exports = router;