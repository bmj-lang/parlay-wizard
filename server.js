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

// ─── API Route: Get events for a league ───
// The frontend will call: /api/events?league=nfl
app.get('/api/events', async (req, res) => {
  const league = req.query.league || 'nfl';

  // Map our league names to PropLine's sport codes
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
    const url = `https://api.prop-line.com/v1/sports/${sport}/events`;
    const response = await fetch(url, {
      headers: { 'apiKey': PROPLINE_API_KEY }
    });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('API Error:', err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// ─── API Route: Get odds for a specific event ───
// The frontend will call: /api/odds?event_id=12345
app.get('/api/odds', async (req, res) => {
  const eventId = req.query.event_id;
  if (!eventId) {
    return res.status(400).json({ error: 'event_id required' });
  }

  try {
    const url = `https://api.prop-line.com/v1/events/${eventId}/odds`;
    const response = await fetch(url, {
      headers: { 'apiKey': PROPLINE_API_KEY }
    });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('Odds Error:', err);
    res.status(500).json({ error: 'Failed to fetch odds' });
  }
});

// ─── Start the server ───
app.listen(PORT, () => {
  console.log(`Parlay Wizard running on port ${PORT}`);
});   