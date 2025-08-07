const express = require('express');
const DiaryEntry = require('../models/DiaryEntry');
const { auth, authorizeRole } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Vytvoření nového deníkového záznamu
router.post('/', auth, authorizeRole(['client']), [
  body('content').notEmpty().trim(),
  body('mood').isIn(['velmi špatná', 'špatná', 'neutrální', 'dobrá', 'velmi dobrá']),
  body('isPrivate').isBoolean().optional()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { content, mood, isPrivate } = req.body;

    const diaryEntry = new DiaryEntry({
      client: req.user._id,
      content,
      mood,
      isPrivate: isPrivate || false
    });

    await diaryEntry.save();
    res.status(201).json(diaryEntry);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání všech deníkových záznamů klienta
router.get('/', auth, authorizeRole(['client']), async (req, res) => {
  try {
    const { page = 1, limit = 10, mood, startDate, endDate } = req.query;
    
    let query = { client: req.user._id };
    
    if (mood) {
      query.mood = mood;
    }
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const diaryEntries = await DiaryEntry.find(query)
      .sort({ date: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await DiaryEntry.countDocuments(query);

    res.json({
      entries: diaryEntries,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání konkrétního deníkového záznamu
router.get('/:id', auth, async (req, res) => {
  try {
    const diaryEntry = await DiaryEntry.findById(req.params.id);
    
    if (!diaryEntry) {
      return res.status(404).json({ message: 'Záznam nenalezen' });
    }

    // Kontrola oprávnění
    if (req.user.role === 'client' && diaryEntry.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }

    if (req.user.role === 'therapist') {
      // Kontrola, zda je klient přiřazen k terapeutovi
      const client = await require('../models/User').findById(diaryEntry.client);
      if (!client || client.client.therapist.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Přístup zamítnut' });
      }
    }

    res.json(diaryEntry);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Aktualizace deníkového záznamu
router.put('/:id', auth, authorizeRole(['client']), [
  body('title').notEmpty().trim().optional(),
  body('content').notEmpty().trim().optional(),
  body('mood').isIn(['velmi špatná', 'špatná', 'neutrální', 'dobrá', 'velmi dobrá']).optional(),
  body('tags').isArray().optional(),
  body('isPrivate').isBoolean().optional()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const diaryEntry = await DiaryEntry.findById(req.params.id);
    
    if (!diaryEntry) {
      return res.status(404).json({ message: 'Záznam nenalezen' });
    }

    if (diaryEntry.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }

    const { title, content, mood, tags, isPrivate } = req.body;

    if (title) diaryEntry.title = title;
    if (content) diaryEntry.content = content;
    if (mood) diaryEntry.mood = mood;
    if (tags !== undefined) diaryEntry.tags = tags;
    if (isPrivate !== undefined) diaryEntry.isPrivate = isPrivate;

    await diaryEntry.save();
    res.json(diaryEntry);
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Smazání deníkového záznamu
router.delete('/:id', auth, authorizeRole(['client']), async (req, res) => {
  try {
    const diaryEntry = await DiaryEntry.findById(req.params.id);
    
    if (!diaryEntry) {
      return res.status(404).json({ message: 'Záznam nenalezen' });
    }

    if (diaryEntry.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Přístup zamítnut' });
    }

    await DiaryEntry.findByIdAndDelete(req.params.id);
    res.json({ message: 'Záznam byl smazán' });
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

// Získání statistik deníku
router.get('/stats/summary', auth, authorizeRole(['client']), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    let query = { client: req.user._id };
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const totalEntries = await DiaryEntry.countDocuments(query);
    
    const moodStats = await DiaryEntry.aggregate([
      { $match: query },
      { $group: { _id: '$mood', count: { $sum: 1 } } }
    ]);

    const recentEntries = await DiaryEntry.find(query)
      .sort({ date: -1 })
      .limit(5);

    res.json({
      totalEntries,
      moodStats,
      recentEntries
    });
  } catch (error) {
    res.status(500).json({ message: 'Chyba serveru', error: error.message });
  }
});

module.exports = router;