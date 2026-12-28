const express = require('express');
const path = require('path');
const app = express();

// ─── PORT (Render sets this automatically) ───
const PORT = process.env.PORT || 3000;

// ─── YOUR API KEY ───
// You will get this from PropLine (see Part 4)
const PROPLINE_API_KEY = process.env.PROPLINE_API_KEY || 'YOUR_KEY_HERE';

// ─── Serve static files (HTML, CSS, JS) ───
app.use(express.static(path.join(__dirname, 'public')));

// ─── API Route: Get events WITH odds for a league ───
// One call returns all games + all odds. Much more efficient than per-game calls.
app.get('/api/events', async (req, res) => {
  const league = req.query.league || 'nfl';

  const leagueMap = {
    'nfl': 'americanfootball_nfl',
    'nba': 'basketball_nba',
    'mlb': 'baseball_mlb',
    'ncaaf': 'americanfootball_ncaaf',
    'ncaam': 'basketball_ncaam',
    'ncaaw': 'basketball_ncaaw'
  };

  const sport = leagueMap[league];
  if (!sport) {
    return res.status(400).json({ error: 'Unknown league' });
  }

  try {
    // Bulk odds endpoint: returns all events for the sport with bookmakers attached
    const url = `https://api.prop-line.com/v1/sports/${sport}/odds`;
    const response = await fetch(url, {
      headers: { 'X-API-Key': PROPLINE_API_KEY }
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(`PropLine returned ${response.status}:`, errText);
      return res.status(502).json({ error: `PropLine error: ${response.status}` });
    }

    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('API Error:', err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});   

// ─── Start the server ───
app.listen(PORT, () => {
  console.log(`Parlay Wizard running on port ${PORT}`);
});   