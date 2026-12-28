// ─── STATE ───
let currentLeague = 'nfl';
let selectedLegs = []; // Array of { eventId, market, selection, odds, label }

// ─── DOM REFERENCES ───
const gamesContainer = document.getElementById('games-container');
const legCountEl = document.getElementById('leg-count');
const combinedOddsEl = document.getElementById('combined-odds');
const potentialPayoutEl = document.getElementById('potential-payout');
const stakeInput = document.getElementById('stake-input');
const clearBtn = document.getElementById('clear-parlay');
const selectedLegsEl = document.getElementById('selected-legs');

// ─── LEAGUE TAB CLICK HANDLERS ───
document.querySelectorAll('.league-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.league-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentLeague = btn.dataset.league;
    selectedLegs = [];
    updateParlayBar();
    renderSelectedLegs();
    loadEvents();
  });
});

// ─── LOAD EVENTS WITH ODDS FROM OUR SERVER ───
async function loadEvents() {
  gamesContainer.innerHTML = '<p class="loading">Loading games...</p>';

  try {
    const res = await fetch(`/api/events?league=${currentLeague}`);

    if (!res.ok) {
      const err = await res.json();
      gamesContainer.innerHTML = `<p class="loading">Error: ${err.error || res.status}</p>`;
      return;
    }

    const data = await res.json();

    if (!Array.isArray(data) || data.length === 0) {
      gamesContainer.innerHTML = '<p class="loading">No upcoming games found for this league.</p>';
      return;
    }

    // Sort by date (soonest first)
    data.sort((a, b) => new Date(a.commence_time) - new Date(b.commence_time));

    // Show only the next 10 games
    const games = data.slice(0, 10);
    renderGames(games);
  } catch (err) {
    console.error(err);
    gamesContainer.innerHTML = '<p class="loading">Error loading games. Check browser console (F12).</p>';
  }
}   

// ─── RENDER GAME CARDS WITH REAL ODDS ───
function renderGames(games) {
  gamesContainer.innerHTML = '';

  games.forEach(game => {
    const home = game.home_team || 'Home';
    const away = game.away_team || 'Away';
    const time = new Date(game.commence_time).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit'
    });

    // ─── EXTRACT BEST ODDS ACROSS ALL BOOKS ───
    const odds = extractBestOdds(game);

    const card = document.createElement('div');
    card.className = 'game-card';
    card.innerHTML = `
      <div class="game-header">
        <span class="game-time">${time}</span>
        <span class="game-teams-label">${away} at ${home}</span>
        <button class="props-toggle" data-event-id="${game.id}">Player Props ▾</button>
      </div>   
      <div class="odds-row" data-event-id="${game.id}">
        <div class="odds-group">
          <div class="odds-group-label">Moneyline</div>
          <button class="odds-btn" data-market="h2h" data-selection="away"
            data-odds="${odds.awayML}" data-american="${odds.awayMLAmerican}"
            data-book="${odds.awayMLBook}"
            data-label="${away} ML">
            ${away}<br><strong>${odds.awayMLAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Moneyline</div>
          <button class="odds-btn" data-market="h2h" data-selection="home"
            data-odds="${odds.homeML}" data-american="${odds.homeMLAmerican}"
            data-book="${odds.homeMLBook}"
            data-label="${home} ML">
            ${home}<br><strong>${odds.homeMLAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Spread</div>
          <button class="odds-btn" data-market="spreads" data-selection="away"
            data-odds="${odds.awaySpread}" data-american="${odds.awaySpreadAmerican}"
            data-book="${odds.awaySpreadBook}"
            data-label="${away} Spread">
            ${away} ${odds.awaySpreadLine}<br><strong>${odds.awaySpreadAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Spread</div>
          <button class="odds-btn" data-market="spreads" data-selection="home"
            data-odds="${odds.homeSpread}" data-american="${odds.homeSpreadAmerican}"
            data-book="${odds.homeSpreadBook}"
            data-label="${home} Spread">
            ${home} ${odds.homeSpreadLine}<br><strong>${odds.homeSpreadAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Total</div>
          <button class="odds-btn" data-market="totals" data-selection="over"
            data-odds="${odds.overTotal}" data-american="${odds.overTotalAmerican}"
            data-book="${odds.overTotalBook}"
            data-label="Over ${odds.totalLine}">
            Over ${odds.totalLine}<br><strong>${odds.overTotalAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Total</div>
          <button class="odds-btn" data-market="totals" data-selection="under"
            data-odds="${odds.underTotal}" data-american="${odds.underTotalAmerican}"
            data-book="${odds.underTotalBook}"
            data-label="Under ${odds.totalLine}">
            Under ${odds.totalLine}<br><strong>${odds.underTotalAmerican}</strong>
          </button>
        </div>
      </div>
    `;

    // Attach click handlers
    card.querySelectorAll('.odds-btn').forEach(btn => {
      btn.addEventListener('click', () => selectLeg(btn, game));
    });

    // Attach props toggle
    const propsToggle = card.querySelector('.props-toggle');
    if (propsToggle) {
      propsToggle.addEventListener('click', () => {
        toggleProps(game.id, currentLeague, card);
      });
    }   

    gamesContainer.appendChild(card);
  });
}   

// ─── EXTRACT BEST ODDS FROM PROPLINE BULK RESPONSE ───
// The response structure is:
// game.bookmakers[] → each has .key (book name) and .markets[]
// Each market has .key (e.g. "h2h", "spreads", "totals") and .outcomes[]
// Each outcome has: .name, .description (team/player), .price (american), .point (line)
function extractBestOdds(game) {
  const result = {
    awayML: 0, awayMLAmerican: 'N/A', awayMLBook: '',
    homeML: 0, homeMLAmerican: 'N/A', homeMLBook: '',
    awaySpread: 0, awaySpreadAmerican: 'N/A', awaySpreadBook: '', awaySpreadLine: '',
    homeSpread: 0, homeSpreadAmerican: 'N/A', homeSpreadBook: '', homeSpreadLine: '',
    overTotal: 0, overTotalAmerican: 'N/A', overTotalBook: '',
    underTotal: 0, underTotalAmerican: 'N/A', underTotalBook: '',
    totalLine: ''
  };

  const bookmakers = game.bookmakers || [];
  const home = game.home_team || '';
  const away = game.away_team || '';

  bookmakers.forEach(book => {
    const markets = book.markets || [];

    markets.forEach(market => {
      const outcomes = market.outcomes || [];

      if (market.key === 'h2h') {
        // Moneyline: find best (highest decimal) price for each team
        outcomes.forEach(o => {
          const decimal = americanToDecimal(o.price);
          if (o.description === away && decimal > result.awayML) {
            result.awayML = decimal;
            result.awayMLAmerican = formatAmerican(o.price);
            result.awayMLBook = book.title || book.key;
          }
          if (o.description === home && decimal > result.homeML) {
            result.homeML = decimal;
            result.homeMLAmerican = formatAmerican(o.price);
            result.homeMLBook = book.title || book.key;
          }
        });
      }

      if (market.key === 'spreads') {
        outcomes.forEach(o => {
          const decimal = americanToDecimal(o.price);
          if (o.description === away && decimal > result.awaySpread) {
            result.awaySpread = decimal;
            result.awaySpreadAmerican = formatAmerican(o.price);
            result.awaySpreadBook = book.title || book.key;
            result.awaySpreadLine = o.point !== undefined ? `${o.point}` : '';
          }
          if (o.description === home && decimal > result.homeSpread) {
            result.homeSpread = decimal;
            result.homeSpreadAmerican = formatAmerican(o.price);
            result.homeSpreadBook = book.title || book.key;
            result.homeSpreadLine = o.point !== undefined ? `${o.point}` : '';
          }
        });
      }

      if (market.key === 'totals') {
        outcomes.forEach(o => {
          const decimal = americanToDecimal(o.price);
          if (o.name === 'Over') {
            result.totalLine = o.point !== undefined ? o.point : '';
            if (decimal > result.overTotal) {
              result.overTotal = decimal;
              result.overTotalAmerican = formatAmerican(o.price);
              result.overTotalBook = book.title || book.key;
            }
          }
          if (o.name === 'Under') {
            result.totalLine = o.point !== undefined ? o.point : '';
            if (decimal > result.underTotal) {
              result.underTotal = decimal;
              result.underTotalAmerican = formatAmerican(o.price);
              result.underTotalBook = book.title || book.key;
            }
          }
        });
      }
    });
  });

  return result;
}

// ─── ODDS CONVERSION HELPERS ───
function americanToDecimal(american) {
  if (american >= 100) {
    return 1 + (american / 100);
  } else if (american <= -100) {
    return 1 + (100 / Math.abs(american));
  }
  return 2.0; // default even
}

function formatAmerican(american) {
  if (american > 0) return `+${american}`;
  return `${american}`;
}   

// ─── SELECT A LEG ───
function selectLeg(btn, game) {
  const eventId = btn.closest('.odds-row').dataset.eventId;
  const market = btn.dataset.market;
  const selection = btn.dataset.selection;
  const label = btn.dataset.label;
  const odds = parseFloat(btn.dataset.odds) || 1.91;   

  // Remove previously selected leg from same game (one leg per game)
  selectedLegs = selectedLegs.filter(l => l.eventId !== eventId);

  // Toggle: if already selected, remove it
  const alreadySelected = selectedLegs.find(l => l.eventId === eventId && l.market === market && l.selection === selection);
  if (alreadySelected) {
    selectedLegs = selectedLegs.filter(l => !(l.eventId === eventId && l.market === market && l.selection === selection));
    // Remove visual selection
    document.querySelectorAll(`.odds-row[data-event-id="${eventId}"] .odds-btn`).forEach(b => b.classList.remove('selected'));
  } else {
    selectedLegs.push({ eventId, market, selection, odds, label });
    // Update visual: highlight this button, unhighlight others in same game
    document.querySelectorAll(`.odds-row[data-event-id="${eventId}"] .odds-btn`).forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
  }

  updateParlayBar();
  renderSelectedLegs();
}

// ─── UPDATE PARLAY BAR ───
function updateParlayBar() {
  legCountEl.textContent = `${selectedLegs.length} leg${selectedLegs.length !== 1 ? 's' : ''}`;

  if (selectedLegs.length === 0) {
    combinedOddsEl.textContent = '+0';
    potentialPayoutEl.textContent = '$0.00';
    return;
  }

  // Convert all to decimal odds and multiply
  let decimalProduct = 1;
  selectedLegs.forEach(leg => {
    decimalProduct *= leg.odds;
  });

  // Convert to American odds for display
  const american = decimalToAmerican(decimalProduct);
  combinedOddsEl.textContent = american;

  // Payout
  const stake = parseFloat(stakeInput.value) || 0;
  const payout = stake * decimalProduct;
  potentialPayoutEl.textContent = `$${payout.toFixed(2)}`;
}

// ─── CONVERT DECIMAL → AMERICAN ODDS ───
function decimalToAmerican(decimal) {
  if (decimal >= 2) {
    return `+${Math.round((decimal - 1) * 100)}`;
  } else {
    return `-${Math.round(100 / (decimal - 1))}`;
  }
}

// ─── RENDER SELECTED LEGS LIST ───
function renderSelectedLegs() {
  selectedLegsEl.innerHTML = '';
  selectedLegs.forEach((leg, i) => {
    const div = document.createElement('div');
    div.className = 'leg-item';
    div.innerHTML = `
      <span>${leg.label} (${decimalToAmerican(leg.odds)})</span>
      <span class="leg-remove" data-index="${i}">✕</span>
    `;
    div.querySelector('.leg-remove').addEventListener('click', () => {
      selectedLegs.splice(i, 1);
      updateParlayBar();
      renderSelectedLegs();
      // Remove visual highlight
      document.querySelectorAll(`.odds-row[data-event-id="${leg.eventId}"] .odds-btn`).forEach(b => b.classList.remove('selected'));
    });
    selectedLegsEl.appendChild(div);
  });
}

// ─── CLEAR PARLAY ───
clearBtn.addEventListener('click', () => {
  selectedLegs = [];
  updateParlayBar();
  renderSelectedLegs();
  document.querySelectorAll('.odds-btn').forEach(b => b.classList.remove('selected'));
});

// ─── STAKE INPUT CHANGE ───
stakeInput.addEventListener('input', updateParlayBar);

// ─── TOGGLE PLAYER PROPS FOR A GAME ───
async function toggleProps(eventId, league, containerEl) {
  const propsDiv = containerEl.querySelector('.props-section');

  // If already open, close it
  if (propsDiv && propsDiv.classList.contains('open')) {
    propsDiv.classList.remove('open');
    return;
  }

  // If not yet loaded, fetch it
  if (!propsDiv) {
    const newDiv = document.createElement('div');
    newDiv.className = 'props-section loading-props';
    newDiv.innerHTML = '<p class="loading">Loading player props...</p>';
    containerEl.appendChild(newDiv);

    try {
      const res = await fetch(`/api/props?event_id=${eventId}&league=${league}`);
      if (!res.ok) {
        newDiv.innerHTML = '<p class="loading">No props available.</p>';
        return;
      }
      const data = await res.json();
      renderProps(newDiv, data, eventId, league);
    } catch (err) {
      newDiv.innerHTML = '<p class="loading">Error loading props.</p>';
    }
  } else {
    propsDiv.classList.add('open');
  }
}

// ─── RENDER PLAYER PROPS ───
function renderProps(container, data, eventId, league) {
  const bookmakers = data.bookmakers || [];
  if (bookmakers.length === 0) {
    container.innerHTML = '<p class="loading">No props available for this game.</p>';
    return;
  }

  // Collect all unique prop markets across all books
  // Structure: { marketKey: { label, players: [{ name, overLine, overPrice, underLine, underPrice, book }] } }
  const propsByMarket = {};

  bookmakers.forEach(book => {
    const markets = book.markets || [];
    markets.forEach(market => {
      const outcomes = market.outcomes || [];
      if (!propsByMarket[market.key]) {
        propsByMarket[market.key] = { players: {} };
      }

      outcomes.forEach(o => {
        const playerName = o.description || 'Unknown';
        if (!propsByMarket[market.key].players[playerName]) {
          propsByMarket[market.key].players[playerName] = {
            overLine: null, overPrice: null, underLine: null, underPrice: null, book: ''
          };
        }

        const decimal = americanToDecimal(o.price);
        if (o.name === 'Over') {
          const p = propsByMarket[market.key].players[playerName];
          if (p.overPrice === null || decimal > p.overPrice) {
            p.overLine = o.point;
            p.overPrice = decimal;
            p.book = book.title || book.key;
          }
        }
        if (o.name === 'Under') {
          const p = propsByMarket[market.key].players[playerName];
          if (p.underPrice === null || decimal > p.underPrice) {
            p.underLine = o.point;
            p.underPrice = decimal;
            p.book = book.title || book.key;
          }
        }
      });
    });
  });

  // Build HTML
  let html = '';
  const marketLabels = {
    'player_points': 'Points', 'player_rebounds': 'Rebounds', 'player_assists': 'Assists',
    'player_pass_yds': 'Passing Yds', 'player_rush_yds': 'Rushing Yds',
    'player_receptions': 'Receptions', 'player_anytime_td': 'Anytime TD',
    'player_sacks': 'Sacks', 'pitcher_strikeouts': 'Pitcher Ks',
    'batter_hits': 'Batter Hits', 'batter_home_runs': 'Batter HRs', 'batter_rbi': 'Batter RBI'
  };

  Object.keys(propsByMarket).forEach(marketKey => {
    const label = marketLabels[marketKey] || marketKey;
    const players = Object.entries(propsByMarket[marketKey].players);

    // Sort players by over price (best first), show top 5
    players.sort((a, b) => (b[1].overPrice || 0) - (a[1].overPrice || 0));
    const topPlayers = players.slice(0, 5);

    html += `<div class="props-market">`;
    html += `<div class="props-market-label">${label}</div>`;

    topPlayers.forEach(([playerName, p]) => {
      const overAmerican = p.overPrice ? decimalToAmerican(p.overPrice) : 'N/A';
      const underAmerican = p.underPrice ? decimalToAmerican(p.underPrice) : 'N/A';
      const line = p.overLine !== null ? p.overLine : '';

      html += `
        <div class="prop-row">
          <span class="prop-player">${playerName}</span>
          <button class="odds-btn prop-btn" data-event-id="${eventId}" data-market="${marketKey}"
            data-selection="over" data-odds="${p.overPrice || ''}" data-label="${playerName} Over ${line}">
            O ${line} <strong>${overAmerican}</strong>
          </button>
          <button class="odds-btn prop-btn" data-event-id="${eventId}" data-market="${marketKey}"
            data-selection="under" data-odds="${p.underPrice || ''}" data-label="${playerName} Under ${line}">
            U ${line} <strong>${underAmerican}</strong>
          </button>
        </div>
      `;
    });

    html += `</div>`;
  });

  container.innerHTML = html;
  container.classList.add('open');
  container.classList.remove('loading-props');

  // Attach click handlers to prop buttons
  container.querySelectorAll('.prop-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const eventId = btn.dataset.eventId;
      const market = btn.dataset.market;
      const selection = btn.dataset.selection;
      const odds = parseFloat(btn.dataset.odds) || 1.91;
      const label = btn.dataset.label;

      // One leg per game (same as main odds)
      selectedLegs = selectedLegs.filter(l => l.eventId !== eventId);

      const alreadySelected = selectedLegs.find(l => l.eventId === eventId && l.market === market && l.selection === selection);
      if (alreadySelected) {
        selectedLegs = selectedLegs.filter(l => !(l.eventId === eventId && l.market === market && l.selection === selection));
        container.querySelectorAll('.prop-btn').forEach(b => b.classList.remove('selected'));
      } else {
        selectedLegs.push({ eventId, market, selection, odds, label });
        container.querySelectorAll('.prop-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
      }

      updateParlayBar();
      renderSelectedLegs();
    });
  });
}   

// ─── FETCH LIVE SCORES AND ANNOTATE GAME CARDS ───
async function updateScores() {
  try {
    const res = await fetch(`/api/scores?league=${currentLeague}`);
    if (!res.ok) return;
    const data = await res.json();

    const events = data.events || [];
    const scoreMap = {}; // eventId → { status, score, clock }

    events.forEach(evt => {
      const status = evt.status?.type?.shortDetail || '';
      const awayScore = evt.competitions?.[0]?.competitors?.find(c => c.homeAway === 'away')?.score;
      const homeScore = evt.competitions?.[0]?.competitors?.find(c => c.homeAway === 'home')?.score;
      scoreMap[evt.id] = {
        status: status,
        score: `${awayScore} - ${homeScore}`,
        isLive: evt.status?.type?.state === 'in',
        isFinal: evt.status?.type?.state === 'post'
      };
    });

    // Annotate game cards
    document.querySelectorAll('.game-card').forEach(card => {
      const eventId = card.querySelector('.odds-row')?.dataset.eventId;
      if (!eventId) return;

      // ESPN event IDs and PropLine event IDs are different.
      // Match by team names instead:
      const teamsLabel = card.querySelector('.game-teams-label')?.textContent || '';
      const match = events.find(evt => {
        const away = evt.competitions?.[0]?.competitors?.find(c => c.homeAway === 'away')?.team?.displayName || '';
        const home = evt.competitions?.[0]?.competitors?.find(c => c.homeAway === 'home')?.team?.displayName || '';
        return teamsLabel.includes(away) && teamsLabel.includes(home);
      });

      if (!match) return;

      const s = match.status?.type;
      const awayScore = match.competitions?.[0]?.competitors?.find(c => c.homeAway === 'away')?.score || '0';
      const homeScore = match.competitions?.[0]?.competitors?.find(c => c.homeAway === 'home')?.score || '0';

      // Remove old score badge if exists
      const oldBadge = card.querySelector('.score-badge');
      if (oldBadge) oldBadge.remove();

      if (s.state === 'in') {
        const badge = document.createElement('div');
        badge.className = 'score-badge live';
        badge.textContent = `● LIVE  ${s.shortDetail}  ${awayScore} - ${homeScore}`;
        card.querySelector('.game-header').prepend(badge);
      } else if (s.state === 'post') {
        const badge = document.createElement('div');
        badge.className = 'score-badge final';
        badge.textContent = `FINAL  ${awayScore} - ${homeScore}`;
        card.querySelector('.game-header').prepend(badge);

        // Disable odds buttons for finished games
        card.querySelectorAll('.odds-btn').forEach(btn => {
          btn.disabled = true;
          btn.style.opacity = '0.4';
          btn.style.cursor = 'not-allowed';
        });
      }
    });
  } catch (err) {
    console.error('Score update error:', err);
  }
}   

// ─── INITIAL LOAD ───
loadEvents();       // After rendering games, fetch live scores to annotate them
    updateScores();   
	// Auto-refresh scores every 30 seconds
setInterval(updateScores, 30000);   