const express = require('express');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const { auth, authorizeRole } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Vytvoření nové schůzky
router.post('/', auth, [
  body('clientId').isMongoId(),
  body('date').isISO8601(),
  body('duration').isInt({ min: 15, max: 240 }),
  body('type').isIn(['online', 'in-person'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { clientId, date, duration, type, notes, location } = req.body;

    // Kontrola, zda je uživatel terapeut
    if (req.user.role !== 'therapist') {
      return res.status(403).json({ message: 'Pouze terapeuti mohou vytvářet schůzky' });
    }

    // Kontrola, zda klient existuje
    const client = await User.findById(clientId);
    if (!client || client.role !== 'client') {
      return res.status(404).json({ message: 'Klient nenalezen' });
    }

    // Kontrola, zda je klient přiřazen k terapeutovi
    const therapistId = req.user._id.toString();
    let isAssigned = false;
    if (client.client && client.client.therapist) {
      isAssigned = client.client.therapist.toString() === therapistId;
    } else if (Array.isArray(client.assignedTherapist)) {
      isAssigned = client.assignedTherapist.map(id => id.toString()).includes(therapistId);
    }
    if (!isAssigned) {
      return res.status(403).json({ message: 'Klient není přiřazen k tomuto terapeutovi' });
    }

    // Kontrola dostupnosti termínu
    const existingAppointment = await Appointment.findOne({
      therapist: req.user._id,
      date: {
        $gte: new Date(date),
        $lt: new Date(new Date(date).getTime() + duration * 60000)
      },
      status: { $in: ['scheduled', 'confirmed'] }
    });

    if (existingAppointment) {
      return res.status(400).json({ message: 'Termín je již obsazen' });
    }

    const appointment = new Appointment({
      therapist: req.user._id,
      client: clientId,
      date: new Date(date),
      duration,
      type,
      notes,
      location
    });

    await appointment.save();

    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate('client', 'firstName lastName email')
      .populate('therapist', 'firstName lastName email');

    res.status(201).json(populatedAppointment);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
    console.log('CHYBA PRI VYTVORENI SCHUZKY:', error);
  }
});

// Získání všech schůzek (podle role)
router.get('/', auth, async (req, res) => {
  try {
    let appointments;
    
    if (req.user.role === 'therapist') {
      appointments = await Appointment.find({ therapist: req.user._id })
        .populate('client', 'firstName lastName email')
        .sort({ date: 1 });
    } else {
      appointments = await Appointment.find({ client: req.user._id })
        .populate('therapist', 'firstName lastName email')
        .sort({ date: 1 });
    }

    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání konkrétní schůzky
router.get('/:id', auth, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('client', 'firstName lastName email')
      .populate('therapist', 'firstName lastName email');

    if (!appointment) {
      return res.status(404).json({ message: 'Schůzka nenalezena' });
    }

    // Kontrola oprávnění
    if (req.user.role === 'therapist' && appointment.therapist._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }

    if (req.user.role === 'client' && appointment.client._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }

    res.json(appointment);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Aktualizace schůzky
router.put('/:id', auth, async (req, res) => {
  try {
    const { date, duration, type, notes, location, status } = req.body;
    
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Schůzka nenalezena' });
    }

    // Kontrola oprávnění
    if (req.user.role === 'therapist' && appointment.therapist.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }

    if (req.user.role === 'client' && appointment.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }

    // Aktualizace polí
    if (date) appointment.date = new Date(date);
    if (duration) appointment.duration = duration;
    if (type) appointment.type = type;
    if (notes !== undefined) appointment.notes = notes;
    if (location !== undefined) appointment.location = location;
    if (status) appointment.status = status;

    await appointment.save();

    const updatedAppointment = await Appointment.findById(appointment._id)
      .populate('client', 'firstName lastName email')
      .populate('therapist', 'firstName lastName email');

    res.json(updatedAppointment);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Zrušení schůzky
router.delete('/:id', auth, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Schůzka nenalezena' });
    }

    // Kontrola oprávnění
    if (req.user.role === 'therapist' && appointment.therapist.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }

    if (req.user.role === 'client' && appointment.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }

    await Appointment.findByIdAndDelete(req.params.id);
    res.json({ message: 'Schůzka byla zrušena' });
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

module.exports = router;