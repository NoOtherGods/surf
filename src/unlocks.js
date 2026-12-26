// What stars buy. A gold medal is worth 3, silver 2, bronze 1, and each goal 1.
export const LOCKER = {
  knife: {
    title: 'Knife',
    items: [
      { id: 'steel', name: 'Plain steel', stars: 0, blade: ['#c9d3dc'], grip: '#8b93a3' },
      { id: 'mint', name: 'Mint', stars: 5, blade: ['#dff7ee'], grip: '#3fc9a0' },
      { id: 'night', name: 'Blackout', stars: 14, blade: ['#3b3f4c'], grip: '#23222b' },
      { id: 'dusk', name: 'Dusk', stars: 28, blade: ['#ffd36a', '#ff5a7d', '#6a3df0'], grip: '#d9c7ff' },
      { id: 'neon', name: 'Live wire', stars: 48, blade: ['#35f2ff', '#ff3caa'], grip: '#1b1548', shine: true },
      { id: 'lava', name: 'Magma', stars: 75, blade: ['#2a1014', '#ff4a1c', '#ffd24a'], grip: '#3a1518', shine: true },
      { id: 'pearl', name: 'Pearl', stars: 105, blade: ['#fdf3ff', '#b8f2ee', '#ffd9ec'], grip: '#fffdf6' },
      { id: 'gold', name: 'Solid gold', stars: 150, blade: ['#ffe28a', '#f0a91e'], grip: '#f7c33a', shine: true },
    ],
  },
  gloves: {
    title: 'Gloves',
    items: [
      { id: 'plum', name: 'Plum', stars: 0, glove: '#33203f', trim: '#e8354a', sleeve: '#0c8c94' },
      { id: 'mono', name: 'Mono', stars: 9, glove: '#24262d', trim: '#f2f2ee', sleeve: '#5b6070' },
      { id: 'surf', name: 'Wax', stars: 20, glove: '#f3e4c4', trim: '#2a78c0', sleeve: '#ffb23e' },
      { id: 'city', name: 'After hours', stars: 38, glove: '#1b1548', trim: '#3cf0ff', sleeve: '#ff3caa' },
      { id: 'coal', name: 'Coal', stars: 62, glove: '#2a1a1a', trim: '#ff8a2a', sleeve: '#8a2c34' },
      { id: 'royal', name: 'Royal', stars: 125, glove: '#5a1230', trim: '#ffd24a', sleeve: '#fff3e2' },
    ],
  },
  trail: {
    title: 'Speed streaks',
    items: [
      { id: 'air', name: 'Air', stars: 0, colours: ['#ffffff'] },
      { id: 'cyan', name: 'Cyan', stars: 7, colours: ['#35f2ff'] },
      { id: 'ember', name: 'Sparks', stars: 24, colours: ['#ffd24a', '#ff6a2a'] },
      { id: 'pink', name: 'Hot pink', stars: 43, colours: ['#ff3caa', '#ffb3dd'] },
      { id: 'party', name: 'Confetti', stars: 88, colours: ['#35f2ff', '#ff3caa', '#ffd24a', '#7dff8a'] },
    ],
  },
};

const all = Object.values(LOCKER).flatMap((s) => s.items);

export const chosen = (slot, id, stars) => {
  const item = LOCKER[slot].items.find((i) => i.id === id);
  return item && item.stars <= stars ? item : LOCKER[slot].items[0];
};

/** Items that open on the way from one number of stars to another. */
export const newlyOpen = (before, after) => all.filter((i) => i.stars > before && i.stars <= after);

/** The next thing to aim for. */
export const nextOpen = (stars) => all.filter((i) => i.stars > stars).sort((a, b) => a.stars - b.stars)[0];
