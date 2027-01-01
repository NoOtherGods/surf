// The Wildcards: maps that each have one big idea and a layout nobody else has. They are
// like the maps of maps.js, with a few more things to say about themselves:
//   style   what it asks for: 'Full speed' or 'Technical', shown with the map
//   ground  how far below the course there is land, where there is some to be seen close by
//   twin    a second track beside the first: how far apart, and for every part which one it is on
const T2 = [1.3, 4];
const T3 = [2.5, 9];
const SPRINT = [1.15, 1.5];

export const WILD = {
  // Two roads, one over the other. They meet again and again.
  hig: {
    tier: 2, stages: true, tries: T2, style: 'Full speed', about: 'Two roads all the way: a thin one up high, and a wide safe one below it',
    acts: [
      ['The on-ramp', [0.1, 0.15], 'P N N lN N', 'Warm up. The road splits soon.'],
      ['First split', [0.12, 0.17], 'N I N', 'Left is high and thin. Right is low and wide.'],
      ['City limits', [0.15, 0.2], 'N rN<20 V N', 'One road again, for now.'],
      ['Overpass', [0.17, 0.23], 'N I N nN', 'Up or down? Choose before you leave the ramp.'],
      ['Toll gates', [0.2, 0.26], 'N nN nV nN', 'Three gates. No coins.'],
      ['The interchange', [0.23, 0.29], 'N I>15 N', 'Everything crosses here.'],
      ['Express lane', [0.26, 0.32], 'B jN N', 'Flat out.'],
      ['Night shift', [0.28, 0.35], 'N I lN', 'High road if you are late.'],
      ['Roadworks', [0.31, 0.38], 'N S S hS N', 'Short steps. Mind the cones.'],
      ['Two bridges', [0.34, 0.41], 'N I<15 N', 'The high one is a shortcut.'],
      ['Last exit', [0.38, 0.45], 'N I nN N*1.4', 'One more choice, then home.'],
    ],
  },
  // A river that splits. The ways look nothing like each other.
  del: {
    tier: 2, stages: true, tries: T2, style: 'Technical', about: 'A river that keeps splitting: walls or a tunnel, steps or hills, and never the same way twice',
    acts: [
      ['The spring', [0.1, 0.15], 'P N V N', 'Follow the water.'],
      ['First fork', [0.12, 0.18], 'N Y1 N', 'Left: two walls. Right: a winding stream.'],
      ['Stepping stones', [0.15, 0.2], 'N H4 N', 'Hop across.'],
      ['The old mill', [0.18, 0.24], 'N Y2 lN', 'Left: short steps. Right: one long hill.'],
      ['Reeds', [0.2, 0.27], 'N nN rN nN', 'Through the gaps.'],
      ['White water', [0.23, 0.3], 'Z N N', 'Stay with the bends.'],
      ['Island', [0.26, 0.32], 'N Y3 N', 'Left: wide and slow. Right: thin and quick.'],
      ['The weir', [0.29, 0.36], 'D N V N', 'Over the edge, all in one go.'],
      ['Second fork', [0.32, 0.39], 'N<20 Y1 N', 'You know this one. Try the other side.'],
      ['Mud flats', [0.35, 0.42], 'N ] [ N', 'Wall to wall.'],
      ['The delta', [0.38, 0.46], 'N N Y2 N N Y3 N*1.3', 'Two forks in a row. Then the sea.'],
    ],
  },
  // Ramps side by side, as far as you can see. There is no line: pick one.
  fla: {
    tier: 2, stages: true, tries: T2, ground: 1500, style: 'Full speed', about: 'Five ramps side by side on a white plain. Nobody tells you which one to take',
    acts: [
      ['The gate', [0.1, 0.15], 'P N N N', 'Out onto the flats.'],
      ['Five lanes', [0.12, 0.17], 'N O5 N', 'Any of them will do. Pick one and go.'],
      ['Mirage', [0.15, 0.2], 'N K N', 'Long and low. Hold your line.'],
      ['Crossed lines', [0.17, 0.23], 'N O5 N', 'Change lanes whenever you like.'],
      ['The mast', [0.2, 0.27], 'N nN<25 N nN', 'Round it, and on.'],
      ['Open plain', [0.24, 0.3], 'N O5 lN', 'Out wide there is a push at the end.'],
      ['Dust devil', [0.27, 0.34], 'N R N', 'Up and down.'],
      ['Speed trial', [0.3, 0.36], 'B jN K', 'They come here to break records.'],
      ['Seven lanes', [0.33, 0.4], 'N O7 N', 'Wider than you can see.'],
      ['Timing tower', [0.37, 0.44], 'N O5 N N*1.4', 'Every thousandth counts.'],
    ],
  },
  // Hills, one after the other, close to the fields.
  pat: {
    tier: 2, stages: true, tries: T2, ground: 1500, style: 'Full speed', about: 'Rolling hills close over the fields. Down the back of one, up the front of the next',
    acts: [
      ['Farm gate', [0.1, 0.15], 'P N R N', 'Ride the ups as well as the downs.'],
      ['Two hills', [0.12, 0.18], 'R rN R', 'Let it carry you over.'],
      ['The hedge', [0.15, 0.21], 'N nN R', 'There is a gap in it.'],
      ['Sunflowers', [0.18, 0.24], 'R<20 R', 'They all look your way.'],
      ['The duck pond', [0.21, 0.27], 'N H4 R', 'Do not wake the ducks.'],
      ['Tractor lane', [0.24, 0.3], 'V R lN', 'Stay in the track.'],
      ['Scarecrows', [0.27, 0.34], 'R nN R', 'They only look alive.'],
      ['Big dipper', [0.3, 0.37], 'D R R', 'The biggest hill of them all.'],
      ['The windmill', [0.33, 0.4], 'N R>20 Y2', 'Short steps or one more hill.'],
      ['Harvest', [0.37, 0.45], 'R R N*1.3', 'Everything in, before the rain.'],
    ],
  },
  // A skatepark. Snakes and half-pipes, hardly a plain ramp in it.
  cnc: {
    tier: 2, stages: true, tries: T2, style: 'Technical', about: 'A skatepark for giants: snake runs, half-pipes, and hardly a plain ramp in it',
    acts: [
      ['Drop in', [0.1, 0.15], 'P U N', 'Wall to wall. Use all of it.'],
      ['The snake', [0.12, 0.18], 'Z U', 'Ride the wall the bend pushes you into.'],
      ['Quarter pipes', [0.15, 0.22], '[ ] [ N', 'Left, right, left.'],
      ['Half-pipe', [0.18, 0.24], 'U U', 'High on the wall is fast. Higher is steeper.'],
      ['Grind rails', [0.21, 0.27], 'B W W N', 'Thin. Get off early.'],
      ['Long snake', [0.24, 0.31], 'N Z N Z', 'Twice the bends.'],
      ['The bowl', [0.27, 0.34], 'U<30 U<30 N', 'Round the deep end.'],
      ['Stair set', [0.3, 0.37], 'N S S hS U', 'Ten steps. You only need three.'],
      ['Tail whip', [0.33, 0.4], 'Z ] Z', 'A snake, a wall, a snake.'],
      ['The vert', [0.38, 0.46], 'N U jU Z N', 'Everything you have.'],
    ],
  },
  // A sprint: no checkpoints, one minute, nearly level.
  gla: {
    tier: 2, flows: true, tries: [1.3, 2.2], sprint: true, ground: 1000, style: 'Full speed', about: 'One minute, no checkpoints: skim across a frozen lake like a thrown stone',
    acts: [
      ['First skip', [0.12, 0.16], 'P K K'],
      ['Thin ice', [0.15, 0.2], 'lK K<15'],
      ['The long glide', [0.18, 0.24], 'K K'],
      ['Ice holes', [0.2, 0.27], 'N nK'],
      ['Cracks', [0.24, 0.3], 'K rK>15'],
      ['Northern lights', [0.27, 0.33], 'B jK'],
      ['Whiteout', [0.3, 0.36], 'K lK'],
      ['The far shore', [0.33, 0.4], 'K N'],
    ],
  },
  // Short ramps in a row, on a beat.
  pia: {
    tier: 2, flows: true, tries: SPRINT, sprint: true, style: 'Technical', about: 'One minute, no checkpoints: a row of keys, one short ramp to every beat',
    acts: [
      ['Count-in', [0.1, 0.14], 'P N N'],
      ['Scales', [0.12, 0.17], 'E lE rE N'],
      ['Chorus', [0.16, 0.21], 'V N'],
      ['Black keys', [0.19, 0.25], 'E rE lE rE N'],
      ['The bridge', [0.22, 0.28], 'N jN'],
      ['Solo', [0.26, 0.32], 'lE rE lE rE N'],
      ['Key change', [0.28, 0.34], 'N<20 V'],
      ['Encore', [0.3, 0.38], 'N E lE rE E N'],
    ],
  },
  // Every room is a different thing out of the drawer, and is ridden in a different way.
  dsk: {
    tier: 2, stages: true, tries: T2, style: 'Technical', about: 'You are as small as a paper clip. Every room is another thing out of the drawer',
    acts: [
      ['Slide it open', [0.1, 0.15], 'P N N N', 'It sticks a little.'],
      ['The ruler', [0.12, 0.17], 'N N*1.8 N', 'Thirty centimeters of it.'],
      ['Domino line', [0.15, 0.21], 'N H5 N N', 'Hop from one to the next.'],
      ['Pencils', [0.18, 0.24], 'N lW rW N', 'Sharp at the end.'],
      ['Eraser and sharpener', [0.21, 0.27], 'bN nbN N', 'Big and solid. Go over, then through.'],
      ['The phone cord', [0.24, 0.3], 'Z N', 'Nobody knows what it is for.'],
      ['Open book', [0.27, 0.33], 'V U', 'Down the middle of the page.'],
      ['Paper planes', [0.3, 0.36], 'A N A N', 'Leave at the very tip.'],
      ['Stapler', [0.32, 0.39], 'N [ ] N', 'Stay off the teeth.'],
      ['Building bricks', [0.35, 0.42], 'N H4 bN H4 N', 'The worst thing to step on.'],
      ['The clock radio', [0.38, 0.45], 'N sN N', 'The hands turn. Fly where they are not.'],
      ['Lights out', [0.4, 0.47], 'N nN A N*1.3', 'Somebody is closing the drawer.'],
    ],
  },
  // One mountain. The sea is there from the first second, and that is where it ends.
  sum: {
    tier: 2, steep: true, stages: true, tries: T2, ground: 1900, style: 'Full speed', about: 'One whole mountain. You see the finish from the start: it is the lighthouse, all the way down there',
    acts: [
      ['The summit', [0.1, 0.15], 'P N N', 'That light at the bottom? That is where you are going.'],
      ['Snow line', [0.12, 0.18], 'K N R', 'Keep it smooth.'],
      ['The ridge', [0.15, 0.21], 'X N', 'One side thins out. Hop over, or hold on.'],
      ['First trees', [0.18, 0.24], 'N nN nN', 'Between them, please.'],
      ['Log flume', [0.21, 0.27], 'Z V', 'Down the chute.'],
      ['Alpine meadow', [0.24, 0.3], 'N O5 N', 'Pick your own way down.'],
      ['The cliff', [0.27, 0.34], 'D jN N', 'It is not as far as it looks.'],
      ['Goat path', [0.3, 0.37], 'S S hS rN', 'They make it look easy.'],
      ['The village', [0.33, 0.4], 'bN bN nN', 'Over the roofs.'],
      ['Vineyards', [0.36, 0.43], 'R E E N', 'Row after row.'],
      ['The beach', [0.4, 0.47], 'N J1 K N*1.4', 'Straight at the light.'],
    ],
  },
  // Twenty rooms of a few seconds each.
  doo: {
    tier: 2, stages: true, tries: [1.15, 2.6], style: 'Technical', about: 'Twenty doors. Behind each one a small room with one thing to do',
    acts: [
      ['One ramp', [0.1, 0.13], 'P N N', 'That is all.'],
      ['Left', [0.12, 0.15], 'lN N', 'Lean.'],
      ['Right', [0.14, 0.17], 'rN N', 'And back.'],
      ['Tunnel', [0.16, 0.19], 'V N', 'Inside.'],
      ['Keyhole', [0.18, 0.21], 'nN N', 'Between the posts.'],
      ['Hop', [0.2, 0.23], 'N H4 N', 'Do not stop.'],
      ['Wall', [0.22, 0.25], '[ N', 'Only one side.'],
      ['Hill', [0.24, 0.27], 'R N', 'Up. Down.'],
      ['Leap', [0.26, 0.29], 'jN N', 'Further than you think.'],
      ['Snake', [0.28, 0.31], 'Z N', 'It wiggles.'],
      ['Corner', [0.29, 0.33], 'N<40 N', 'Around it.'],
      ['Needle', [0.31, 0.34], 'W N', 'It gets thin.'],
      ['Launch', [0.32, 0.36], 'A N', 'Off the tip.'],
      ['Three beats', [0.34, 0.37], 'E E E N', 'One, two, three.'],
      ['Drop', [0.35, 0.39], 'D N', 'Down.'],
      ['Push', [0.37, 0.4], 'N B N', 'Faster.'],
      ['The mill', [0.38, 0.42], 'sN N', 'Wait for nothing. Aim for the gap.'],
      ['Half-pipe', [0.4, 0.43], 'U N', 'Big walls.'],
      ['Swap sides', [0.41, 0.45], 'X N', 'Left, then right.'],
      ['The last door', [0.43, 0.48], 'nN jN N*1.2', 'Out.'],
    ],
  },
  // A room with one ramp, a room with two, and so on up to ten.
  cnt: {
    tier: 2, stages: true, tries: [1.1, 4.5], style: 'Technical', about: 'One ramp, then two, then three. By ten you will wish it had stopped at nine',
    acts: [
      ['One', [0.1, 0.12], 'P', 'One ramp.'],
      ['Two', [0.11, 0.15], 'N lN', 'Two ramps.'],
      ['Three', [0.14, 0.18], 'N rN N', 'Three ramps.'],
      ['Four', [0.17, 0.22], 'V N lN N', 'Four, with a tunnel.'],
      ['Five', [0.2, 0.26], 'E E E E N', 'Five quick ones.'],
      ['Six', [0.23, 0.3], 'N [ N ] lN N', 'Six, off the walls.'],
      ['Seven', [0.26, 0.33], 'N lN nN N V rN N', 'Seven. Keep counting.'],
      ['Eight', [0.29, 0.36], 'N V N<20 N W N>20 V N', 'Eight, round the houses.'],
      ['Nine', [0.32, 0.4], 'N A N nN jN lN rN V N', 'Nine. Nearly.'],
      ['Ten', [0.35, 0.45], 'N [ nN ] V W jN S N N', 'Ten. No more after this.'],
    ],
  },
  // Every part is the other world of the one before it.
  dan: {
    tier: 2, stages: true, tries: T2, style: 'Technical', about: 'Two worlds in one place. Every door turns day into night, and night back into day',
    acts: [
      ['Sunrise', [0.1, 0.15], 'P N N R', 'Wide and easy. Enjoy it.'],
      ['First stars', [0.13, 0.18], 'N nN nN', 'By night it is all gates.'],
      ['Morning', [0.15, 0.2], 'R lN R', 'By day it rolls.'],
      ['Moonlight', [0.19, 0.24], 'V W N', 'Thinner now.'],
      ['Noon', [0.21, 0.26], 'K K N', 'Long and bright.'],
      ['Witching hour', [0.25, 0.31], 'N sN [ N', 'Something is turning out there.'],
      ['Afternoon', [0.27, 0.32], 'N O5 N', 'All the room in the world.'],
      ['Owls', [0.31, 0.37], '] [ nN N', 'Wall, wall, gate.'],
      ['Golden hour', [0.33, 0.38], 'A N R', 'Fly while you can see.'],
      ['Midnight', [0.37, 0.43], 'Z nV N', 'Follow the lamps.'],
      ['Dawn chorus', [0.4, 0.46], 'N R jN N*1.3', 'You made it through.'],
    ],
  },

  // --- Tier 3 ---------------------------------------------------------------------------------
  // Three lanes, and a medal for the ways that were taken.
  thr: {
    tier: 3, stages: true, tries: T3, routes: true, style: 'Full speed', about: 'Green, yellow or red: three lanes at every split, and a medal for the line you take',
    acts: [
      ['Staging lights', [0.3, 0.37], 'P N N lN rN V N N', 'Green is safe. Yellow is thin. Red is one long jump.'],
      ['First pick', [0.33, 0.41], 'N Q N rN N', 'Choose before you leave the ramp.'],
      ['Practice yard', [0.37, 0.44], 'N [ ] nN N V N', 'No choice here. Just clean lines.'],
      ['Second pick', [0.4, 0.47], 'N N<20 Q N lN N', 'Red all the way is a gold line.'],
      ['Chicane', [0.42, 0.49], 'N lN rN lN rN nN N', 'Left, right, left, right.'],
      ['The long straight', [0.44, 0.51], 'N N<15 Q N K N', 'You are fast. Is red still a good idea?'],
      ['Rumble strips', [0.46, 0.53], 'N E E E V N N', 'Short and loud.'],
      ['Fourth pick', [0.48, 0.55], 'N nN Q N [ N', 'Gate first. Then pick.'],
      ['Hairpins', [0.5, 0.57], 'N N<35 V N>35 N rN N', 'Turn before you leave.'],
      ['Under the bridge', [0.52, 0.59], 'N nV nN Q N N', 'Thread it, then choose.'],
      ['Back to back', [0.54, 0.61], 'N Q N Q N', 'Two in a row.'],
      ['Photo finish', [0.56, 0.65], 'N lN N Q N nN jN N*1.3', 'Everyone is watching.'],
    ],
  },
  // A museum after dark. Doors in the side of it, and ways that are not on the plan.
  hei: {
    tier: 3, stages: true, tries: T3, routes: true, style: 'Technical', about: 'A museum at night. The plan shows one way through. There are six more that it does not show',
    acts: [
      ['The skylight', [0.3, 0.37], 'P N N V rN N lN N', 'In through the roof.'],
      ['Ticket hall', [0.33, 0.41], 'N J2 nN N N', 'Gold on the right. That is not on the plan.'],
      ['Laser room', [0.37, 0.44], 'N nN nN V nN N', 'Touch nothing red.'],
      ['Old masters', [0.4, 0.47], 'N [ ] [ N J1 N', 'Or straight on, if you dare.'],
      ['The dinosaur', [0.42, 0.49], 'N R lN H5 N V N', 'Along its back.'],
      ['Mummy crypt', [0.44, 0.51], 'V nV N J2 N N', 'Another gold door.'],
      ['Armor gallery', [0.46, 0.53], 'N W lW rW N N', 'Everything here is sharp.'],
      ['The guard', [0.48, 0.55], 'N sN N J1 nN N', 'He turns around every few seconds.'],
      ['Modern art', [0.5, 0.57], 'X N U ] N N', 'You would not understand.'],
      ['Air vents', [0.52, 0.59], 'N V Z N J2 N N', 'Tight, and then tighter.'],
      ['The vault', [0.54, 0.61], 'N nN D nN N [ N', 'Forty tons of door. It is open.'],
      ['Getaway', [0.56, 0.66], 'N*1.5 J1 N N jN nN N*1.3 N', 'No lights. Go.'],
    ],
  },
  // Two tracks, side by side all the way. Out on one, home on the other.
  bac: {
    tier: 3, stages: true, tries: T3, twin: { apart: 780, sides: [-1, -1, -1, 1, 1, -1, -1, 1, 1, 1, -1, 1] }, style: 'Technical', about: 'Two tracks side by side all the way. Out on the left one, home on the right, and swap as often as you dare',
    acts: [
      ['Platform one', [0.3, 0.36], 'P N N N V N N', 'The left track is yours. The other one is real too.'],
      ['Out of town', [0.33, 0.4], 'N lN rN V N N', 'Somebody else could be riding beside you.'],
      ['The cutting', [0.36, 0.43], 'N [ ] N nN N', 'Walls on both sides.'],
      ['Change here', [0.38, 0.45], 'N N V lN N N', 'Over to the right track. One big crossing.'],
      ['Freight yard', [0.41, 0.48], 'N E E E N nN', 'Wagon after wagon.'],
      ['Back again', [0.43, 0.5], 'N V N rN W N', 'And over to the left.'],
      ['The viaduct', [0.45, 0.52], 'N W lW N V N', 'Thin, and a long way up.'],
      ['Points', [0.47, 0.54], 'N nN V N [ N', 'Over once more.'],
      ['Night train', [0.49, 0.56], 'N R N Z N', 'It rolls. Let it.'],
      ['The tunnel', [0.51, 0.58], 'V nV N V N', 'Lights on.'],
      ['Signal box', [0.53, 0.6], 'N jN nN N ] N', 'Left again. Watch the gate.'],
      ['End of the line', [0.56, 0.64], 'N N V nN jN N*1.3 N', 'Home on the right. Mind the gap.'],
    ],
  },
  // A ridge that keeps changing its good side.
  raz: {
    tier: 3, stages: true, tries: T3, style: 'Technical', about: 'The back of something very old. Its good side changes halfway: hop over the top, or hold on',
    acts: [
      ['The tail', [0.3, 0.36], 'P N X N N N', 'The wide side becomes the thin one.'],
      ['First spines', [0.33, 0.4], 'N X rN X N', 'Hop over the top, or hold on where it is thin.'],
      ['Ribs', [0.36, 0.43], '[ ] [ ] N N', 'From rib to rib.'],
      ['The hip', [0.38, 0.45], 'N X<25 N X N', 'Round the bone.'],
      ['Old scars', [0.41, 0.48], 'N nN X nN N', 'Thread, hop, thread.'],
      ['Backbone', [0.43, 0.5], 'X N X N', 'Two long ones.'],
      ['Between the plates', [0.45, 0.52], 'N nN nV X N', 'They stand close.'],
      ['The shoulder', [0.47, 0.54], 'D N X lN N', 'Down one side of it.'],
      ['Wing bones', [0.49, 0.56], 'N W X rW N', 'Thin as a pencil.'],
      ['The neck', [0.5, 0.57], 'X>25 Z N N', 'It is turning its head.'],
      ['Horns', [0.52, 0.59], 'N nN A N X N', 'Off the tip, and back on.'],
      ['It wakes up', [0.54, 0.63], 'N X jN X N N*1.3', 'Leave. Now.'],
    ],
  },
  // Roofs. Every ramp is the top of a building.
  bld: {
    tier: 3, stages: true, tries: T3, style: 'Full speed', about: 'A city of giant blocks. Every ramp is the roof of something a hundred floors high',
    acts: [
      ['Crane drop', [0.3, 0.37], 'P bN bN lbN bN V N', 'They are buildings. You are on the roof.'],
      ['Downtown', [0.33, 0.41], 'bN rbN lbN nbN bN N', 'Roof to roof.'],
      ['The avenue', [0.37, 0.44], 'N [ ] [ bN N', 'Along the glass.'],
      ['Water towers', [0.4, 0.47], 'bN H5 bN H4 N', 'Hop over the small ones.'],
      ['Corner office', [0.42, 0.49], 'bN bN<35 bN bN>35 N', 'Round the tall one.'],
      ['Long gap', [0.44, 0.51], 'bN jbN bN jbN N', 'The street is down there. Do not look.'],
      ['The elevator', [0.46, 0.53], 'D bN V D bN N', 'Only goes one way.'],
      ['Construction site', [0.48, 0.55], 'bN sbN N W bN N', 'The crane swings. Time it.'],
      ['Penthouse', [0.5, 0.57], 'U bN nbN nN N', 'Through the living room.'],
      ['High low', [0.52, 0.59], 'N I bN bN N', 'Over the bridge or under it.'],
      ['The narrow block', [0.54, 0.61], 'bN W N bN lW N bN N', 'Nobody knows who lives there.'],
      ['Top floor', [0.56, 0.65], 'bN jbN N nbN lbN N N*1.3', 'One last leap over the whole city.'],
    ],
  },
  // Three rides, each as long as four parts elsewhere, with a big jump in the middle of it all.
  air: {
    tier: 3, stages: true, tries: [6, 10], giant: true, style: 'Full speed', about: 'Three enormous rides down a ski hill. Every jump tips you up at the end, so leave high and hold on',
    acts: [
      ['The normal hill', [0.28, 0.4], 'P N A N nN A V N K A N N lN rN A nN N N N', 'Ride to the very tip, and fly.'],
      ['The large hill', [0.36, 0.47], 'N A nN R A N [ ] A nN V N nN A N rN N', 'Further, this time.'],
      ['The flying hill', [0.42, 0.54], 'N A nN Z A N N A nN B jN nN A N V N A N*1.3 N', 'The crowd goes quiet.'],
    ],
  },
  // Wheels that turn in the gaps, and weather that goes from storm to calm.
  clk: {
    tier: 3, stages: true, tries: T3, style: 'Technical', about: 'Inside a tower clock. The ramps stand still, but the wheels between them do not',
    acts: [
      ['Wound up', [0.3, 0.36], 'P N N sN N V N', 'The bars turn. There is always a way past.'],
      ['Quiet hall', [0.32, 0.38], 'N K R N N', 'Calm. Breathe.'],
      ['The first wheel', [0.37, 0.44], 'N sN N sN V N', 'Look where they are going, not where they are.'],
      ['Dust and light', [0.37, 0.43], 'U N K N N', 'Nothing moves in here.'],
      ['Escapement', [0.42, 0.49], 'N sN nN sN N N', 'Wheel, gate, wheel.'],
      ['The bell', [0.41, 0.47], 'R jN R N N', 'It rings once an hour.'],
      ['Going train', [0.46, 0.53], 'E E sN E E sN N', 'Tick, tick, tick, tick.'],
      ['Behind the face', [0.45, 0.51], 'V U N K N', 'You can see the town through it.'],
      ['The hour hand', [0.5, 0.57], 'N sN W sN [ N', 'Slow, but very large.'],
      ['Counterweights', [0.48, 0.55], 'D N R D N N', 'Down, and down again.'],
      ['One minute to', [0.52, 0.6], 'N sN sN nN sN N', 'All at once.'],
      ['Twelve', [0.54, 0.64], 'N sN V N sN N*1.3 N', 'Twelve strokes. Be gone by the last.'],
    ],
  },
  // Over the grass, and under it.
  und: {
    tier: 3, stages: true, tries: T3, ground: 2300, style: 'Technical', about: 'Half of it over the meadow, half of it under the roots. Every hole in the ground is a door',
    acts: [
      ['The meadow', [0.3, 0.36], 'P N R N lN N N', 'Nice up here.'],
      ['Down the hole', [0.33, 0.4], 'D V nN V N', 'Somebody lives down here.'],
      ['Molehills', [0.36, 0.43], 'R H5 R N N', 'In and out of the sun.'],
      ['Roots', [0.38, 0.45], 'N nN ] [ nN N', 'Between them. They hold up the trees.'],
      ['Bee garden', [0.41, 0.48], 'N O5 N rN N', 'Everyone picks their own flower.'],
      ['Crystal hall', [0.43, 0.5], 'Z N [ N V N', 'It glows.'],
      ['The brook', [0.45, 0.52], 'N H5 K N R', 'Stone, stone, stone, grass.'],
      ['The burrow', [0.47, 0.54], 'V Z nV N N', 'Left at the kitchen.'],
      ['Mushroom ring', [0.49, 0.56], 'N N<30 R N>30 N N', 'Do not step inside it.'],
      ['The ant road', [0.51, 0.58], 'N E E E E nN N', 'Keep in line.'],
      ['Thistles', [0.53, 0.6], 'N X nN W N N', 'They sting.'],
      ['Back to the light', [0.55, 0.64], 'N*1.5 V nV U N jN N*1.3', 'Up and out.'],
    ],
  },
  // One day, from the beach to the bottom of the sea.
  smr: {
    tier: 3, stages: true, tries: T3, style: 'Technical', about: 'One long day: the beach, the skatepark, the water slides, and then down to the bottom of the sea',
    acts: [
      ['Sandcastles', [0.3, 0.36], 'P N bN N rbN N N', 'The beach, nine in the morning.'],
      ['The dunes', [0.33, 0.4], 'R lN R R N', 'Hot sand. Do not stop.'],
      ['The pier', [0.36, 0.43], 'N H5 N E E N', 'To the end, and off.'],
      ['Drop-in', [0.38, 0.45], 'U U N N', 'The skatepark. Same rules as the sea.'],
      ['Snake run', [0.41, 0.48], 'Z U Z N', 'Ride the wall the bend pushes you into.'],
      ['Kickers', [0.43, 0.5], 'A N A N U', 'Off the lip.'],
      ['Ticket, please', [0.45, 0.52], 'N V Z V N N', 'The water park. No running.'],
      ['Family or expert', [0.47, 0.54], 'N Y1 N Q N', 'Read the sign.'],
      ['The big slide', [0.49, 0.56], 'D V D V N N', 'The line was worth it.'],
      ['Under the waves', [0.51, 0.58], 'N K nN K N', 'It is quiet down here.'],
      ['The wreck', [0.53, 0.6], 'N V nV X N N', 'In at the bow, out at the stern.'],
      ['Lantern fish', [0.55, 0.64], 'N nN Z jN J2 N*1.3', 'Follow the small lights to the big one.'],
    ],
  },
};
