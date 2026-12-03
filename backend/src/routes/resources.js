const express = require('express');
const { EXAMS } = require('../config/exams');
const {
  fetchGateOverflowReleases,
  fetchWikipediaConcept,
  fetchPubChemCompound,
  fetchArxivReferences,
} = require('../services/externalResourcesService');

const router = express.Router();

router.get('/catalog', (req, res) => {
  res.json({ exams: EXAMS });
});

router.get('/gate-overflow', async (req, res) => {
  try {
    const branch = req.query.branch || '';
    const data = await fetchGateOverflowReleases(branch);
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch GATEOverflow releases', detail: err.message });
  }
});

router.get('/wikipedia', async (req, res) => {
  try {
    const q = req.query.q || '';
    if (!q.trim()) return res.status(400).json({ error: 'Query parameter q is required' });
    const result = await fetchWikipediaConcept(q);
    if (!result) return res.status(404).json({ error: 'No Wikipedia article found' });
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: 'Wikipedia lookup failed', detail: err.message });
  }
});

router.get('/pubchem', async (req, res) => {
  try {
    const name = req.query.name || '';
    if (!name.trim()) return res.status(400).json({ error: 'Query parameter name is required' });
    const result = await fetchPubChemCompound(name);
    if (!result) return res.status(404).json({ error: 'Compound not found in PubChem' });
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: 'PubChem lookup failed', detail: err.message });
  }
});

router.get('/arxiv', async (req, res) => {
  try {
    const q = req.query.q || '';
    if (!q.trim()) return res.status(400).json({ error: 'Query parameter q is required' });
    const entries = await fetchArxivReferences(q, Number(req.query.limit) || 4);
    res.json({ count: entries.length, entries });
  } catch (err) {
    res.status(502).json({ error: 'arXiv lookup failed', detail: err.message });
  }
});

module.exports = router;
