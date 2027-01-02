# Saddle Up

A 3D horse-riding and show-jumping game in a single HTML file, built with [three.js](https://threejs.org/).

Ride one of thirteen animals (five horses and ponies, a giraffe, a unicorn and a dragon that fly all the way to space, and an Arabian, a Camargue horse and a zebra who live on an island across the sea, and two turtles you can dive with) around a ten-fence show-jumping arena or a smaller pony arena, then head out over rolling hills to a cross-country course with a bank and a water jump. Time your jumps to go clear: run into a fence, rock or tree and your horse stops dead.

Back at the yard, a French *ferme équestre*, you look after your horse, ride school figures in the manège, turn horses out to the pré, and revise for the **Galop 1** (the first French riding exam). The yard, the care activities and the Galop 1 trainer are in French.

## Play

**Play online: https://jmcx.github.io/Saddle-Up/**

To run it locally, open `index.html` in a modern browser. Three.js loads from the jsDelivr CDN, so you need an internet connection.

If your browser blocks the page when it's opened straight from disk, serve the folder locally:

```bash
python3 -m http.server 8765
```

Then go to http://localhost:8765.

## Controls

| Key | Action |
|---|---|
| ↑ / ↓ | Riding: change gait: rein back, halt, walk, trot, gallop (↓ at a halt steps backwards) |
| ← / → | Riding: steer |
| Arrow keys on foot | Hold ↑ to walk forward (tap ↑ twice to run), hold ↓ to step back, ← → turn on the spot |
| Space | Jump. On the unicorn: hold to fly up, let go to glide down. On a turtle in the water: hold to swim up |
| X | On a turtle in the water: hold to dive |
| E | Get off and lead your horse on foot, get back on, or take the lead of the horse you're standing by (works on the move: the horse pulls up) |
| Q | Let go of the lead and leave the horse where it stands |
| F | Do what the prompt at the bottom of the screen says (look after a horse, tighten the girth, choose a figure, sit down and revise…). You can also tap the prompt |
| P | Switch rider: Mélienette or Nanou |
| Tab / Shift+Tab | Next / previous animal: it comes straight to you, and the one you had goes back home. The keys 1–8 pick one directly |
| T | Time of day: dawn, day, golden hour, dusk |
| Y | Pick the weather: clear, cloudy, rain, fog (switches to manual weather) |
| U | Auto weather on/off |
| C | Change course: show-jumping arena, pony arena, cross-country, stable yard, trail course, sky course, space course, jousting lists, Sun Island, volcano race, coral reef, tall ship |
| R | Reset the course and score |
| M | Sound on/off |
| Drag / scroll | Orbit and zoom the camera |

On phones and tablets, on-screen buttons appear for steering, gait and jumping. Drag the scene to look around.

## Horses and riders

There are eight animals you can ride. The first five each live in their own box in the stable, with their name on the box.
The giraffe is too tall for a box and the unicorn and the dragon need room for their wings: they wait on the grass just outside the yard's gateway.

| # | Name | Breed | Type |
|---|---|---|---|
| 1 | Comet | Thoroughbred (bay) | Horse |
| 2 | Onyx | Friesian (black, feathered legs) | Horse |
| 3 | Pebble | Welsh Pony (dapple grey) | Pony |
| 4 | Biscuit | Shetland Pony (piebald) | Pony |
| 5 | Hazel | Donkey (grey-dun) | Donkey |
| 6 | Acacia | Giraffe (patched coat, very long neck) | Giraffe |
| 7 | Stardust | Unicorn (white, rose mane, golden horn, wings) | Unicorn |
| 8 | Ember | Dragon (green scales, two horns, big orange wings, a roar instead of a neigh) | Dragon |

The chip at the top of the screen shows who you are with. Its arrows (or Tab and Shift+Tab) go round the animals, and a click on
the name opens the whole list.

Smaller mounts take quicker, shorter strides and jump lower, so the ponies and the donkey suit the smaller fences.

You play as one of two riders. Pick them in the panel at the bottom left, or press P:

- **Mélienette:** green jacket, dark hair in a bun.
- **Nanou:** a bit smaller, blue jacket, cherry blonde hair cut in a bob with a straight fringe.

Your rider stays the same size and in the same clothes whichever horse they ride.

## Flying and the sky course

The unicorn and the dragon can fly, and there is only one thing to learn: **hold Space to go up, let go to glide down**. Steering and gaits
work as on the ground, so gallop to fly fast, or halt to go straight up and down. From a standstill, Space takes off straight away; a quick tap is
still an ordinary jump. Let go and your animal glides gently down and lands by itself. Above the treetops it passes over
everything; lower down it can still bump into trees and walls. You can't get off in the air.

The **sky course** (press C until you reach it) puts you on the unicorn (or the dragon, if you are already riding it) on the grass outside the yard. Twelve golden rings hang
in the air in a big loop, with a trail of little stars showing the way from one to the next. Fly through them in order: the ring
to aim for is the bright one. A ring you fly past is missed and the next one lights up. The clock starts when you take off, and
your best round (most rings, then fastest) is kept. R starts again.

In a shared game your friends see you fly, in the sky and in space.

## Space

Keep holding Space and you go higher than the clouds. About 45 m up the climb turns into a fast rush, the sky goes dark, the stars
come out, and your rider gets a **cosmonaut helmet**. Around 150 m up you are in space.

- **Floating:** in space, letting go of Space sinks you gently and then you float; you can't fall out by accident.
- **Planets:** six little planets hang up there. Fly over one and let go
  to land on it, then walk around. Walk off the edge and you simply fly again.
- **Aliens** live on the planets. They turn to look at you, wave and hop, and press **F** next to them to say hello: they answer.
- **Flying saucers and space rocks** drift about. Bump into one and you are pushed away.
- **Back to Earth:** press **F** ("Retour sur Terre") to dive back down. You can only get off your animal on the ground.

The **space course** (press C until you reach it) starts on the violet planet, on the dragon unless you already ride a winged
animal. Fly through the ten blue star gates in order, with a trail of little stars showing the way. Three saucers patrol across the
route and rocks sit beside it: each bump adds 3 seconds. After the last gate, land on the green planet where the aliens live to
stop the clock. Your best round (most gates, then fastest) is kept. R starts again.

## Sun Island

The green country you start in is now surrounded by sea, and east of it, across a narrow strait, lies a second country:
**Sun Island**, dry and golden, with palms, flat-topped acacias, cacti, red rocks and a smoking volcano.

- **Getting there:** fly. Take the unicorn or the dragon, head east past the jousting lists (a signpost on the shore points the
  way, and the red and white lighthouse on the island's cape shows where to aim) and cross the water. A sea wind carries anything
  that flies over open water, so the crossing itself takes a few seconds. Or press C until you reach **Sun Island** to start there.
- **The sea:** any animal can wade in the shallows, but only wings and turtles cross deep water.
- **The ranch:** white walls and red tiles, with an open shelter where the island's three animals live: **Sirocco** the Arabian,
  **Mistral** the Camargue horse and **Zigzag** the zebra. Pick them from the animal list like the others. There is a round
  corral, a well, a wind pump that turns, and a house you can go into.
- **The house:** ride up to the steps and press F to get off and go in (animals wait outside). Everything is done with F.
  - **Cook:** open the recipe book on the blue worktop and choose crêpes, a pizza, a chocolate cake, a fruit salad or biscuits for
    your horse. Fetch what you need from the larder, the fridge, the fruit basket and the vegetable garden outside, mix it, then
    bake or fry it. Take it off the heat while the bar is green for three stars. Then sit down at the table and eat it.
  - **Hot chocolate:** heat the milk, add the chocolate, choose what goes on top, and drink it wherever you like.
  - **Downstairs:** light the fire, stroke Bao the kitten, play the piano (keys 1 to 8), or sit down in any chair.
  - **Upstairs:** read a story in the tent, ride the rocking horse, sleep until morning, and out on the balcony lie in the hammock
    or look through the telescope.
- **Wildlife:** flamingos in the lagoon, turtles on the west beach, dolphins leaping in the strait and three wild zebras
  grazing under the acacias (gallop at them and they trot away).
- **From space** you can see both countries and the sea between them.

## The turtles and the coral reef

Two turtles live on the island's south beach: **Noisette**, a giant tortoise, and **Azur**, a sea turtle. Pick them from the animal
list, or press C until you reach **Coral reef** to start on Azur at the water's edge.

- **Swimming:** walk into the sea and the turtle floats. Hold **X** to dive and **Space** to come up; let go and it stays at that
  depth. Gaits and steering work as on land. Azur is slow on the sand and fast in the water, Noisette the other way round.
  Your rider puts on a diving mask and snorkel. To get off, swim back to a beach.
- **The reef** lies just south of the beach, and you can see it through the water from above: coral gardens, a kelp forest, shoals of fish that
  dart out of your way, rays, jellyfish and a whale that sings.
- **Five places to find:** the coral garden, a shipwreck (swim in through the hole in her side: there is a treasure chest in the hold, F opens it),
  the temple of the great turtle, the giant kelp forest and the blue hole with its crystals.
- **Twelve pearls** in giant clams. Find them all and the stone turtle wakes, and your turtles wear a string of pearls. What you
  have found is kept for next time.

## The tall ship

A tall ship sails round and round the bay, one lap in about eleven minutes. Press C until you reach **Tall ship** to start on her deck.

- **Landing:** fly over her with the unicorn or the dragon and let go of Space. She carries you along, and you can walk about, get off,
  go up the ramps to the wheel and ring the bell (F).
- **The hold:** the ramp behind the main mast leads down to her stable, where six horses live: Écume, Pirate, Perle, Marin, Corail and Mousse.
  They look up when you come. F strokes them, and F again gives them a carrot or an apple. (The giraffe is too tall to go down.)
- **From the water:** swim up to her side with a turtle and press F to get aboard. At the rail, F takes a turtle back into the sea, and
  puts any other animal that can't fly down on the nearest beach.

## Jousting

Press C until you reach the **jousting lists**, a level field south-east of the arena with a long striped barrier (the tilt). You
ride north with the tilt on your left. It is the hardest thing in the game, made for older players, and it needs a mouse and a
keyboard.

- **Ride:** the arrows as usual. Speed counts, and so does a straight line close to the tilt. Touching the tilt costs a point.
- **Lower the lance:** hold Space (there is no jumping in the lists). It comes down slowly, and once it is down it gets heavy and
  starts to sway, so lowering it too early is as bad as too late.
- **Aim:** move the mouse. A small circle shows where the tip is; it bounces with the horse's stride.

Press **F** at the start of the lane to choose an event:

- **Les anneaux:** five hanging rings, each smaller than the last. Spear them on the tip; small rings and faster gaits score more.
- **La quintaine:** a shield on a turning arm, three passes. The centre scores most. At a walk the sandbag catches you.
- **La joute:** four passes against a knight who rides at you from the other end: Sire Gontran (easy), Dame Aliénor (medium) or
  the Chevalier Noir (hard). Breaking your lance on the shield scores 3, on the chest 2, on the arm 1, and the very centre of the
  shield 5. A touch at less than a trot does not break the lance and scores nothing. Never hit the horse: it costs 2 points.
  Your horse drifts away from the tilt as the knight comes closer, so keep steering. Nobody gets hurt: a knight hit dead centre
  at a gallop sits down in the sand.
- **Défier un ami:** in a shared game (the Amis button), the same menu lists your friends. Challenge one and, if they accept,
  you joust each other for four passes, one from each end, with the same scoring. Each pass starts when both riders are back at
  their end. Each player's own game judges their own lance, on the friend as they see them. A rider hit dead centre at a gallop
  sits down in the sand until the next pass. Everyone at the lists sees the others' helms, shields and lances.

Best scores and the knights you have beaten are kept.

## Jumping

- The stride meter at the bottom of the screen appears as you approach a fence. Press Space when the marker is in the green zone and it says "Jump now!".
- At a gallop that's about 5–9 m before the fence. At a trot you can only clear the smallest fences.
- Both the forehand and the hindquarters have to clear the fence.
- Just a little low: a rail falls (or you rap a solid fence) and you get a fault, but you keep going.
- Too early, too late or no jump at all: you crash or refuse, and the horse stops.
- Knocked rails go back up a few seconds after you ride away.

## The volcano race

Press C until you reach **Volcano race**: one lap of the island against three riders, Pépita on a zebra, Basile on a Friesian and
Colombe on a Camargue horse. They ride at the pace of whatever animal you are on, so a pony can win as well as a Thoroughbred.

- **Golden carrots** give you a burst of speed.
- **Geysers** blow in turn. Ride over one while it blows and it throws you through the air.
- **Lava fissures** cross the track: jump them (Space), or hot hooves slow you down.
- The track climbs the side of the volcano and goes through a **lava tunnel** full of glowing crystals.

There are three levels (Tranquille, Rapide, Volcanique), chosen at the starting line or after a race. Your best time at each is kept.
Win, and the volcano erupts.

## The bay

The two countries lie in a bay ringed by real mountains (the Matterhorn, Mont Blanc, the Tre Cime, the Eiger, the Torres del Paine and
the Écrins), shaped from elevation data at about an eighth of their size. Between them: a castle on a rock, sea stacks and a rock arch, a tall ship under sail and hot-air balloons.

## The castle

A castle stands on a great rock in the bay. Fly there on an animal with wings, or press C until it says "Castle" to start before its gate
with any horse. The lawn round it is solid ground right up to the cliff, and so are its walls.

- **Five golden keys** are hidden in and around the castle. Find them all and the treasure room opens. The knight at the gate has hints (F).
- **The great hall** has thrones, a feast, and a passage that isn't easy to see.
- **The walls:** a ramp behind the keep leads up to the walk along the top. Ride all the way round, and ring the bell over the gate.
- **The lap:** start at the sign by the path and ride under the eleven flower arches outside the walls. Your best time is kept.
- There are also the royal stables, with hay, and a hedge maze.

## Trail course

West of the stable is a fenced sand area with two trail obstacles. Press C until it says "Trail course" to start at its gateway.

- **Seesaw bridge:** a 5 m plank on a log pivot. Walk on at the end that's down (it's painted yellow at both ends). As your horse passes the middle, the plank tips over with a thump, and you walk off the other end. Crossing it end to end scores a clear; stepping off the side is a fault. The raised end is too high to step onto, so come at it from the low end.
- **Slalom:** six striped poles 6 m apart, with cones at each end. Weave through them on alternating sides, starting from either end, at a walk or a trot. A clean run shows your time and scores a clear. Each pole you pass on the wrong side, or knock over, is a fault. Knocked poles stand back up once you've ridden away.

Horses now turn a little tighter at a walk and trot (it makes the slalom possible at a trot), and the same as before at the gallop.

## The yard: la ferme équestre

West of the arenas is a farm riding school, inspired by the Ferme équestre du Loret near Nantes. Press C until it says "Stable yard" to start there. Signs are in French.

- **Le manège:** a covered 42 × 20 m school with a sand floor and big letters round the walls (A and C on the short sides, K-E-H and F-B-M on the long sides). No jumps: it's for figures (see below).
- **L'écurie:** boxes for the five horses you can ride, with their names, hay and a water bucket. Go in on foot to take one out. The **sellerie** (tack room) and the **bureau** open off the aisle.
- **Le club house:** in the stone farmhouse, with tables, posters and a hot-chocolate corner. Sit at the table to revise your Galop 1.
- **La stabulation libre:** an open shed and paddock where six ponies live loose: Frisette, Cowboy, Happy, Armstrong, Caramel and Réglisse. Walk up and press F to stroke one; the game tells you its coat.
- **Le pré:** a fenced field north of the yard, at the end of the track, with a shelter and a trough. The mare Hirondelle lives there with her foal, Filou.
- Also a hay barn with the feed room, a grooming bay, a round pen, a trough, a muck heap and a few hens.
- **Roofs fade** while you're inside a building, and the camera stays inside the walls.
- **Walls and fences are solid:** walking into one just stops you, but hitting one at a trot or faster counts as a crash.

### Looking after your horse

On foot, stand by a horse and press F ("S'occuper de…") for its care menu.

- **Tighten the girth (ressangler):** a horse fresh from its box has a loose girth, and you can't get on until you've tightened it. Resetting the course (R) or changing course (C) puts you straight in the saddle, so quick play is never blocked.
- **Grooming (pansage):** pick the tool and brush the horse: étrille first on the fleshy parts (never the head or legs), then the bouchon, then the brosse douce for the head and legs, and the cure-pieds for the feet. A wrong choice is explained, never punished. Horses get muddy with riding and shine after a good groom.
- **Feeding:** hay (fourrage) at the box, one ration of pellets (granulés) fetched from the feed room, and a treat or two (carrot or apple) on a flat hand. Too many pellets are refused.
- **Water:** each box bucket empties over time; refill it. A horse you're leading can also drink at the yard trough.
- **Tack:** saddle and bridle your horse step by step, or take the tack off (it then wears a halter). In the sellerie you choose the saddle, pad colour, leather and noseband, with the right size for a pony or a horse, and you clean the tack with water and glycerine soap.

### Safety: never walk behind a horse

On foot, if you go close behind a horse's hindquarters, it pins its ears back as a warning. Stay there and it kicks: you are knocked onto your back, then get up again with a reminder of how to go round a horse safely. It applies to every horse and pony, including the mare and foal. The horses in the écurie stand with their hindquarters to the box door: walk in (you speak to the horse as you come in) and pass along its shoulder; running in still surprises it.

### Figures in the manège

Ride (or lead) into the manège and a figure is traced on the sand. Follow the trace from its start gate and the game says the figure's name out loud in French and gives you one to three stars for precision.

- Press F ("Choisir une figure") to pick one, on either rein: volte, demi-volte, demi-volte renversée, diagonale, serpentine, cercle, doubler dans la largeur, doubler dans la longueur.
- "Suite libre" proposes them one after another. "Effacer" clears the trace: the game then recognises a volte, cercle, demi-volte, diagonale or serpentine that you ride on your own.

### Turning out to the pré

Lead a horse along the track into the pré and let go (Q), or press F at the gate. It grazes and wanders inside the fence until you come back and take its lead (E). Tack comes off before a horse is turned out. Press F by the fence ("Regarder le poulain") to watch the foal.

### Hay

There's hay in the open boxes, in loose piles around the yard and in a round bale feeder. Walk your horse up to any of it and the horse stops, puts its head down and starts munching, turning its head towards the hay. The pile slowly goes down while it eats, and gets refilled a while after it's finished. Change gait to ride on. This works on foot too, so you can lead your horse to the hay.

## Galop 1

The "Galop 1" button (top right), or the table in the club house, opens the trainer. Each rider has her own progress.

- **S'entraîner:** questions by chapter with the answer explained each time; ones you got wrong come back more often. The 139 questions follow the official FFE Galop 1 programme: general knowledge, knowing the horse, looking after it, working on foot, riding.
- **Les images:** name the parts of the body, legs, head and hoof, the coats (bai, alezan, noir, gris, pie, isabelle, palomino) and the white markings on the head and legs. Look first, then take the quiz.
- **Test blanc:** a 20-question mock exam, marked out of 20, with a review of your mistakes.
- **Je sais, je peux:** the self-assessment sheet.
- **Le parcours:** the steps of the practical test.

## Riding together

Two to four players can share the same yard, each on their own computer.

- One player clicks **Amis** (top right), then **Créer une partie**, and gets a four-letter code.
- The others click **Amis**, **Rejoindre une partie**, and type the code.

You see each other's horse and rider: gaits, jumps, getting on and off, leading and walking on foot, with a tag above each friend giving the rider and the animal ("Nanou · Onyx"), so you can tell friends apart.
The player who created the game is the meeting point: if they leave, the game ends for everyone.
Everything else stays personal: each player keeps their own stable horses, ponies, care, courses and Galop 1 progress, and
players pass through each other.

There is no game server. The browsers talk to each other directly (WebRTC); a free public broker ([PeerJS](https://peerjs.com))
is used for a second to introduce them, so both computers need Internet access at that moment. On the same Wi-Fi the game data
never leaves the house. It also works between two homes when the routers allow it. Guest Wi-Fi networks that isolate devices
from each other will block it.

### Parcours chrono

The **⏱ Chrono** button starts a timed round over the fences of the big arena (10 fences) or the pony arena (8 low ones).
Jump every fence in order, as fast as you can: each fault (a rail down, a refusal, a crash) adds 4 seconds.
Your best time on each arena is kept.

In a shared game, the round is an invitation: your friends get 15 seconds to answer *Je participe* or *Non merci*, then
everyone who said yes lines up side by side before fence 1 and leaves on the same "Partez !". A small board shows how far
each rider is, then the times, and names the winner. Each computer times its own rider, and fences are not shared:
a rail your friend knocks down still stands on your screen.

## On foot

- **Get off (E)** at any pace and the horse pulls up while your rider hops down and leads the horse by the reins from its left shoulder. You can walk or jog alongside, but not jump. The stirrups are run up while nobody's riding.
- **Let go (Q)**, even while you're walking or jogging, and the horse stops and stays where you left it. It grazes, or eats any hay it can reach.
- **Walk around on your own:** hold ↑ to walk forward and ↓ to step back; let go to stop. Tap ↑ twice quickly to run. ← and → turn you on the spot (or steer while you walk).
- **Leading works the same way:** hold ↑ and the horse walks on with you, ↓ backs it up, ← → turn you both. A double-tap on ↑ makes you both jog.
- **Take a lead (E):** walk up to any of the animals (at home, or wherever you left it) and press E to take its lead. The first step is always to hold the lead; then press E again to get on.
- Tab (or the number keys 1–8) is a shortcut: the animal you pick comes straight to you, and the one you had goes back home.
- Resetting the course (R) puts you back in the saddle.

## Pony arena

South of the main arena is a smaller arena with eight low fences (P1–P8, 0.4–0.5 m) for the ponies: a crossrail, verticals, two narrow oxers, a log, a wall and a hedge. They sit four down each long side, so the turns at the ends are clear.

The fences are about 16–17 m apart, which leaves time to land, settle and line up for the next one. They're sized so even the Shetland can clear every one at a full gallop. A Shetland, Welsh Pony, donkey and Thoroughbred each went clear round at a gallop in testing.

Press C or the Course button to ride there. You start lined up in front of P1.

## Cross-country

Ride east out of the arena to find nine cross-country obstacles (XC1–XC9) marked with red and white flags: logs, hedges, a stone wall, a table bank and a water jump. Ride with the red flag on your right.

- **Bank:** too high to walk up, so you have to jump onto it. Ride across the top and you drop off the far side.
- **Water:** jump the log into the pond. Wading slows the horse right down and throws up spray.

## The world

- **Weather:** starts on auto, where a new kind of weather rolls in about every 3 minutes (2½–3½) and blends in over about 30 seconds. Clear and cloudy skies come up most often, then rain, then fog. Pick a weather with Y or the weather button and it switches to manual, so it stays as you set it. Press U or the Auto/Manual button to switch back.

- **Rider:** sits a rising trot, folds forward over jumps, stays balanced when the horse pitches, and holds the reins to a bit and bridle.
- **Hoofprints:** they stay in the sand track and fade after about 45 seconds.
- **Wildlife:** birds peck in the grass and scatter when you gallop past, and three loose horses graze in the pré. They sometimes call back when your horse whinnies.
- **Sound:** hoof beats, snorts after a fast ride, breathing at the gallop, a whinny (or a bray) when you crash, wind at speed, birdsong, splashing and rain.

## How it works

- The horses and rider are built in code from smooth lofted shapes. Nothing is loaded from a model file.
- Each horse leg uses two-bone inverse kinematics, so hooves plant on the ground, even on slopes. Walk, trot and gallop each have a real footfall pattern and blend smoothly into one another. The rider's arms and legs use 3D two-bone IK.
- The terrain is one height function, shared by the ground mesh, the physics and (in GLSL) the grass shader.
- The core game is the script in `index.html`. Everything added on top (care, safety, figures, Galop 1, the ponies and the pré) is a small module in `js/features/`; see `js/features/README.md`.
- Every sound is synthesised with the Web Audio API.
