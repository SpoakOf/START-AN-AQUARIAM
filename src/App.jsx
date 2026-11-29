import { useEffect, useState } from 'react';

const START = {
  cash: 1,
  fish: [{ id: 1, name: 'Old Goldie', species: 'Goldfish', alive: false }],
  cleaned: false,
  open: false,
  visitors: 0,
  donations: 0,
  tankLevel: 1,
  day: 1,
  filterLevel: 0,
  decorations: 0,
};

const species = [
  { name: 'Guppy', price: 3, chance: 50 },
  { name: 'Goldfish', price: 5, chance: 30 },
  { name: 'Neon Tetra', price: 8, chance: 15 },
  { name: 'Betta', price: 15, chance: 5 },
];

export default function App() {
  const [game, setGame] = useState(() => {
    try { return { ...START, ...JSON.parse(localStorage.getItem('start-aquarium-save') || '{}') }; }
    catch { return START; }
  });
  const [notice, setNotice] = useState('Your aquarium journey starts with one dollar and one very unfortunate fish.');

  useEffect(() => localStorage.setItem('start-aquarium-save', JSON.stringify(game)), [game]);
  useEffect(() => {
    const careTimer = window.setInterval(() => {
      setGame(current => ({
        ...current,
        day: (current.day || 1) + 1,
        fish: current.fish.map(f => f.alive ? { ...f, hunger: Math.min(3, (f.hunger || 0) + 1) } : f),
      }));
    }, 60000);
    return () => window.clearInterval(careTimer);
  }, []);


  useEffect(() => {
    const visitorTimer = window.setInterval(() => {
      setGame(current => {
        const living = current.fish.filter(f => f.alive);
        if (!current.open || living.length === 0) return current;
        const healthy = living.filter(f => (f.hunger || 0) < 3).length;
        if (healthy === 0) return current;
        const guests = Math.max(1, Math.min(3, healthy));
        const donation = Math.max(1, Math.floor(healthy / 2) + current.tankLevel + (current.filterLevel || 0) + (current.decorations || 0));
        return {
          ...current,
          cash: current.cash + donation,
          donations: current.donations + donation,
          visitors: current.visitors + guests,
        };
      });
    }, 30000);
    return () => window.clearInterval(visitorTimer);
  }, []);

  const update = (changes) => setGame(current => ({ ...current, ...changes }));
  const alive = game.fish.filter(f => f.alive).length;

  function cleanTank() {
    if (game.cleaned) return;
    update({ cleaned: true });
    setNotice('The tank is clean. Now you need a living fish!');
  }

  function feedFish() {
    const hungryFish = game.fish.filter(f => f.alive && (f.hunger ?? 0) > 0);
    if (alive === 0) return setNotice('Catch a living fish before you can feed it.');
    if (game.cash < 1) return setNotice('You need $1 to buy fish food.');
    if (hungryFish.length === 0) return setNotice('Your fish are already well fed!');
    update({
      cash: game.cash - 1,
      fish: game.fish.map(f => f.alive ? { ...f, hunger: 0 } : f),
    });
    setNotice('You fed your fish. Healthy fish help your aquarium thrive!');
  }

  function fish() {
    if (!game.cleaned) return setNotice('Clean the starter tank before fishing.');
    if (game.cash < 1) return setNotice('You need $1 for bait. Earn donations or wait for visitors.');
    const roll = Math.random() * 100;
    let total = 0;
    const catchItem = species.find(s => (total += s.chance) >= roll) || species[0];
    update({ cash: game.cash - 1, fish: [...game.fish, { id: Date.now(), name: catchItem.name, species: catchItem.name, alive: true, hunger: 0 }] });
    setNotice(`You caught a ${catchItem.name}! It has been added to your aquarium.`);
  }

  function openAquarium() {
    if (!game.cleaned || alive === 0) return setNotice('You need a clean tank and at least one living fish to open.');
    update({ open: true });
    setNotice('Your aquarium is open! Visitors are starting to arrive.');
  }

  function collectDonations() {
    if (!game.open) return setNotice('Open your aquarium to welcome visitors.');
    const earned = Math.max(1, alive * 2 + game.tankLevel);
    update({ cash: game.cash + earned, donations: game.donations + earned, visitors: game.visitors + 3 });
    setNotice(`Visitors donated $${earned}. Keep improving your aquarium!`);
  }

  function upgradeTank() {
    const cost = game.tankLevel * 10;
    if (game.cash < cost) return setNotice(`The next tank upgrade costs $${cost}.`);
    update({ cash: game.cash - cost, tankLevel: game.tankLevel + 1 });
    setNotice('Tank upgraded! Your aquarium can attract more visitors.');
  }

  function buyShopItem(item) {
    const owned = item.id === 'filter' ? game.filterLevel > 0 : game.decorations > 0;
    if (owned) return setNotice('You already own this aquarium upgrade.');
    if (game.cash < item.cost) return setNotice(`You need ${item.cost} to buy ${item.name}.`);
    update({
      cash: game.cash - item.cost,
      ...(item.id === 'filter' ? { filterLevel: 1 } : { decorations: game.decorations + 1 }),
    });
    setNotice(`${item.name} added! Your aquarium is becoming more welcoming.`);
  }

  function reset() {
    if (window.confirm('Reset all aquarium progress?')) {
      setGame(START);
      setNotice('A fresh start. Take good care of your fish!');
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-mark">🐠</div>
        <div className="brand">START AN<br />AQUARIUM</div>
        <p className="side-caption">A tiny tank. A big dream.</p>
        <div className="side-label">YOUR AQUARIUM</div>
        <div className="side-link active">◈ Overview</div>
        <div className="side-link">♧ Fish collection</div>
        <div className="side-link">⌂ Aquarium shop</div>
        <div className="side-bottom">Day 1 · Beginner aquarist</div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div><span className="eyebrow">YOUR FIRST AQUARIUM</span><h1>Good morning, Aquarist.</h1></div>
          <div className="wallet">💵 <strong>${game.cash.toFixed(2)}</strong></div>
        </header>

        <section className="stats">
          <article className="stat-card"><span>AVAILABLE CASH</span><strong>${game.cash.toFixed(2)}</strong><small>Spend wisely</small></article>
          <article className="stat-card"><span>LIVING FISH</span><strong>{alive}</strong><small>Take care of them</small></article>
          <article className="stat-card"><span>VISITORS</span><strong>{game.visitors}</strong><small>Lifetime visitors · passive guests</small></article>
          <article className="stat-card"><span>DONATIONS</span><strong>${game.donations}</strong><small>Lifetime earnings</small></article>
        </section>

        <div className="section-heading"><div><span className="eyebrow">THE MAIN ATTRACTION</span><h2>Your aquarium</h2></div><span className={game.open ? 'status open' : 'status'}>{game.open ? '● OPEN' : '● CLOSED'}</span></div>
        <section className="tank-card">
          <div className="tank-scene">
            <div className="water-glow"></div><div className="bubbles">°　·　°　　·　°</div>
            {game.cleaned && alive > 0 ? <div className="swimming-fish">{game.fish.filter(f => f.alive).slice(0, 5).map((f, i) => <span key={f.id} style={{ top: `${28 + i * 12}%`, animationDelay: `${i * -1.2}s` }}>🐠</span>)}</div> : <div className="tank-empty">{game.cleaned ? 'Your tank is waiting for fish' : 'A little cleaning is needed...'}</div>}
            <div className="sand"></div>
          </div>
          <div className="tank-info"><div><h3>Starter Glass Tank</h3><p>Level {game.tankLevel} · {alive} living fish · {game.cleaned ? 'Clean' : 'Needs cleaning'} · {game.open ? 'Visitors earning donations automatically' : 'Closed to visitors'}</p></div><div className="tank-actions"><button className="button secondary" onClick={cleanTank} disabled={game.cleaned}>{game.cleaned ? '✓ Cleaned' : 'Clean tank'}</button><button className="button primary" onClick={openAquarium} disabled={game.open}>Open aquarium</button></div></div>
        </section>

        <div className="section-heading"><div><span className="eyebrow">WHAT WILL YOU DO NEXT?</span><h2>Daily activities</h2></div></div>
        <section className="activity-grid">
          <article className="activity-card"><div className="activity-icon">🎣</div><h3>Go fishing</h3><p>Spend $1 on bait and try to catch a new fish for your tank.</p><button className="button primary full" onClick={fish}>Cast your line · $1</button></article>
          <article className="activity-card"><div className="activity-icon">🪙</div><h3>Welcome visitors</h3><p>Open your aquarium and collect donations from people who visit.</p><button className="button secondary full" onClick={collectDonations}>Collect donations</button></article>
          <article className="activity-card"><div className="activity-icon">🫧</div><h3>Upgrade your tank</h3><p>Improve your aquarium to make it more attractive to visitors.</p><button className="button secondary full" onClick={upgradeTank}>Upgrade · ${game.tankLevel * 10}</button></article>
          <article className="activity-card"><div className="activity-icon">🥬</div><h3>Feed your fish</h3><p>Fish get hungry as days pass. Keep them fed for a healthy aquarium.</p><button className="button secondary full" onClick={feedFish}>Buy food · $1</button></article>
        </section>
        <div className="section-heading collection-heading"><div><span className="eyebrow">UPGRADE YOUR AQUARIUM</span><h2>Aquarium shop</h2></div><span className="status">SUPPLIES</span></div>
        <section className="shop-grid">
          <article className="shop-item"><div className="activity-icon">🧽</div><h3>Better filter</h3><p>Cleaner water helps keep your aquarium healthy.</p><button className="button secondary" onClick={() => buyShopItem({ id: 'filter', name: 'Better filter', cost: 12 })} disabled={game.filterLevel > 0}>{game.filterLevel > 0 ? '✓ Owned' : 'Buy · $12'}</button></article>
          <article className="shop-item"><div className="activity-icon">🌿</div><h3>Aquatic plants</h3><p>Add natural decoration to make the tank more attractive.</p><button className="button secondary" onClick={() => buyShopItem({ id: 'plants', name: 'Aquatic plants', cost: 8 })} disabled={game.decorations > 0}>{game.decorations > 0 ? '✓ Owned' : 'Buy · $8'}</button></article>
        </section>
        <div className="section-heading collection-heading"><div><span className="eyebrow">MEET YOUR AQUATIC FRIENDS</span><h2>Fish collection</h2></div><span className="status">{game.fish.length} TOTAL</span></div>
        <section className="fish-list">
          {game.fish.map(f => <article className="fish-row" key={f.id}>
            <span className="fish-avatar">{f.alive ? '🐠' : '🐟'}</span>
            <div className="fish-details"><strong>{f.name}</strong><small>{f.alive ? 'Living fish' : 'Starter fish · deceased'}</small></div>
            {f.alive && <span className={`hunger-tag hunger-${f.hunger || 0}`}>{['Well fed', 'A little hungry', 'Hungry', 'Very hungry'][f.hunger || 0]}</span>}
          </article>)}
        </section>
        <div className="notice">💡 {notice}</div>
        <footer><span>START AN AQUARIUM · Build something wonderful, one fish at a time.</span><button onClick={reset}>Reset save</button></footer>
      </section>
    </main>
  );
}
