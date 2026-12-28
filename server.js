const express = require('express');
const path = require('path');
const app = express();

// ─── PORT (Render sets this automatically) ───
const PORT = process.env.PORT || 3000;

// ─── YOUR API KEY ───
// You will get this from PropLine (see Part 4)
const PROPLINE_API_KEY = process.env.PROPLINE_API_KEY || 'YOUR_KEY_HERE';

// ─── SIMPLE IN-MEMORY CACHE ───
const cache = {};
const CACHE_TTL = 60000; // 60 seconds

function getCached(key) {
  if (cache[key] && Date.now() - cache[key].timestamp < CACHE_TTL) {
    return cache[key].data;
  }
  return null;
}

function setCache(key, data) {
  cache[key] = { data, timestamp: Date.now() };
}

// Clean up old cache entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  Object.keys(cache).forEach(k => {
    if (now - cache[k].timestamp > CACHE_TTL * 5) delete cache[k];
  });
}, 300000);   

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
    // Check cache first
  const cacheKey = `events_${sport}`;
  const cached = getCached(cacheKey);
  if (cached) {
    return res.json(cached);
  }   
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
	    setCache(cacheKey, data);   
    res.json(data);
  } catch (err) {
    console.error('API Error:', err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});   

// ─── API Route: Get player props for a specific event ───
// Frontend calls: /api/props?event_id=12345&league=nba
app.get('/api/props', async (req, res) => {
  const eventId = req.query.event_id;
  const league = req.query.league || 'nfl';

  if (!eventId) {
    return res.status(400).json({ error: 'event_id required' });
  }

  const leagueMap = {
    'nfl': 'americanfootball_nfl',
    'nba': 'basketball_nba',
    'mlb': 'baseball_mlb',
    'ncaaf': 'americanfootball_ncaaf',
    'ncaam': 'basketball_ncaam',
    'ncaaw': 'basketball_ncaaw'
  };

  const sport = leagueMap[league];

  // Market keys differ by sport
  const marketKeys = {
    'nfl': 'player_pass_yds,player_rush_yds,player_receptions,player_anytime_td,player_sacks',
    'nba': 'player_points,player_rebounds,player_assists',
    'mlb': 'pitcher_strikeouts,batter_hits,batter_home_runs,batter_rbi',
    'ncaaf': 'player_pass_yds,player_rush_yds,player_receptions,player_anytime_td',
    'ncaam': 'player_points,player_rebounds,player_assists',
    'ncaaw': 'player_points,player_rebounds,player_assists'
  };

  const markets = marketKeys[league] || '';
    const propsCacheKey = `props_${sport}_${eventId}`;
  const propsCached = getCached(propsCacheKey);
  if (propsCached) {
    return res.json(propsCached);
  }   

  try {
    const url = `https://api.prop-line.com/v1/sports/${sport}/events/${eventId}/odds?markets=${markets}`;
    const response = await fetch(url, {
      headers: { 'X-API-Key': PROPLINE_API_KEY }
    });

    if (!response.ok) {
      return res.status(502).json({ error: `PropLine error: ${response.status}` });
    }

    const data = await response.json();
	    setCache(propsCacheKey, data);   
    res.json(data);
  } catch (err) {
    console.error('Props Error:', err);
    res.status(500).json({ error: 'Failed to fetch props' });
  }
});   

// ─── API Route: Get live scores from ESPN (free, no key) ───
app.get('/api/scores', async (req, res) => {
  const league = req.query.league || 'nfl';

  const espnMap = {
    'nfl': 'football/nfl',
    'nba': 'basketball/nba',
    'mlb': 'baseball/mlb',
    'ncaaf': 'football/college-football',
    'ncaam': 'basketball/mens-college-basketball',
    'ncaaw': 'basketball/womens-college-basketball'
  };

  const path = espnMap[league];
  if (!path) return res.status(400).json({ error: 'Unknown league' });

  try {
    const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard`;
    const response = await fetch(url);
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('ESPN Error:', err);
    res.status(500).json({ error: 'Failed to fetch scores' });
  }
});   

// ─── Start the server ───
app.listen(PORT, () => {
  console.log(`Parlay Wizard running on port ${PORT}`);
});   