import { useEffect, useMemo, useState } from 'react';

const SAVE_KEY = 'start-aquarium-save-v2';
const SPECIES = [
  { name: 'Guppy', emoji: '🐟', rarity: 'Common', value: 3, chance: 48, unlock: 1 },
  { name: 'Goldfish', emoji: '🐠', rarity: 'Common', value: 5, chance: 28, unlock: 1 },
  { name: 'Neon Tetra', emoji: '🐟', rarity: 'Uncommon', value: 8, chance: 14, unlock: 1 },
  { name: 'Molly', emoji: '🐡', rarity: 'Uncommon', value: 10, chance: 6, unlock: 2 },
  { name: 'Betta', emoji: '🐠', rarity: 'Rare', value: 15, chance: 3, unlock: 2 },
  { name: 'Angelfish', emoji: '🐟', rarity: 'Rare', value: 24, chance: 1, unlock: 3 },
];
const RODS = [
  { name: 'Old Twig', cost: 0, luck: 0, label: 'Starter rod' },
  { name: 'Bamboo Rod', cost: 20, luck: 8, label: '+8% rare catch chance' },
  { name: 'Fiberglass Rod', cost: 65, luck: 18, label: '+18% rare catch chance' },
  { name: 'Pro Fishing Rod', cost: 160, luck: 32, label: '+32% rare catch chance' },
];
const START = {
  cash: 1, fish: [{ id: 1, name: 'Old Goldie', species: 'Goldfish', alive: false, hunger: 0 }],
  cleaned: false, open: false, visitors: 0, donations: 0, tankLevel: 1, day: 1,
  filterLevel: 0, decorations: 0, rodLevel: 0, workers: 0, research: 0,
  lastTick: Date.now(), totalCaught: 0, totalSold: 0, questsClaimed: [],
};
function loadSave() {
  try {
    const old = JSON.parse(localStorage.getItem(SAVE_KEY) || localStorage.getItem('start-aquarium-save') || '{}');
    return { ...START, ...old, fish: Array.isArray(old.fish) ? old.fish : START.fish };
  } catch { return { ...START }; }
}
const money = n => '$' + Number(n || 0).toFixed(2);

export default function App() {
  const [game, setGame] = useState(loadSave);
  const [notice, setNotice] = useState('Welcome, aquarist! Clean your tank, catch a fish, and build your aquarium one step at a time.');
  const [tab, setTab] = useState('overview');
  const [showReset, setShowReset] = useState(false);

  const aliveFish = game.fish.filter(f => f.alive);
  const alive = aliveFish.length;
  const capacity = 3 + (game.tankLevel - 1) * 3;
  const full = alive >= capacity;
  const healthy = aliveFish.filter(f => (f.hunger || 0) < 3).length;
  const nextTankCost = game.tankLevel * 25;
  const nextRod = RODS[game.rodLevel + 1];
  const discovered = useMemo(() => new Set(game.fish.map(f => f.species)), [game.fish]);

  useEffect(() => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...game, lastTick: Date.now() }));
  }, [game]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setGame(current => {
        const now = Date.now();
        const elapsed = Math.max(1, Math.floor((now - (current.lastTick || now)) / 30000));
        if (!elapsed) return current;
        let fish = current.fish.map(f => {
          if (!f.alive) return f;
          const hunger = current.workers > 0 ? Math.max(0, (f.hunger || 0) + elapsed - current.workers * elapsed) : Math.min(3, (f.hunger || 0) + elapsed);
          return { ...f, hunger };
        });
        const living = fish.filter(f => f.alive);
        const healthyCount = living.filter(f => (f.hunger || 0) < 3).length;
        const guests = current.open ? Math.max(0, Math.min(3, healthyCount) * elapsed) : 0;
        const income = current.open && healthyCount > 0
          ? (Math.max(1, Math.floor(healthyCount / 2) + current.tankLevel + current.filterLevel * 2 + current.decorations * 2) * elapsed)
          : 0;
        return { ...current, fish, day: (current.day || 1) + Math.max(0, Math.floor(now / 60000) - Math.floor((current.lastTick || now) / 60000)), visitors: current.visitors + guests, cash: current.cash + income, donations: current.donations + income, lastTick: now };
      });
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  function update(changes) {
    setGame(current => ({ ...current, ...changes, lastTick: Date.now() }));
  }
  function say(message) { setNotice(message); }
  function cleanTank() {
    if (game.cleaned) return;
    update({ cleaned: true });
    say('Fresh and clean! Now cast your line and find your first living fish.');
  }
  function fish() {
    if (!game.cleaned) return say('Clean your starter tank before fishing.');
    if (full) return say('Your tank is full! Expand it or sell a fish before catching another.');
    if (game.cash < 1) return say('You need $1 for bait. Open your aquarium to earn passive donations.');
    const pool = SPECIES.filter(s => s.unlock <= game.tankLevel);
    const luck = RODS[game.rodLevel].luck;
    const weighted = pool.map(s => ({ ...s, weight: s.chance * (s.rarity === 'Rare' ? 1 + luck / 18 : s.rarity === 'Uncommon' ? 1 + luck / 45 : 1) }));
    const totalWeight = weighted.reduce((sum, s) => sum + s.weight, 0);
    let roll = Math.random() * totalWeight;
    let caught = weighted[0];
    for (const item of weighted) { roll -= item.weight; if (roll <= 0) { caught = item; break; } }
    const newFish = { id: Date.now(), name: caught.name, species: caught.name, alive: true, hunger: 0 };
    update({ cash: game.cash - 1, fish: [...game.fish, newFish], totalCaught: game.totalCaught + 1 });
    say('You caught a ' + caught.rarity.toLowerCase() + ' ' + caught.name + '! It is now in your aquarium.');
  }
  function feedFish() {
    if (!alive) return say('Catch a living fish before buying food.');
    if (!aliveFish.some(f => (f.hunger || 0) > 0)) return say('Your fish are already well fed.');
    if (game.cash < 1) return say('You need $1 to buy fish food.');
    update({ cash: game.cash - 1, fish: game.fish.map(f => f.alive ? { ...f, hunger: 0 } : f) });
    say('All your fish have been fed.');
  }
  function openAquarium() {
    if (!game.cleaned || !alive) return say('You need a clean tank and at least one living fish to open.');
    update({ open: true });
    say('Your doors are open! Visitors will now arrive and donate automatically.');
  }
  function collectDonations() {
    if (!game.open) return say('Open your aquarium first. Donations will then arrive automatically.');
    const earned = Math.max(1, healthy + game.tankLevel + game.filterLevel * 2 + game.decorations * 2);
    update({ cash: game.cash + earned, donations: game.donations + earned, visitors: game.visitors + 3 });
    say('A group of visitors donated ' + money(earned) + '!');
  }
  function buy(item) {
    if (game.cash < item.cost) return say('You need ' + money(item.cost) + ' for ' + item.name + '.');
    if (item.id === 'filter' && game.filterLevel >= 1) return say('You already own the better filter.');
    if (item.id === 'plants' && game.decorations >= 1) return say('You already own aquatic plants.');
    if (item.id === 'rod' && game.rodLevel >= RODS.length - 1) return say('You already own the best fishing rod.');
    if (item.id === 'worker' && game.workers >= 3) return say('You have reached the worker limit.');
    const changes = { cash: game.cash - item.cost };
    if (item.id === 'filter') changes.filterLevel = 1;
    if (item.id === 'plants') changes.decorations = game.decorations + 1;
    if (item.id === 'rod') changes.rodLevel = game.rodLevel + 1;
    if (item.id === 'worker') changes.workers = game.workers + 1;
    update(changes);
    say(item.name + ' purchased! Your aquarium is improving.');
  }
  function expandTank() {
    if (game.cash < nextTankCost) return say('Tank expansion costs ' + money(nextTankCost) + '. Keep earning donations.');
    update({ cash: game.cash - nextTankCost, tankLevel: game.tankLevel + 1 });
    say('Tank expanded! You unlocked 3 more fish spaces and new fish species.');
  }
  function sellFish(id) {
    const target = game.fish.find(f => f.id === id);
    if (!target || !target.alive) return;
    const data = SPECIES.find(s => s.name === target.species);
    const price = Math.max(1, Math.floor((data ? data.value : 2) * (1 + (game.tankLevel - 1) * .1)));
    update({ cash: game.cash + price, totalSold: game.totalSold + 1, fish: game.fish.map(f => f.id === id ? { ...f, alive: false, sold: true } : f) });
    say(target.name + ' was rehomed for ' + money(price) + '.');
  }
  function claimQuest(id, reward, condition) {
    if (game.questsClaimed.includes(id)) return;
    if (!condition) return say('Complete the goal first to claim this reward.');
    update({ cash: game.cash + reward, questsClaimed: [...game.questsClaimed, id] });
    say('Milestone complete! You earned ' + money(reward) + '.');
  }
  function reset() {
    if (window.confirm('Permanently reset your aquarium save?')) {
      setGame({ ...START, lastTick: Date.now() });
      setTab('overview');
      say('A brand-new beginning. Make this aquarium amazing!');
    }
  }

  const nav = [
    ['overview', '◈', 'Overview'], ['fish', '♧', 'Fish collection'],
    ['shop', '⌂', 'Aquarium shop'], ['goals', '✧', 'Milestones'],
  ];
  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand-mark">🐠</div><div className="brand">START AN<br />AQUARIUM</div>
      <p className="side-caption">A tiny tank. A big dream.</p>
      <div className="side-label">YOUR AQUARIUM</div>
      {nav.map(([id, icon, label]) => <button key={id} className={'side-link ' + (tab === id ? 'active' : '')} onClick={() => setTab(id)}>{icon} {label}</button>)}
      <div className="side-bottom">Day {game.day} · Beginner aquarist</div>
    </aside>
    <section className="main-content">
      <header className="topbar"><div><span className="eyebrow">YOUR FIRST AQUARIUM · DAY {game.day}</span><h1>{tab === 'overview' ? 'Good morning, Aquarist.' : nav.find(n => n[0] === tab)[2]}</h1></div><div className="wallet">💵 <strong>{money(game.cash)}</strong></div></header>
      <section className="stats">
        <article className="stat-card"><span>AVAILABLE CASH</span><strong>{money(game.cash)}</strong><small>Spend wisely</small></article>
        <article className="stat-card"><span>LIVING FISH</span><strong>{alive} / {capacity}</strong><small>{capacity - alive} open spaces</small></article>
        <article className="stat-card"><span>VISITORS</span><strong>{game.visitors}</strong><small>Lifetime visitors</small></article>
        <article className="stat-card"><span>DONATIONS</span><strong>{money(game.donations)}</strong><small>Lifetime earnings</small></article>
      </section>

      {tab === 'overview' && <>
        <div className="section-heading"><div><span className="eyebrow">THE MAIN ATTRACTION</span><h2>Your aquarium</h2></div><span className={game.open ? 'status open' : 'status'}>{game.open ? '● OPEN' : '● CLOSED'}</span></div>
        <section className="tank-card"><div className="tank-scene">
          <div className="water-glow"></div><div className="bubbles">°　·　°　　·　°</div>
          {game.cleaned && alive ? <div className="swimming-fish">{aliveFish.slice(0, 9).map((f, i) => { const data = SPECIES.find(s => s.name === f.species); return <span key={f.id} style={{ top: (15 + (i % 6) * 13) + '%', animationDelay: (i * -1.3) + 's' }}>{data ? data.emoji : '🐠'}</span>; })}</div> : <div className="tank-empty">{game.cleaned ? 'Your tank is waiting for fish' : 'A little cleaning is needed...'}</div>}
          {game.decorations > 0 && <div className="tank-plant">🌿　🌱　🌿</div>}<div className="sand"></div>
        </div><div className="tank-info"><div><h3>Starter Glass Tank · Level {game.tankLevel}</h3><p>{alive} living fish / {capacity} capacity · {game.cleaned ? 'Clean water' : 'Needs cleaning'} · {game.filterLevel ? 'Filtered' : 'Basic filtration'}</p></div><div className="tank-actions"><button className="button secondary" onClick={cleanTank} disabled={game.cleaned}>{game.cleaned ? '✓ Cleaned' : 'Clean tank'}</button><button className="button primary" onClick={openAquarium} disabled={game.open}>Open aquarium</button></div></div></section>
        <div className="section-heading"><div><span className="eyebrow">BUILD YOUR BUSINESS</span><h2>Daily activities</h2></div></div>
        <section className="activity-grid">
          <article className="activity-card"><div className="activity-icon">🎣</div><h3>Go fishing</h3><p>Spend $1 on bait. Your rod and tank level affect the fish you can catch.</p><button className="button primary full" onClick={fish} disabled={!game.cleaned || full}>Cast your line · $1</button></article>
          <article className="activity-card"><div className="activity-icon">🪙</div><h3>Visitor donations</h3><p>{game.open ? 'Donations arrive automatically while your aquarium is open.' : 'Open your aquarium to welcome guests and earn passive income.'}</p><button className="button secondary full" onClick={collectDonations}>Collect bonus donation</button></article>
          <article className="activity-card"><div className="activity-icon">🥬</div><h3>Fish food</h3><p>{healthy} healthy fish. Workers can help keep your fish fed.</p><button className="button secondary full" onClick={feedFish} disabled={!alive || !aliveFish.some(f => (f.hunger || 0) > 0)}>Feed all fish · $1</button></article>
        </section>
        <section className="quick-progress"><div><span className="eyebrow">AQUARIUM PROGRESS</span><strong>Tank level {game.tankLevel}</strong><small>{alive} fish collected · {game.totalCaught} total catches</small></div><button className="button secondary" onClick={() => setTab('shop')}>Visit shop →</button></section>
      </>}

      {tab === 'fish' && <>
        <div className="section-heading"><div><span className="eyebrow">YOUR AQUATIC FRIENDS</span><h2>Fish collection</h2></div><span className="status">{alive} / {capacity} IN TANK</span></div>
        <div className="fish-list">{game.fish.map(f => { const data = SPECIES.find(s => s.name === f.species); return <article className="fish-row" key={f.id}><span className="fish-avatar">{data ? data.emoji : '🐟'}</span><div className="fish-details"><strong>{f.name}</strong><small>{f.sold ? 'Rehomed' : f.alive ? (data ? data.rarity : 'Fish') + ' · Living' : 'Starter fish · deceased'}</small></div>{f.alive && <><span className={'hunger-tag hunger-' + (f.hunger || 0)}>{['Well fed', 'A little hungry', 'Hungry', 'Very hungry'][f.hunger || 0]}</span><button className="button tiny secondary" onClick={() => sellFish(f.id)}>Rehome</button></>}</article>; })}</div>
        <div className="discovery-card"><h3>Species discoveries · {discovered.size} / {SPECIES.length}</h3><div className="discovery-grid">{SPECIES.map(s => <div className={'discovery ' + (discovered.has(s.name) ? 'found' : '')} key={s.name}><span>{discovered.has(s.name) ? s.emoji : '❔'}</span><strong>{discovered.has(s.name) ? s.name : 'Undiscovered'}</strong><small>{s.rarity} · Tank level {s.unlock}+</small></div>)}</div></div>
      </>}

      {tab === 'shop' && <>
        <div className="section-heading"><div><span className="eyebrow">INVEST IN YOUR AQUARIUM</span><h2>Aquarium shop</h2></div><span className="status">UPGRADES</span></div>
        <section className="shop-grid">
          <article className="shop-item"><div className="activity-icon">🫧</div><h3>Tank expansion</h3><p>Add 3 fish spaces and unlock new fish species. Current capacity: {capacity}.</p><button className="button primary" onClick={expandTank}>Expand · {money(nextTankCost)}</button></article>
          <article className="shop-item"><div className="activity-icon">🧽</div><h3>Better filter</h3><p>Improves water quality and increases passive donations.</p><button className="button secondary" onClick={() => buy({ id: 'filter', name: 'Better filter', cost: 12 })} disabled={game.filterLevel > 0}>{game.filterLevel ? '✓ Owned' : 'Buy · $12'}</button></article>
          <article className="shop-item"><div className="activity-icon">🌿</div><h3>Aquatic plants</h3><p>Decorate your tank and make it more attractive to visitors.</p><button className="button secondary" onClick={() => buy({ id: 'plants', name: 'Aquatic plants', cost: 8 })} disabled={game.decorations > 0}>{game.decorations ? '✓ Owned' : 'Buy · $8'}</button></article>
          <article className="shop-item"><div className="activity-icon">🎣</div><h3>{nextRod ? nextRod.name : 'Best fishing rod'}</h3><p>{nextRod ? nextRod.label + '. Helps you catch rarer fish.' : 'All rods unlocked.'}</p><button className="button secondary" onClick={() => nextRod && buy({ id: 'rod', name: nextRod.name, cost: nextRod.cost })} disabled={!nextRod}>{nextRod ? 'Buy · ' + money(nextRod.cost) : 'Max level'}</button></article>
          <article className="shop-item"><div className="activity-icon">🧑‍🔧</div><h3>Aquarium worker</h3><p>Workers automatically care for fish. Each worker reduces hunger buildup. Owned: {game.workers}/3.</p><button className="button secondary" onClick={() => buy({ id: 'worker', name: 'Aquarium worker', cost: 50 + game.workers * 50 })} disabled={game.workers >= 3}>Hire · {money(50 + game.workers * 50)}</button></article>
        </section>
      </>}

      {tab === 'goals' && <>
        <div className="section-heading"><div><span className="eyebrow">SMALL STEPS, BIG DREAMS</span><h2>Milestones</h2></div><span className="status">ONE-TIME REWARDS</span></div>
        <section className="goal-list">
          {[['clean', 'Clean your starter tank', 'Get your aquarium ready for its first fish.', game.cleaned, 3], ['catch', 'Catch your first living fish', 'Start building your collection.', game.totalCaught >= 1, 5], ['open', 'Welcome your first visitors', 'Open the aquarium to the public.', game.open && game.visitors > 0, 10], ['five', 'Collect five fish', 'Expand your tank and discover new species.', alive >= 5, 20], ['earn', 'Earn $100 in donations', 'Build a popular aquarium.', game.donations >= 100, 30]].map(([id, title, desc, done, reward]) => <article className="goal-row" key={id}><div className="goal-check">{game.questsClaimed.includes(id) ? '✓' : done ? '★' : '○'}</div><div className="goal-copy"><strong>{title}</strong><small>{desc}</small></div><button className="button secondary" onClick={() => claimQuest(id, reward, done)} disabled={game.questsClaimed.includes(id) || !done}>{game.questsClaimed.includes(id) ? 'Claimed' : 'Claim $' + reward}</button></article>)}
        </section>
      </>}

      <div className="notice">💡 {notice}</div>
      <footer><span>START AN AQUARIUM · Build something wonderful, one fish at a time.</span><button onClick={reset}>Reset save</button></footer>
    </section>
  </main>;
}
