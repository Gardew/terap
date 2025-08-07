const express = require('express');
const User = require('../models/User');
const DiaryEntry = require('../models/DiaryEntry');
const { auth, authorizeRole } = require('../middleware/auth');

const router = express.Router();

// Získání klientů terapeuta
router.get('/clients', auth, authorizeRole(['therapist']), async (req, res) => {
  try {
    const therapist = await User.findById(req.user._id).populate({
      path: 'assignedClients',
      select: 'firstName lastName email patterns'
    });
    res.json(therapist.assignedClients);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});
// Uložení poznámky ke klientovi
router.post('/clients/:clientId/notes', auth, authorizeRole(['therapist']), async (req, res) => {
  try {
    const { clientId } = req.params;
    const { note } = req.body;
    if (!note || !note.trim()) {
      return res.status(400).json({ message: 'Poznámka nesmí být prázdná' });
    }
    // Ověření, že terapeut je přiřazený ke klientovi
    const client = await User.findById(clientId);
    if (!client || !client.assignedTherapist || client.assignedTherapist.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }
    // Přidej poznámku do pole notes (musí být v modelu User)
    await User.findByIdAndUpdate(clientId, {
      $push: {
        notes: {
          text: note,
          date: new Date(),
          therapist: req.user._id
        }
      }
    });
    res.json({ message: 'Poznámka uložena' });
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání všech poznámek klienta
router.get('/clients/:clientId/notes', auth, authorizeRole(['therapist']), async (req, res) => {
  try {
    const { clientId } = req.params;
    const client = await User.findById(clientId);
    if (!client || client.role !== 'client') {
      return res.status(404).json({ message: 'Klient nenalezen' });
    }
    if (!client.assignedTherapist || client.assignedTherapist.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }
    // Vrátíme poznámky seřazené od nejnovější
    const notes = (client.notes || []).sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(notes);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání detailů klienta
router.get('/clients/:clientId', auth, authorizeRole(['therapist']), async (req, res) => {
  try {
    const client = await User.findById(req.params.clientId);
    if (!client || client.role !== 'client') {
      return res.status(404).json({ message: 'Klient nenalezen' });
    }
    if (!client.assignedTherapist || client.assignedTherapist.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }
    res.json(client);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání deníku klienta
router.get('/clients/:clientId/diary', auth, authorizeRole(['therapist']), async (req, res) => {
  try {
    const { clientId } = req.params;
    const client = await User.findById(clientId);
    if (!client) {
      return res.status(404).json({ message: 'Klient nenalezen' });
    }
    if (!client.assignedTherapist || client.assignedTherapist.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }
    const diaryEntries = await require('../models/DiaryEntry').find({ client: clientId }).sort({ date: -1 });
    res.json(diaryEntries);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Přiřazení klienta k terapeutovi
router.post('/clients/assign', auth, authorizeRole(['therapist']), async (req, res) => {
  try {
    const { clientId } = req.body;
    const therapistId = req.user._id;

    // Najdi klienta
    const client = await User.findById(clientId);
    if (!client || client.role !== 'client') {
      return res.status(404).json({ message: 'Klient nenalezen' });
    }

    // Nastav terapeuta u klienta
    client.assignedTherapist = therapistId;
    await client.save();

    // Přidej klienta do seznamu terapeuta (pokud tam ještě není)
    const therapist = await User.findById(therapistId);
    if (!therapist.assignedClients.includes(clientId)) {
      therapist.assignedClients.push(clientId);
      await therapist.save();
    }

    res.json({ message: 'Klient úspěšně přiřazen' });
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

module.exports = router;