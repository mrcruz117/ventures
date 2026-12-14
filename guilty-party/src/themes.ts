export type ThemeKey = 'owl' | 'pines' | 'star';

export interface Item { n: string; where: string; key: string; how: string }

export interface Theme {
  name: string;
  short: string;
  at: string;
  deaths: string[];
  blurb: string;
  time: string;
  victim: string;
  victimRole: string;
  dress: string;
  open: string;
  rooms: string[];
  items: Item[];
  cast: [string, string, string, string][];
}

export const THEMES: Record<ThemeKey, Theme> = {
  owl: {
    name: 'Last Call at the Gilded Owl',
    short: 'Gilded Owl',
    at: 'at the Gilded Owl',
    deaths: [
      '{n} ordered "the usual." It was not the usual.',
      '{n} grabbed the nearest glass during a trumpet solo. Wrong glass.',
      '{n} raised a toast to Rex. Then joined him.',
      '{n} said the punch had "a lovely almond finish." Correct, and also fatal.',
      '{n} drank the punch and danced one last Charleston. Gracefully. Then not.',
      '{n} took a sip, said "the band is flat tonight," and was never heard from again.',
      '{n} asked the bartender for something strong. Got it.',
      '{n} insisted on paying for the round. Paid dearly.',
      '{n} slumped into the velvet booth. Very dramatic. Very dead.',
      '{n} downed the punch to win a bet. Won the bet. Lost everything else.',
      '{n} tried the punch "just to be polite." Manners are overrated.',
      '{n} swooned. Everyone assumed it was the music. It was the punch.'
    ],
    blurb: '1926. A jazz supper club. The owner is found dead before the last song.',
    time: '10:40 pm',
    victim: 'Rex Valentine',
    victimRole: 'owner of the Gilded Owl',
    dress: '1920s: suits, flapper dresses, feathers, pearls',
    open: 'The band stopped mid-song. Rex Valentine, owner of the Gilded Owl, has been found dead. The doors are locked until the truth comes out.',
    rooms: ['the Ballroom', 'the Bar', 'the Cloakroom', 'the Kitchen', 'the Back Office', 'the Card Room'],
    items: [
      { n: 'a pearl-handled pistol', where: 'The pistol was kept in a locked drawer behind the bar.', key: 'a key to that drawer', how: 'a single shot, muffled by the band' },
      { n: 'poisoned gin', where: 'The bitter almond poison was locked in the cellar.', key: 'the cellar key', how: 'poison in his last glass of gin' },
      { n: 'a silk stage scarf', where: 'The silk scarves were kept in the dressing room.', key: 'the dressing room key', how: 'strangled with a silk stage scarf' },
      { n: 'a heavy brass ashtray', where: 'The brass ashtray sat in the VIP booth, roped off all night.', key: 'a VIP wristband', how: 'one blow from a heavy brass ashtray' },
      { n: 'a cocktail stiletto', where: 'The stiletto was a display piece in a locked glass case.', key: 'the case key', how: 'a thin blade, gone before anyone noticed' }
    ],
    cast: [
      ['The Bandleader', 'Sharp suit, bow tie, a baton in your pocket', 'Rex was about to replace your band.', 'You have been playing under a fake name for ten years.'],
      ['The Heiress', 'Pearls, gloves, a long cigarette holder', 'Rex knew your family fortune is gone.', 'You pawned your grandmother\'s ring last week.'],
      ['The Bootlegger', 'Pinstripes, fedora, a flask', 'Rex owed you a truckload of money.', 'You have been watering down the club\'s whiskey.'],
      ['The Torch Singer', 'Sequins, a feather boa, red lips', 'Rex promised you top billing, then gave it away.', 'You are secretly engaged to a rival club owner.'],
      ['The Detective (off duty)', 'Trench coat, notebook, a tired look', 'Rex bribed your partner, and you can\'t prove it.', 'You were fired last month and haven\'t told anyone.'],
      ['The Bartender', 'Waistcoat, rolled sleeves, a bar towel', 'Rex docked your wages again.', 'You keep a second set of books.'],
      ['The Society Columnist', 'Cloche hat, pencil behind your ear', 'Rex threatened to sue your paper.', 'Half of your famous scoops are made up.'],
      ['The Dance Champion', 'Fringe, T-strap shoes, a trophy pin', 'Rex bet against you and lost a fortune.', 'You injured your rival before the final.'],
      ['The Cigarette Girl', 'Pillbox hat, a tray of props', 'Rex fired your sister without reason.', 'You read every note left at the tables.'],
      ['The Senator', 'Three-piece suit, a flag pin', 'Rex had photos of you somewhere you shouldn\'t be.', 'You owe the Bootlegger a favour.'],
      ['The Magician', 'Cape, top hat, a deck of cards', 'Rex stole your best act and sold it.', 'Your famous trick is done with a hidden twin.'],
      ['The Doorman', 'Uniform cap, white gloves', 'Rex blamed you for a raid that wasn\'t your fault.', 'You let people in through the kitchen for cash.']
    ]
  },
  pines: {
    name: 'Snowed In at Hollow Pines',
    short: 'Hollow Pines',
    at: 'at Hollow Pines',
    deaths: [
      '{n} warmed up with a mug of punch by the fire. Warmed up permanently.',
      '{n} said "this tastes like after-ski bliss." Half right.',
      '{n} drank the punch and went for a nap in the sauna. Long nap.',
      '{n} chugged it to win a dare. Snowball fights are cancelled.',
      '{n} toasted "to the blizzard!" The blizzard won.',
      '{n} poured a second mug "for the road." There is no road.',
      '{n} took one sip, then a very long lie-down in the snow.',
      '{n} declared the punch "very hygge." It was very poisoned.',
      '{n} sipped quietly in the library. The library is quieter now.',
      '{n} mistook the punch for cocoa. Easy mistake. Final mistake.',
      '{n} drank, sighed, and slid gently under the bearskin rug.',
      '{n} said "I feel funny." Nobody laughed.'
    ],
    blurb: 'A ski lodge in a blizzard. The road is gone, and so is the host.',
    time: '11:15 pm',
    victim: 'Margot Fairweather',
    victimRole: 'owner of Hollow Pines Lodge',
    dress: 'Après-ski: sweaters, scarves, puffer vests, fuzzy socks',
    open: 'The storm cut the road at sundown. At midnight Margot Fairweather, owner of Hollow Pines, was found dead. Nobody has left, so the killer is still in the lodge.',
    rooms: ['the Great Room', 'the Sauna', 'the Wine Cellar', 'the Ski Room', 'the Library', 'the Kitchen'],
    items: [
      { n: 'an ice axe', where: 'The ice axes hung in the locked gear cage.', key: 'the gear cage code', how: 'one swing of an ice axe' },
      { n: 'sleeping pills in her cocoa', where: 'The sleeping pills were in the first aid cabinet.', key: 'the cabinet key', how: 'a cup of cocoa laced with sleeping pills' },
      { n: 'a fire poker', where: 'The fire poker stand was in the private suite.', key: 'a suite keycard', how: 'one blow from the fire poker' },
      { n: 'a frozen leg of lamb', where: 'The lamb was in the walk-in freezer.', key: 'the freezer code', how: 'one blow from a frozen leg of lamb, then it went in the oven' },
      { n: 'a ski pole', where: 'The racing poles were locked in the waxing room.', key: 'the waxing room key', how: 'a sharpened racing pole' }
    ],
    cast: [
      ['The Ski Instructor', 'Team jacket, goggles on your head', 'Margot was selling the lodge, and your job with it.', 'You have never actually passed your certification.'],
      ['The Influencer', 'Designer puffer, ring light energy', 'Margot banned you after a fake review.', 'Your followers are bought.'],
      ['The Heir', 'Cashmere, a signet ring', 'Margot changed her will on Friday.', 'You already spent the inheritance.'],
      ['The Chef', 'Whites, a knit beanie', 'Margot was going to sack you after the season.', 'Your famous stew is from a can.'],
      ['The Avalanche Scientist', 'Fleece, a field notebook', 'Margot ignored your warnings, and people got hurt.', 'Your research grant ran out a year ago.'],
      ['The Retired Champion', 'Vintage race suit, medals', 'Margot told the press you cheated in \'98.', 'You did cheat in \'98.'],
      ['The Lawyer', 'Turtleneck, reading glasses', 'Margot found out you skimmed from her trust.', 'You have a one-way ticket to Lisbon booked.'],
      ['The Snowboarder', 'Baggy layers, a beanie, stickers', 'Margot banned you from the slopes for life.', 'You broke into the lodge last winter.'],
      ['The Wellness Guru', 'Linen, crystals, wool socks', 'Margot refused to rent you the sauna for retreats.', 'You have no qualifications at all.'],
      ['The Snowplough Driver', 'Hi-vis vest, work boots', 'Margot never paid you for three winters.', 'You did not really try to clear the road tonight.'],
      ['The Mystery Novelist', 'Tweed, a scarf, a pen', 'Margot was suing you for putting her in a book.', 'Your next book plots a murder at this lodge.'],
      ['The Former Partner', 'Old lodge sweater, a sad smile', 'Margot bought you out for almost nothing.', 'You still have a key to every door.']
    ]
  },
  star: {
    name: 'Final Night on the Starliner',
    short: 'Starliner',
    at: 'aboard the Starliner',
    deaths: [
      '{n} drank the punch in zero gravity. It went everywhere. So did {n}.',
      '{n} asked the replicator for punch. Got punch. Plus extras.',
      '{n} toasted "to the stars!" and is now among them.',
      '{n} sipped the punch on the observation deck. Great view. Short visit.',
      '{n} said the punch tasted "out of this world." Soon was.',
      '{n} drank it, floated gently, and was filed as space debris.',
      '{n} ran a scan on the punch. Drank it before the scan finished.',
      '{n} took a sip during the asteroid shower. Bad timing all round.',
      '{n} said "this is the best punch in the galaxy." Last review.',
      '{n} drank the punch and politely asked to be ejected out the airlock. Granted.',
      '{n} hiccuped once and drifted off toward Neptune.',
      '{n} raised a glass to the captain. Reunion soon.'
    ],
    blurb: 'A luxury space cruise, last night before docking. The captain is dead.',
    time: '21:30 ship time',
    victim: 'Captain Orla Vance',
    victimRole: 'captain of the Starliner Aurelia',
    dress: 'Retro space: silver, jumpsuits, big collars, glitter',
    open: 'One night before docking, Captain Orla Vance was found dead. The airlocks are sealed. Somebody at this gala did it.',
    rooms: ['the Observation Lounge', 'the Casino', 'the Engine Bay', 'the Hydroponic Garden', 'the Medbay', 'the Galley'],
    items: [
      { n: 'a ceremonial ray pistol', where: 'The ray pistol was in the captain\'s locked cabinet.', key: 'a cabinet passcode', how: 'a blast from the ceremonial ray pistol' },
      { n: 'a sedative hypospray', where: 'The hyposprays were locked in the Medbay store.', key: 'a Medbay pass', how: 'an overdose from a sedative hypospray' },
      { n: 'a gravity wrench', where: 'The gravity wrenches were in the engineers\' locker.', key: 'the locker code', how: 'one blow from a gravity wrench' },
      { n: 'tainted nutrient gel', where: 'The gel synthesiser was in the crew-only pantry.', key: 'crew pantry access', how: 'a tube of tainted nutrient gel' },
      { n: 'a stun baton', where: 'The stun batons were in the security locker.', key: 'a security badge', how: 'a stun baton turned to full power' }
    ],
    cast: [
      ['The First Officer', 'Gold-trim uniform, perfect posture', 'You were passed over for captain. Again.', 'You have been rerouting the ship\'s fuel money.'],
      ['The Android Butler', 'Silver face paint, white gloves', 'The captain was going to switch you off.', 'You are slowly becoming human.'],
      ['The Asteroid Miner', 'Grimy overalls, a lucky rock', 'The captain claimed your asteroid for herself.', 'Your lucky rock is a stolen diamond.'],
      ['The Lounge Singer', 'Sequin jumpsuit, a star clip', 'The captain cancelled your contract.', 'You sing to a backing track.'],
      ['The Galactic Senator', 'A sash, a cape, a big smile', 'The captain could expose your bribes.', 'You are travelling under a false name.'],
      ['The Ship\'s Doctor', 'Lab coat, a glowing stethoscope', 'The captain reported you for a botched surgery.', 'You lost your licence two planets ago.'],
      ['The Card Sharp', 'Visor, waistcoat, holo-cards', 'The captain banned you from the casino.', 'Every card in your deck is marked.'],
      ['The Space Pirate (retired)', 'Eye patch, a long coat', 'The captain arrested you twenty years ago.', 'You are not as retired as you say.'],
      ['The Botanist', 'Overalls, leaves in your hair', 'The captain ordered your garden destroyed.', 'One of your plants is very poisonous.'],
      ['The Heir to a Moon', 'Tiara or crown, a tiny dog', 'The captain knew your moon is bankrupt.', 'You owe the Card Sharp a fortune.'],
      ['The Engineer', 'Tool belt, oil on your cheek', 'The captain blamed you for the reactor leak.', 'You caused the reactor leak.'],
      ['The Time Traveller', 'Mismatched clothes from every era', 'You came back to stop the captain. Or to help.', 'You have no idea what year it is.']
    ]
  }
};
