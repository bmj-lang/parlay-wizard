// ─── STATE ───
let currentLeague = 'nfl';
let selectedLegs = [];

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
      if (currentLeague === 'ncaaw') {
        gamesContainer.innerHTML = `
          <div class="coming-soon">
            <h3>NCAAW Odds Coming Soon</h3>
            <p>Women's college basketball odds are not yet available on the free tier.</p>
            <p class="coming-soon-sub">Check back during the season when books add NCAAW markets.</p>
          </div>
        `;
      } else {
        gamesContainer.innerHTML = '<p class="loading">No upcoming games found for this league right now. Try again during the season.</p>';
      }
      return;
    }

    data.sort((a, b) => new Date(a.commence_time) - new Date(b.commence_time));
    const games = data.slice(0, 10);
    renderGames(games);
    updateScores();
  } catch (err) {
    console.error(err);
    gamesContainer.innerHTML = '<p class="loading">Error loading games. Check browser console (F12).</p>';
  }
}

// ─── RENDER GAME CARDS WITH REAL ODDS + EV BADGES ───
function renderGames(games) {
  gamesContainer.innerHTML = '';

  games.forEach(game => {
    const home = game.home_team || 'Home';
    const away = game.away_team || 'Away';
    const time = new Date(game.commence_time).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit'
    });

    const odds = extractBestOdds(game);

    const card = document.createElement('div');
    card.className = 'game-card';
    card.innerHTML = `
      <div class="game-header">
        <span class="game-time">${time}</span>
        <span class="game-teams-label">
          <img class="team-logo" src="https://a.espncdn.com/i/teamlogos/${currentLeague}/500/${awayAbbrev(away)}.png" alt="">
          ${away} at ${home}
          <img class="team-logo" src="https://a.espncdn.com/i/teamlogos/${currentLeague}/500/${homeAbbrev(home)}.png" alt="">
        </span>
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
            <span class="ev-badge ${odds.awayMLEV >= 0 ? 'ev-pos' : 'ev-neg'}">${odds.awayMLEV >= 0 ? '+' : ''}${odds.awayMLEV.toFixed(1)}%</span>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Moneyline</div>
          <button class="odds-btn" data-market="h2h" data-selection="home"
            data-odds="${odds.homeML}" data-american="${odds.homeMLAmerican}"
            data-book="${odds.homeMLBook}"
            data-label="${home} ML">
            ${home}<br><strong>${odds.homeMLAmerican}</strong>
            <span class="ev-badge ${odds.homeMLEV >= 0 ? 'ev-pos' : 'ev-neg'}">${odds.homeMLEV >= 0 ? '+' : ''}${odds.homeMLEV.toFixed(1)}%</span>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Spread</div>
          <button class="odds-btn" data-market="spreads" data-selection="away"
            data-odds="${odds.awaySpread}" data-american="${odds.awaySpreadAmerican}"
            data-book="${odds.awaySpreadBook}"
            data-label="${away} Spread">
            ${away} ${odds.awaySpreadLine}<br><strong>${odds.awaySpreadAmerican}</strong>
            <span class="ev-badge ${odds.awaySpreadEV >= 0 ? 'ev-pos' : 'ev-neg'}">${odds.awaySpreadEV >= 0 ? '+' : ''}${odds.awaySpreadEV.toFixed(1)}%</span>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Spread</div>
          <button class="odds-btn" data-market="spreads" data-selection="home"
            data-odds="${odds.homeSpread}" data-american="${odds.homeSpreadAmerican}"
            data-book="${odds.homeSpreadBook}"
            data-label="${home} Spread">
            ${home} ${odds.homeSpreadLine}<br><strong>${odds.homeSpreadAmerican}</strong>
            <span class="ev-badge ${odds.homeSpreadEV >= 0 ? 'ev-pos' : 'ev-neg'}">${odds.homeSpreadEV >= 0 ? '+' : ''}${odds.homeSpreadEV.toFixed(1)}%</span>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Total</div>
          <button class="odds-btn" data-market="totals" data-selection="over"
            data-odds="${odds.overTotal}" data-american="${odds.overTotalAmerican}"
            data-book="${odds.overTotalBook}"
            data-label="Over ${odds.totalLine}">
            Over ${odds.totalLine}<br><strong>${odds.overTotalAmerican}</strong>
            <span class="ev-badge ${odds.overTotalEV >= 0 ? 'ev-pos' : 'ev-neg'}">${odds.overTotalEV >= 0 ? '+' : ''}${odds.overTotalEV.toFixed(1)}%</span>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Total</div>
          <button class="odds-btn" data-market="totals" data-selection="under"
            data-odds="${odds.underTotal}" data-american="${odds.underTotalAmerican}"
            data-book="${odds.underTotalBook}"
            data-label="Under ${odds.totalLine}">
            Under ${odds.totalLine}<br><strong>${odds.underTotalAmerican}</strong>
            <span class="ev-badge ${odds.underTotalEV >= 0 ? 'ev-pos' : 'ev-neg'}">${odds.underTotalEV >= 0 ? '+' : ''}${odds.underTotalEV.toFixed(1)}%</span>
          </button>
        </div>
      </div>
      ${(() => {
        const totalArb = detectArbitrage(odds.overTotal, odds.underTotal, odds.overTotalBook, odds.underTotalBook);
        const mlArb = detectArbitrage(odds.homeML, odds.awayML, odds.homeMLBook, odds.awayMLBook);
        const bestArb = totalArb && mlArb
          ? (parseFloat(totalArb.profitPct) > parseFloat(mlArb.profitPct) ? totalArb : mlArb)
          : (totalArb || mlArb);
        if (!bestArb) return '';
        return `
          <div class="arb-badge">
            <span class="arb-label">⚡ ARB +${bestArb.profitPct}%</span>
            <span class="arb-detail">
              Bet $${bestArb.stakeA} on ${bestArb.bookA} + $${bestArb.stakeB} on ${bestArb.bookB}
              → Guaranteed payout: $${bestArb.guaranteedPayout}
            </span>
          </div>
        `;
      })()}
    `;

    card.querySelectorAll('.odds-btn').forEach(btn => {
      btn.addEventListener('click', () => selectLeg(btn, game));
    });

    const propsToggle = card.querySelector('.props-toggle');
    if (propsToggle) {
      propsToggle.addEventListener('click', () => {
        toggleProps(game.id, currentLeague, card);
      });
    }

    // ─── LINE MOVEMENT: check stored lines and show badge ───
    const stored = getStoredLines();
    const prev = stored[game.id];
    if (prev && Date.now() - prev.timestamp > 5 * 60 * 1000) {
      const header = card.querySelector('.game-header');
      const movements = [];
      if (odds.awayMLAmerican !== prev.awayML) movements.push('ML');
      if (odds.homeMLAmerican !== prev.homeML) movements.push('ML');
      if (odds.awaySpreadAmerican !== prev.awaySpread) movements.push('Spread');
      if (odds.homeSpreadAmerican !== prev.homeSpread) movements.push('Spread');
      if (odds.overTotalAmerican !== prev.overTotal) movements.push('Total');
      if (odds.underTotalAmerican !== prev.underTotal) movements.push('Total');
      const uniqueMovements = [...new Set(movements)];
      if (uniqueMovements.length > 0) {
        const badge = document.createElement('span');
        badge.className = 'line-move-badge';
        badge.textContent = `↔ ${uniqueMovements.join(', ')} moved`;
        header.insertBefore(badge, header.querySelector('.props-toggle'));
      }
    }

    // Store current lines for next comparison
    storeLines([game], odds);

    gamesContainer.appendChild(card);
  });
}

// ─── EXTRACT BEST ODDS + EV FROM PROPLINE BULK RESPONSE ───
function extractBestOdds(game) {
  const result = {
    awayML: 0, awayMLAmerican: 'N/A', awayMLBook: '',
    homeML: 0, homeMLAmerican: 'N/A', homeMLBook: '',
    awaySpread: 0, awaySpreadAmerican: 'N/A', awaySpreadBook: '', awaySpreadLine: '',
    homeSpread: 0, homeSpreadAmerican: 'N/A', homeSpreadBook: '', homeSpreadLine: '',
    overTotal: 0, overTotalAmerican: 'N/A', overTotalBook: '',
    underTotal: 0, underTotalAmerican: 'N/A', underTotalBook: '',
    totalLine: '',
    awayMLEV: 0, homeMLEV: 0,
    awaySpreadEV: 0, homeSpreadEV: 0,
    overTotalEV: 0, underTotalEV: 0,
    allML: { away: [], home: [] },
    allSpread: { away: [], home: [] },
    allTotal: { over: [], under: [] }
  };

  const bookmakers = game.bookmakers || [];
  const home = game.home_team || '';
  const away = game.away_team || '';

  bookmakers.forEach(book => {
    const markets = book.markets || [];

    markets.forEach(market => {
      const outcomes = market.outcomes || [];

      if (market.key === 'h2h') {
        outcomes.forEach(o => {
          const decimal = americanToDecimal(o.price);
          if (o.description === away) result.allML.away.push(decimal);
          if (o.description === home) result.allML.home.push(decimal);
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
          if (o.description === away) result.allSpread.away.push(decimal);
          if (o.description === home) result.allSpread.home.push(decimal);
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
          if (o.name === 'Over') result.allTotal.over.push(decimal);
          if (o.name === 'Under') result.allTotal.under.push(decimal);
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

  function calcEV(bestDecimal, allDecimals) {
    if (!bestDecimal || allDecimals.length < 2) return 0;
    const totalImplied = allDecimals.reduce((sum, d) => sum + (1 / d), 0);
    const fairProb = 1 / totalImplied;
    return (bestDecimal * fairProb - 1) * 100;
  }

  result.awayMLEV = calcEV(result.awayML, result.allML.away);
  result.homeMLEV = calcEV(result.homeML, result.allML.home);
  result.awaySpreadEV = calcEV(result.awaySpread, result.allSpread.away);
  result.homeSpreadEV = calcEV(result.homeSpread, result.allSpread.home);
  result.overTotalEV = calcEV(result.overTotal, result.allTotal.over);
  result.underTotalEV = calcEV(result.underTotal, result.allTotal.under);

  return result;
}

// ─── ODDS CONVERSION HELPERS ───
function americanToDecimal(american) {
  if (american >= 100) {
    return 1 + (american / 100);
  } else if (american <= -100) {
    return 1 + (100 / Math.abs(american));
  }
  return 2.0;
}

function formatAmerican(american) {
  if (american > 0) return `+${american}`;
  return `${american}`;
}

// ─── ARBITRAGE DETECTION ───
function detectArbitrage(overDecimal, underDecimal, overBook, underBook) {
  if (!overDecimal || !underDecimal) return null;

  const impliedA = 1 / overDecimal;
  const impliedB = 1 / underDecimal;
  const totalImplied = impliedA + impliedB;

  if (totalImplied >= 1) return null;

  const profitPct = (1 - totalImplied) * 100;
  const totalStake = 100;
  const stakeA = (totalStake * impliedB) / totalImplied;
  const stakeB = (totalStake * impliedA) / totalImplied;

  return {
    profitPct: profitPct.toFixed(2),
    bestA: overDecimal,
    bestB: underDecimal,
    bookA: overBook,
    bookB: underBook,
    stakeA: stakeA.toFixed(0),
    stakeB: stakeB.toFixed(0),
    guaranteedPayout: (stakeA * overDecimal).toFixed(2)
  };
}

// ─── SELECT A LEG (allows up to 3 per game for SGP) ───
function selectLeg(btn, game) {
  const eventId = btn.closest('.odds-row').dataset.eventId;
  const market = btn.dataset.market;
  const selection = btn.dataset.selection;
  const label = btn.dataset.label;
  const odds = parseFloat(btn.dataset.odds) || 1.91;

  const alreadySelected = selectedLegs.find(l => l.eventId === eventId && l.market === market && l.selection === selection);

  if (alreadySelected) {
    selectedLegs = selectedLegs.filter(l => !(l.eventId === eventId && l.market === market && l.selection === selection));
  } else {
    const sameGameLegs = selectedLegs.filter(l => l.eventId === eventId);
    if (sameGameLegs.length >= 3) {
      const oldestIdx = selectedLegs.findIndex(l => l.eventId === eventId);
      selectedLegs.splice(oldestIdx, 1);
    }
    selectedLegs.push({ eventId, market, selection, odds, label });
  }

  document.querySelectorAll(`.odds-row[data-event-id="${eventId}"] .odds-btn`).forEach(b => {
    const isSelected = selectedLegs.some(l =>
      l.eventId === eventId &&
      l.market === b.dataset.market &&
      l.selection === b.dataset.selection
    );
    b.classList.toggle('selected', isSelected);
  });

  updateParlayBar();
  renderSelectedLegs();
}

// ─── UPDATE PARLAY BAR (with SGP correlation haircut) ───
function updateParlayBar() {
  legCountEl.textContent = `${selectedLegs.length} leg${selectedLegs.length !== 1 ? 's' : ''}`;

  if (selectedLegs.length === 0) {
    combinedOddsEl.textContent = '+0';
    potentialPayoutEl.textContent = '$0.00';
    return;
  }

  const legsByEvent = {};
  selectedLegs.forEach(leg => {
    if (!legsByEvent[leg.eventId]) legsByEvent[leg.eventId] = [];
    legsByEvent[leg.eventId].push(leg);
  });

  const eventsWithLegs = Object.keys(legsByEvent);
  const isSGP = eventsWithLegs.some(eid => legsByEvent[eid].length > 1);

  let decimalProduct = 1;
  selectedLegs.forEach(leg => {
    decimalProduct *= leg.odds;
  });

  if (isSGP) {
    let sgpMultiplier = 1;
    eventsWithLegs.forEach(eid => {
      const count = legsByEvent[eid].length;
      if (count > 1) {
        sgpMultiplier *= Math.pow(0.85, count - 1);
      }
    });
    decimalProduct *= sgpMultiplier;
  }

  const american = decimalToAmerican(decimalProduct);
  combinedOddsEl.textContent = isSGP ? `SGP ${american}` : american;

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
      document.querySelectorAll(`.odds-row[data-event-id="${leg.eventId}"] .odds-btn`).forEach(b => {
        const isSelected = selectedLegs.some(l =>
          l.eventId === leg.eventId &&
          l.market === b.dataset.market &&
          l.selection === b.dataset.selection
        );
        b.classList.toggle('selected', isSelected);
      });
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

  if (propsDiv && propsDiv.classList.contains('open')) {
    propsDiv.classList.remove('open');
    return;
  }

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

  container.querySelectorAll('.prop-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const evtId = btn.dataset.eventId;
      const mkt = btn.dataset.market;
      const sel = btn.dataset.selection;
      const odds = parseFloat(btn.dataset.odds) || 1.91;
      const label = btn.dataset.label;

      const alreadySelected = selectedLegs.find(l => l.eventId === evtId && l.market === mkt && l.selection === sel);

      if (alreadySelected) {
        selectedLegs = selectedLegs.filter(l => !(l.eventId === evtId && l.market === mkt && l.selection === sel));
      } else {
        const sameGameLegs = selectedLegs.filter(l => l.eventId === evtId);
        if (sameGameLegs.length >= 3) {
          const oldestIdx = selectedLegs.findIndex(l => l.eventId === evtId);
          selectedLegs.splice(oldestIdx, 1);
        }
        selectedLegs.push({ eventId: evtId, market: mkt, selection: sel, odds, label });
      }

      container.querySelectorAll('.prop-btn').forEach(b => {
        const isSelected = selectedLegs.some(l =>
          l.eventId === evtId &&
          l.market === b.dataset.market &&
          l.selection === b.dataset.selection
        );
        b.classList.toggle('selected', isSelected);
      });

      document.querySelectorAll(`.odds-row[data-event-id="${evtId}"] .odds-btn`).forEach(b => {
        const isSelected = selectedLegs.some(l =>
          l.eventId === evtId &&
          l.market === b.dataset.market &&
          l.selection === b.dataset.selection
        );
        b.classList.toggle('selected', isSelected);
      });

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

    document.querySelectorAll('.game-card').forEach(card => {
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

// ─── TEAM ABBREVIATION HELPERS ───
const teamAbbrevs = {
  'Buffalo Bills': 'buf', 'Kansas City Chiefs': 'kc', 'San Francisco 49ers': 'sf',
  'Dallas Cowboys': 'dal', 'New England Patriots': 'ne', 'Baltimore Ravens': 'bal',
  'Los Angeles Rams': 'lar', 'Philadelphia Eagles': 'phi', 'Green Bay Packers': 'gb',
  'Detroit Lions': 'det', 'Cincinnati Bengals': 'cin', 'Tampa Bay Buccaneers': 'tb',
  'Minnesota Vikings': 'min', 'Las Vegas Raiders': 'lv', 'New York Jets': 'nyj',
  'Arizona Cardinals': 'ari', 'Los Angeles Chargers': 'lac', 'New Orleans Saints': 'no',
  'Jacksonville Jaguars': 'jax', 'Pittsburgh Steelers': 'pit', 'Miami Dolphins': 'mia',
  'Carolina Panthers': 'car', 'Atlanta Falcons': 'atl', 'Houston Texans': 'hou',
  'Indianapolis Colts': 'ind', 'Chicago Bears': 'chi', 'New York Giants': 'nyg',
  'Seattle Seahawks': 'sea', 'Denver Broncos': 'den', 'Washington Commanders': 'wsh',
  'Tennessee Titans': 'ten',
  'Los Angeles Lakers': 'lal', 'Boston Celtics': 'bos', 'Golden State Warriors': 'gs',
  'Denver Nuggets': 'den', 'Milwaukee Bucks': 'mil', 'Philadelphia 76ers': 'phi',
  'Dallas Mavericks': 'dal', 'Oklahoma City Thunder': 'okc', 'Miami Heat': 'mia',
  'Phoenix Suns': 'phx', 'New York Knicks': 'nyk', 'Cleveland Cavaliers': 'cle',
  'Sacramento Kings': 'sac', 'Minnesota Timberwolves': 'min', 'Orlando Magic': 'orl',
  'Utah Jazz': 'uta', 'Indiana Pacers': 'ind', 'San Antonio Spurs': 'sas',
  'Memphis Grizzlies': 'mem', 'Atlanta Hawks': 'atl', 'Brooklyn Nets': 'bkn',
  'New Orleans Pelicans': 'nop', 'Charlotte Hornets': 'cha', 'Portland Trail Blazers': 'por',
  'Toronto Raptors': 'tor', 'Houston Rockets': 'hou', 'Los Angeles Clippers': 'lac',
  'Chicago Bulls': 'chi', 'Washington Wizards': 'wsh', 'Detroit Pistons': 'det',
  'New York Yankees': 'nyy', 'Los Angeles Dodgers': 'lad', 'Boston Red Sox': 'bos',
  'Houston Astros': 'hou', 'Philadelphia Phillies': 'phi', 'Atlanta Braves': 'atl',
  'San Francisco Giants': 'sf', 'Chicago Cubs': 'chc', 'Milwaukee Brewers': 'mil',
  'Cleveland Guardians': 'cle', 'Toronto Blue Jays': 'tor', 'Tampa Bay Rays': 'tb',
  'Detroit Tigers': 'det', 'New York Mets': 'nym', 'St. Louis Cardinals': 'stl',
  'Arizona Diamondbacks': 'ari', 'Colorado Rockies': 'col', 'San Diego Padres': 'sd',
  'Seattle Mariners': 'sea', 'Chicago White Sox': 'cws', 'Baltimore Orioles': 'bal',
  'Washington Nationals': 'wsh', 'Pittsburgh Pirates': 'pit', 'Cincinnati Reds': 'cin',
  'Kansas City Royals': 'kc', 'Texas Rangers': 'tex', 'Minnesota Twins': 'min',
  'Los Angeles Angels': 'lan', 'Oakland Athletics': 'oak', 'Miami Marlins': 'mia'
};

function awayAbbrev(teamName) {
  return teamAbbrevs[teamName] || teamName.replace(/[^a-zA-Z]/g, '').substring(0, 3).toLowerCase();
}

function homeAbbrev(teamName) {
  return teamAbbrevs[teamName] || teamName.replace(/[^a-zA-Z]/g, '').substring(0, 3).toLowerCase();
}

// ─── SAVED PARLAYS (localStorage) ───
const STORAGE_KEY = 'parlay_wizard_saved';

function getSavedParlays() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveParlaysToStorage(parlays) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(parlays));
  document.getElementById('saved-count').textContent = parlays.length;
}

function saveCurrentParlay() {
  if (selectedLegs.length === 0) return;

  const parlays = getSavedParlays();
  const stake = parseFloat(stakeInput.value) || 100;
  let decimalProduct = 1;
  selectedLegs.forEach(leg => decimalProduct *= leg.odds);

  parlays.push({
    id: Date.now().toString(),
    timestamp: new Date().toISOString(),
    league: currentLeague,
    legs: JSON.parse(JSON.stringify(selectedLegs)),
    stake: stake,
    combinedDecimal: decimalProduct,
    combinedAmerican: decimalToAmerican(decimalProduct),
    payout: (stake * decimalProduct).toFixed(2)
  });

  saveParlaysToStorage(parlays);
  renderSavedList();
}

function renderSavedList() {
  const parlays = getSavedParlays();
  const listEl = document.getElementById('saved-list');

  if (parlays.length === 0) {
    listEl.innerHTML = '<p class="loading">No saved parlays yet.</p>';
    return;
  }

  listEl.innerHTML = '';
  [...parlays].reverse().forEach(p => {
    const date = new Date(p.timestamp).toLocaleString('en-US', {
      month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
    });
    const legsText = p.legs.map(l => l.label).join(' + ');

    const div = document.createElement('div');
    div.className = 'saved-item';
    div.innerHTML = `
      <div class="saved-item-header">
        <span class="saved-league">${p.league.toUpperCase()}</span>
        <span class="saved-date">${date}</span>
        <span class="saved-odds">${p.combinedAmerican}</span>
        <span class="saved-payout">$${p.payout}</span>
      </div>
      <div class="saved-legs">${legsText}</div>
      <div class="saved-item-actions">
        <button class="btn-load" data-id="${p.id}">Load</button>
        <button class="btn-delete" data-id="${p.id}">Delete</button>
      </div>
    `;

    div.querySelector('.btn-load').addEventListener('click', () => loadSavedParlay(p.id));
    div.querySelector('.btn-delete').addEventListener('click', () => deleteSavedParlay(p.id));

    listEl.appendChild(div);
  });
}

function loadSavedParlay(id) {
  const parlays = getSavedParlays();
  const parlay = parlays.find(p => p.id === id);
  if (!parlay) return;

  currentLeague = parlay.league;
  document.querySelectorAll('.league-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.league === currentLeague);
  });

  selectedLegs = JSON.parse(JSON.stringify(parlay.legs));
  stakeInput.value = parlay.stake;

  loadEvents();
  setTimeout(() => {
    selectedLegs.forEach(leg => {
      const btn = document.querySelector(
        `.odds-row[data-event-id="${leg.eventId}"] .odds-btn[data-market="${leg.market}"][data-selection="${leg.selection}"]`
      );
      if (btn) btn.classList.add('selected');
    });
    updateParlayBar();
    renderSelectedLegs();
  }, 2000);

  document.getElementById('saved-panel').classList.remove('open');
}

function deleteSavedParlay(id) {
  let parlays = getSavedParlays();
  parlays = parlays.filter(p => p.id !== id);
  saveParlaysToStorage(parlays);
  renderSavedList();
}

// ─── SAVED PANEL EVENT HANDLERS ───
document.getElementById('save-parlay').addEventListener('click', saveCurrentParlay);

document.getElementById('toggle-saved').addEventListener('click', () => {
  const panel = document.getElementById('saved-panel');
  panel.classList.toggle('open');
  if (panel.classList.contains('open')) renderSavedList();
});

document.getElementById('close-saved').addEventListener('click', () => {
  document.getElementById('saved-panel').classList.remove('open');
});

// ─── LINE MOVEMENT TRACKING (localStorage) ───
const LINE_KEY = 'parlay_wizard_lines';

function getStoredLines() {
  try {
    return JSON.parse(localStorage.getItem(LINE_KEY)) || {};
  } catch {
    return {};
  }
}

function storeLines(games, precomputedOdds) {
  const stored = getStoredLines();
  games.forEach(game => {
    const odds = precomputedOdds || extractBestOdds(game);
    stored[game.id] = {
      awayML: odds.awayMLAmerican,
      homeML: odds.homeMLAmerican,
      awaySpread: odds.awaySpreadAmerican,
      homeSpread: odds.homeSpreadAmerican,
      overTotal: odds.overTotalAmerican,
      underTotal: odds.underTotalAmerican,
      timestamp: Date.now()
    };
  });
  localStorage.setItem(LINE_KEY, JSON.stringify(stored));
}

// ─── INITIAL LOAD ───
saveParlaysToStorage(getSavedParlays());
loadEvents();

// Auto-refresh scores every 30 seconds
setInterval(updateScores, 30000);

// ─── SERVICE WORKER REGISTRATION ───
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      console.log('Service Worker registered:', reg.scope);
    }).catch((err) => {
      console.log('Service Worker registration failed:', err);
    });
  });
}   