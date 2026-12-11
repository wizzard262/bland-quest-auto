// Bland Quest Auto: the story. Branch 1: the red light on the dash.
// Who says what, what each action does, what's for sale, and the leads each thing gives.
// Lead targets: a screen ('garage', 'under', 'underZoom', 'dash', 'fuseZoom', 'bench', 'city'),
// a place in town ('place:Halfords Car Parts') or a computer app ('app:Forum').

// =====================================================================
// THE START
// =====================================================================
function STORY_START() {
  job('pickup', 'Pick up the car from the MOT Test Centre', null);
  // you start inside the MOT Test Centre, where your car has just been tested
  S.screen = 'place';
  S.place = 'MOT Test Centre';
  arriveAt(S.place);
  S.inside = true;
  lead('pickup', 'tester', 'Talk to the tester', 'you', 'obviously', 'place:MOT Test Centre');
}
// The first time you talk to the tester: 3 seconds at his counter, then Steve's painting of him handing over the failure sheet
//   (stills/mot.webp, from mot2.png), the usual way; his words wait for it
const MOT_LOOK_MS = 3000;
function motStill() {
  if (window.NO_MOT_STILL) return;                                   // (the tests turn it off, so the start of every test isn't held up)
  moment('look', MOT_LOOK_MS);                                       // you're at the counter…
  ANIM.then = () => flashStill('mot');                               // …then the painting
}
// The tester gives the verdict: great car, but the red light is a fail. Then the real job starts
function motVerdict() {
  S.flags.motDone = true;
  S.inv['mot-sheet'] = 1;                                           // the failure sheet
  finishJob('pickup', 'Picked up the car. It FAILED: a red light on the dash');
  job('light', 'Get the red light off the dash', null);
  note('light', 'The car failed its test: a red light on the dash.', 'info');
  note('light', 'The tester only tests cars. He has no idea what the problem is.', 'x');
  job('codes', 'Find out what the red light means', 'light');
  lead('codes', 'ask-mech', 'Ask a mechanic', 'the tester (sort of)', 'obviously', 'city');
}
// Everything you can ask the MOT tester, and his answers (nearly always the same one)
const TESTER_QUESTIONS = [
  ['Can you fix it?', '"Me? I don\'t fix cars, mate. I only test them. No idea what\'s wrong with it."'],
  ['What does the red light mean?', '"No idea, mate."'],
  ['Who should I take it to?', '"No idea, mate."'],
  ['Is it safe to drive?', '"No idea, mate. It passed the brakes."'],
  ['Could it just be a bulb?', '"No idea, mate."'],
  ['Have you seen one like it before?', '"Every day, mate. No idea what it is, though."'],
  ['Can I rebook for tomorrow?', '"No idea, mate. You\'ll have to ring."']
];
// The questions you haven't asked yet (tap away to stop asking). Each one: you say it, then he answers
function testerQuestions() {
  S.flags.asked = S.flags.asked || {};
  const left = TESTER_QUESTIONS.filter(([q]) => !S.flags.asked[q]).slice(0, 3);     // three at a time, so the bubble stays small
  const options = left.map(([q, answer]) => ({ label: q, run() {
    S.flags.asked[q] = true;
    frustrated();                                                       // (no idea, mate)
    sayMe(q, () => {                                                  // you ask, in your own bubble…
      SPEAKER = keeperHead();                                         // …and he answers in his
      say('MOT Test Centre', answer, testerQuestions());
    });
  } }));
  return options;                                                     // no "Back to the car": you walk out of the door yourself (Steve)
}

// =====================================================================
// THINGS THAT HAPPEN AT A SET TIME (each once)
// =====================================================================
const EVENTS = [
  { id: 'gaz-text', day: 1, mins: 11 * 60, run() {
    textMsg('Mate Gaz', "heard ur car's knackered. got a code reader somewhere, come round");
    lead('codes', 'gaz-reader', "Borrow Gaz's code reader", 'Gaz', 'maybe', "place:Mate Gaz's");
  } },
  { id: 'mum-text', day: 1, mins: 15 * 60, run() { textMsg('Mum & Dad', 'Hope the car is ok love. Come over any time x'); } },
  { id: 'call-mumdad', day: 2, mins: 18 * 60, run() { ringWhenFree('mumdad'); } },
  { id: 'call-wrong', day: 2, mins: 20 * 60 + 30, run() { ringWhenFree('wrong'); } },
  { id: 'call-cold', day: 3, mins: 10 * 60 + 30, run() { ringWhenFree('cold'); } },
  { id: 'call-dealer', day: 4, mins: 11 * 60, run() { ringWhenFree('dealer'); } },
  { id: 'call-jack', day: 1, mins: 0, when: () => !!S.flags.jackLentDay && S.day > S.flags.jackLentDay && S.mins >= 9 * 60, run() { ringWhenFree('jack'); } },   // the day after Paul borrowed it
  { id: 'scam-text', day: 2, mins: 9 * 60, run() { textMsg('Unknown', 'Your parcel is held. Pay £1.45 to release: parcel-helddd.example'); } }
];

// =====================================================================
// HUNCHES: what waiting an hour (the watch) gives you when a job has no leads
// =====================================================================
const HUNCHES = {
  codes() { lead('codes', 'dealer', 'The main dealer can read the codes', 'a hunch', 'vague', 'place:Main Dealer'); },
  meaning() { lead('meaning', 'sensor', 'Something on the gearbox?', 'a hunch', 'vague', 'underZoom'); },
  ten() { lead('ten', 'ten-hardware', 'A spanner set from the Hardware Shop', 'a hunch', 'vague', 'place:Hardware Shop'); },
  bolt2() { lead('bolt2', 'extractor2', 'A better extractor', 'a hunch', 'vague', 'place:Hardware Shop'); },
  nut3() { lead('nut3', 'torch', 'A torch: there was one in the toolbox', 'a hunch', 'vague', 'toolbox'); },
  'new-sensor'() { lead('new-sensor', 'motor-factors', 'A proper parts shop', 'a hunch', 'vague', 'place:Halfords Car Parts'); }
};

// ---------- skint: Mum & Dad (every few days) or Paul (once) help out ----------
const SKINT = 30;                                                       // less than this: you're skint
const MUM_MONEY = 50, MUM_EVERY = 3, PAUL_MONEY = 20;
// Running out of money: a job, with where you might get some
function skintJob() {
  const short = (S.flags.shortOf || 0) > S.money;                     // short of what you've just tried to buy
  if (S.money >= SKINT && !short) return;
  const j = findJob('money');
  if (j && j.status === 'open') return;
  if (j) {                                                            // on the list again: the same people to try
    j.status = 'open';
    for (const l of j.leads) l.status = 'open';
  }
  job('money', 'Get some money (you\'re skint)', null);
  lead('money', 'mum-money', 'Go and see Mum & Dad', 'you', 'fairly sure', 'place:Mum & Dad\'s');
  lead('money', 'paul-money', 'Go and see Paul', 'you', 'maybe', "place:Paul's");
  lead('money', 'bank-loan', 'A loan from the bank (Mon to Wed, 10 till 2)', 'you', 'maybe', 'place:Bank');
}
// Money in again: off the list, if that's enough
//   sound: the till, unless it's something else (the fruit machine's coins)
function moneyIn(amount, how, sound = 'kerching') {
  if (S.flags.cardBlocked) S.cash = (S.cash || 0) + amount;           // the card's blocked: cash in hand (bank.js)
  else S.money += amount;
  delete S.flags.shortOf;                                             // (you'll find out again if it's still not enough)
  sfx(sound);
  if (!needMoney() && findJob('money') && findJob('money').status === 'open') finishJob('money', how);
}
// Has it been long enough since Mum last gave you some?
const mumCanHelp = () => S.flags.mumMoneyDay === undefined || S.day >= S.flags.mumMoneyDay + MUM_EVERY;
// Mum, on the phone or on her doorstep ('Mum'): skint (or your card's blocked), she helps. Returns true if that's what she talked about
function askMumForMoney(title) {
  if (!needMoney()) return false;
  const inPerson = title === 'Mum', blocked = !!S.flags.cardBlocked;
  if (!mumCanHelp()) {                                                 // not again so soon
    if (!inPerson) return false;
    say(title, `"I only just gave you £${MUM_MONEY}, love. What did you do with it? Was it the car?"\n\n"Come back in a day or two."`);
    return true;
  }
  if (!inPerson) {                                                     // on the phone: you have to go round for it (Steve)
    const why = blocked ? "Your card's blocked? Come round, love, I'll give you some cash." : 'Skint again? Come round, love, there\'s a bit in the biscuit tin.';
    say(title, `"${why} Don't tell your father."\n\nIn the background: "I HEARD THAT."`);
    return true;
  }
  S.flags.mumMoneyDay = S.day;
  closeLead('mum-cash', 'ok'); closeLead('mum-money', 'ok');
  moneyIn(MUM_MONEY, `£${MUM_MONEY} from Mum`);
  const words = blocked ? `"Card declined? Here's £${MUM_MONEY} out of the biscuit tin, love. Don't tell your father."\n\nFrom the drive: "I HEARD THAT."`
    : `"You look skint, love. I'll put £${MUM_MONEY} in your account. Don't tell your father."\n\nFrom the drive: "I HEARD THAT."`;
  say(title, words);
  return true;
}
// Paul, on the phone or at his house ('Paul'): twenty quid, once
function askPaulForMoney(title = 'Ringing Paul') {
  if (!needMoney()) return false;
  const inPerson = title === 'Paul', blocked = !!S.flags.cardBlocked;
  if (S.flags.paulLent) {                                              // once is plenty
    if (!inPerson) return false;
    say(title, '"More? You still owe me twenty from last time."');
    return true;
  }
  if (!inPerson) {                                                     // on the phone: go round (Steve)
    say(title, blocked ? '"Card blocked? Come round mine, I\'ll lend you twenty in cash. Don\'t tell Mum."' : '"Skint? Come round mine. I\'ll lend you twenty. Don\'t tell Mum."');
    return true;
  }
  S.flags.paulLent = true;
  closeLead('paul-cash', 'ok'); closeLead('paul-money', 'ok');
  moneyIn(PAUL_MONEY, `£${PAUL_MONEY} from Paul`);
  const gives = blocked ? 'Here, twenty, cash.' : 'Here, there\'s twenty gone in your account.';
  say(title, `"Skint again? ${gives} Don't tell Mum."\n\n£${PAUL_MONEY}. He'll mention it every Christmas for the rest of your life.`);
  return true;
}
// What the barman says when you can't pay: the card's blocked, or you're skint; and where you might get some
function pubDeclined() {
  if (!S.flags.cardBlocked) return '"Card machine says no, mate."\n\n(Skint. Go and see Mum & Dad, or Paul: they might help you out.)';
  return '"Card machine says no, mate. Cash?"\n\n(Your card\'s blocked, and you haven\'t got enough cash. The bank can fix it. Till then go and see Mum & Dad, or Paul, for some cash.)';
}
// The town map, centred on a place (its block): where your car's parked
function camOnPlace(name) {
  const i = placeIndex(name);
  if (i < 0) return;
  ACTIONS.cam(`${i % 7},${Math.floor(i / 7)}`);
}
// =====================================================================
// THE CODES
// =====================================================================
// Someone (or something) tells you what P0705 is: the selector sensor, on the side of the gearbox. Then the gearbox
// close-up shows it. Who answers: the forum, Old Ron at the pub, the German manual, a hunch. Who doesn't: TechDocs,
// Tameside Transmissions and Voltz (round and round), Dodgy Dave, Paul. Returns true if this is how you found out
function sensorFound(who, how) {
  if (!S.flags.codes || leadExists('sensor')) return false;         // no codes to ask about, or you know already
  lead('meaning', 'sensor', "It's the gearbox selector sensor", who, how, 'underZoom');
  return true;
}
function readCodes(how) {
  if (S.flags.codes && S.flags.codesGone) return say('The codes', 'No codes. You cleared them. They\'ll be back the moment you start it.');   // (Steve, v146)
  if (S.flags.codes) return say('The codes', 'Same two codes as before:\n\nP0705 Transmission range sensor circuit malfunction\nP0706 Range / performance');
  S.flags.codes = true;
  finishJob('codes', 'Codes: P0705 and P0706 (' + how + ')');
  job('meaning', 'What does P0705 mean?', 'light');
  lead('meaning', 'forum', 'Look it up on the forum', 'you', 'hopeful', 'app:Forum');
  lead('meaning', 'techdocs', 'The official technical pages', "the reader's booklet", 'sure', 'app:TechDocs');
  lead('meaning', 'gurus', 'Ask the gearbox people', 'the man at Main Dealer', 'very sure', 'place:Tameside Transmissions');
  say('Two codes', 'P0705 Transmission range sensor circuit malfunction\nP0706 Range / performance\n\nWhatever that means. New job in the notebook.');
}

// =====================================================================
// PLACES IN TOWN
// =====================================================================
// open = [from, to] in minutes; closedDays = days it's shut; shop = things for sale
const PLACE_INFO = {
  'The Hesketh Tavern': { open: [11 * 60, 24 * 60], person: 'the barman' },      // the pub: open late, shuts at midnight
  'Spanner & Son': { open: [8 * 60, 17 * 60 + 30], person: 'Mr Spanner' },
  'Post Office': { open: [9 * 60, 17 * 60 + 30], person: 'the woman behind the glass' },
  'Bank': { open: [10 * 60, 14 * 60], closedDays: ['THU', 'FRI', 'SAT', 'SUN'], person: 'the cashier' },   // as its poster says: Mon to Wed, 10 till 2
  'Quickfix Motors': { open: [8 * 60, 17 * 60 + 30], person: 'a mechanic' },
  "Sparky's Auto Electrics": { open: [9 * 60, 16 * 60 + 30], lunch: true, person: 'Sparky' },
  'Main Dealer': { open: [9 * 60, 17 * 60], person: 'the service desk' },
  'Tameside Transmissions': { open: [9 * 60, 17 * 60], person: 'a man in overalls' },
  'Voltz Auto Electric': { open: [9 * 60, 17 * 60], person: 'a man with a meter' },
  "Mate Gaz's": { open: [10 * 60, 22 * 60], person: 'Gaz' },
  'Tool Shop': { open: [8 * 60, 17 * 60], person: 'the man at the till', shop: ['extractor-cheap', 'socket-9'] },
  'Hardware Shop': { open: [9 * 60, 17 * 60 + 30], person: 'an old man in a brown coat', shop: ['extractor-good', 'fuses'] },
  'Halfords Car Parts': { open: [8 * 60 + 30, 17 * 60 + 30], person: 'the counter man' },
  'Parts 4 Less': { open: [9 * 60, 16 * 60 + 30], person: 'a woman on the phone' },
  'Scrap Yard': { open: [9 * 60, 16 * 60], person: 'a man with a dog', byAppointment: true },   // only in a slot you've booked by phone
  'MOT Test Centre': { open: [8 * 60, 17 * 60 + 30], person: 'the tester' },
  'Trusty Autos': { gone: true },
  'Police Station': { person: 'the police' },
  'Petrol Station': { open: [0, 24 * 60] },                           // open all day and all night (Steve)                         // "Talk to the police" (Steve)
  'BustBlockers': { gone: true },                                        // the video shop that went bust: boarded up (the bank's in the grand building with the columns)
  'E & D Motors': { holiday: true },
  'Clutch & Co': { closedDays: ['TUE', 'WED'] }
};
// Things you can buy: price, what it is, and where it goes
const ZAM_SOCKETS = 'Socket set, "108 pieces*"';                         // off Zamanon: it's Whitworth, imperial, not metric (Steve)
const ITEMS = {
  'mot-sheet': { name: 'MOT failure sheet', price: 0, none: true },
  'extractor-cheap': { name: 'Bolt extractor (cheap)', price: 8.99 },
  'extractor-good': { name: 'Bolt extractor (proper one)', price: 14.5 },
  'socket-9': { name: '9 mm socket', price: 0, none: true },
  'fuses': { name: 'Box of fuses (wrong amps)', price: 3.5 },
  'reader-cheap': { name: 'Code reader, "fits all cars*"', price: 12.99 },
  'reader-good': { name: 'Handheld code reader (used)', price: 15 },
  'part-mega': { name: 'Gearbox sensor, "fits all models*"', price: 17.49 },
  'part-p4l': { name: 'Gearbox selector sensor', price: 31.5 },
  'headlight-bay': { name: 'Zafira headlight (used)', price: 18 },
  'headlight-zam': { name: 'Headlight unit, "fits Zafira*"', price: 39.99 },
  'battery-23a': { name: '23A 12V battery (pack of 5)', price: 3.49 },
  'sockets-zam': { name: ZAM_SOCKETS, price: 17.99 }
};

// Spare headlights you own (on the garage shelf): how many left ones and right ones
function spareLamps() {
  S.lamps = S.lamps || { left: 0, right: 0 };
  return S.lamps;
}
function addLamp(side) { spareLamps()[side] += 1; }
// The headlight you still need: a smashed side you haven't got a spare for ('left', 'right' or null)
function needHeadlight() {
  const have = spareLamps();
  if (brokeOpen('headlight') && !have.left) return 'left';
  if (brokeOpen('headlight2') && !have.right) return 'right';
  return null;
}
// From the Scrap Yard: one for the side you need (or a left one, if nothing's smashed)
function gotHeadlight() { addLamp(needHeadlight() || 'left'); }
// Which night it is (after midnight still counts as the evening before)
const nightOf = () => S.mins < 7 * 60 ? S.day - 1 : S.day;
// Late, and you're in the garage: she comes in, in her nightie, and wants you in bed (once a night; no painting: Steve)
const WIFE_IN_GARAGE = [172, 36];                                    // over on the right by the workbench, so her bubble is up in the top right
const WIFE_GARAGE_DOOR = [152, 134];                                 // where she comes in: the door in the near wall
const WIFE_WALK_IN_MS = 2600;                                        // her walk from the door to the workbench
// What she wears to come and help (Steve's painting): a short white top, denim shorts, boots
const WIFE_GARAGE_LOOK = 'garage';
// What she's wearing as she walks into the garage: dressed to help by day, her nightie at bedtime
function garageWifeLook() {
  if (wifeHelping()) return WIFE_GARAGE_LOOK;                        // come to help: shorts and boots
  return 'nightie';                                                  // come to fetch him to bed
}
function wifeComesIn() {
  S.flags.wifeCalled = nightOf();
  moment('wifein', WIFE_WALK_IN_MS);                                 // she walks in from the door (Steve)…
  ANIM.then = () => {
    SPEAKER = wifeHead();                                            // …then what she says
    say('The wife', '"Come to bed, Husband."', [
      { label: 'Go to bed', run() { S.flags.wifeBedCall = nightOf(); show('room'); ACTIONS.bed(); } },   // (straight to bed: she doesn't ask again indoors)
      { label: 'Five more minutes', run() { SPEAKER = wifeHead(); say('The wife', '"Five minutes, Husband. I\'m counting."', [{ label: 'OK', run() { S.flags.wifeWentIn = nightOf(); sfx('door'); render(); } }]); } }   // and off she goes, back in
    ]);
  };
  sfx('door');
}

// By day, your anger's high and you're in the garage: she's heard you from the kitchen and comes out to help (once a day; Steve)
const WIFE_HELP_ANGER = 70;                                          // this angry, and she comes out
const WIFE_HELP_CALM = 40;                                           // how much she calms you down
// Is she out in the garage helping right now?
const wifeHelping = () => S.flags.wifeHelping === S.day;
// Time for her to come and help? Only when nothing else is going on
function wifeHelpDue() {
  if (window.NO_WIFE_HELP) return false;                              // (the tests turn her off, so a kick test still gets its kick)
  if (S.screen !== 'garage' || isBedtime()) return false;             // in the garage, by day
  if (S.anger < WIFE_HELP_ANGER) return false;                        // not angry enough
  if (S.flags.wifeHelped === S.day) return false;                     // once a day
  if (S.flags.drunkHome || S.flags.onFloor) return false;             // home from the pub: not now
  return !ANIM && !DIALOG && !STILL && !QUEUE.length;                 // never in the middle of something
}
// Called at the end of every render (before you'd lose it and kick something)
function wifeHelpIfDue() {
  if (!wifeHelpDue()) return;
  wifeComesToHelp();
}
// She walks across from the door, stops, faces us and says it; 4 seconds later her painting (taps don't hurry it); then she sorts you out
const WIFE_HELP_STILL_MS = 4000;
function wifeComesToHelp() {
  S.flags.wifeHelped = S.day;                                         // (once a day)
  S.flags.wifeHelping = S.day;                                        // she's in the garage now
  moment('wifein', WIFE_WALK_IN_MS);                                  // she walks in from the door
  sfx('door');
  ANIM.then = () => {
    SPEAKER = wifeHead();                                             // her speech bubble, by the workbench
    say('The wife', '"Hi Husband! I\'m here to help. What do you want me to do?"', [
      { label: 'OK', run() { flashStill('garagecall', wifeHelpsOut); } }   // (no button, and a tap does nothing) then Steve's painting of her
    ]);
    const hello = DIALOG;                                             // her hello, up now
    hello.noTap = true;                                               // it waits its 4 seconds
    setTimeout(() => { if (DIALOG === hello) pickOption(0); }, WIFE_HELP_STILL_MS);   // after 4 seconds: on to her painting (Steve)
  };
}
// What her help does: calms you right down, and one tip for whatever you're stuck on
function wifeHelpsOut() {
  const tip = wifeTip();                                              // something that might actually help
  anger(-WIFE_HELP_CALM);                                             // she's sorted you out
  SPEAKER = wifeHead();
  say('The wife', tip + '\n\nYou feel a lot calmer.', [
    { label: 'Thanks', run() { wifeGoesBackIn(); } }
  ]);
}
// She's done: back in the house
function wifeGoesBackIn() {
  S.flags.wifeHelping = false;
  sfx('door');
  render();
}
// Late, and you come in the front door: she's up in her nightie and wants you in bed (once a night; Steve's painting)
function wifeWantsYouUp() {
  if (!isBedtime() || isAsleep()) return false;                      // 7 till 11 at night: she's up in her nightie
  if (wifeSunbathing() || S.flags.wifeWatches || S.flags.wifeOffToBed || S.flags.onFloor) return false;   // out the back, or he's come home drunk
  return S.flags.wifeBedCall !== nightOf();                          // once a night
}
// Already in the house when it gets to 7 (charging the phone, making tea, waiting): the first time you're back in the room
// with nothing else going on, the same moment and painting (Steve: it was missed when the clock ticked over indoors)
function nightieIfDue() {
  if (S.screen !== 'room' || DIALOG || ANIM || STILL) return;         // only in the room, once whatever's on has finished
  if (!wifeWantsYouUp()) return;
  wifeAtTheDoor();
  render();
}
const NIGHTIE_LOOK_MS = 3000;                                         // how long you see her standing there before her painting
function wifeAtTheDoor() {
  S.flags.wifeBedCall = nightOf();
  moment('look', NIGHTIE_LOOK_MS);                                   // you see her there, in her nightie…
  ANIM.then = () => flashStill('bedtime', () => {                    // …then the painting…
    SPEAKER = wifeHead();                                            // …then what she says
    say('The wife', '"It\'s late, Husband. Come to bed."', [
      { label: 'Go to bed', run() { ACTIONS.bed(); } },
      { label: 'Not yet', run() { SPEAKER = wifeHead(); say('The wife', '"Don\'t be long, Husband."'); } }
    ]);
  });
}

// =====================================================================
// THE CAR HANDBOOK: the wife says look in it; it isn't on the shelf; it's at the bottom of a parts box
// =====================================================================
function handbookTip() {
  S.flags.handbookTip = true;
  job('handbook', 'Find the car handbook', null);
  lead('handbook', 'handbook-shelf', 'Look on the manuals shelf', 'the wife', 'obviously', 'shelf');
}
// At the manuals shelf, looking for it: every book but that one
function handbookNotOnShelf() {
  const looking = leadOpen('handbook-shelf') || leadOpen('fusebook');
  if (S.inv.handbook || !looking || S.flags.handbookNotShelf) return;
  S.flags.handbookNotShelf = true;
  job('handbook', 'Find the car handbook', null);
  closeLead('handbook-shelf', 'x', 'Not on the manuals shelf');
  lead('handbook', 'handbook-box', 'Try the parts boxes', 'you', 'hopeful', 'partsbox');
  say('The manuals shelf', 'Every car manual but yours. The handbook isn\'t here.');
}
// Found it, under everything in the parts box
function takeHandbook(j) {
  S.inv.handbook = true;
  PILE.splice(PILE.indexOf(j), 1);
  sfx('pop');
  closeLead('handbook-shelf', 'x');
  closeLead('handbook-box', 'ok');
  finishJob('handbook', 'Found it at the bottom of a parts box');
  say('The car handbook', 'There it is, under half a sandwich: the car\'s handbook, in its plastic wallet.', [
    { label: 'Read it', run: openHandbook },
    { label: 'Later (it goes on the manuals shelf)', run() { render(); } }
  ]);
}
// Open it at the cover; reading it, you find there's nothing about fuses
function openHandbook() {
  const lookingForFuses = leadOpen('fusebook');                    // the fuse box lid sent you here: straight to the fuse page
  S.hbPage = lookingForFuses ? HANDBOOK_FUSE_PAGE : 0;
  S.hbFrom = S.screen === 'shelf' ? 'shelf' : 'garage';           // put it down: back to the manuals shelf if that's where it came from
  pass(5);
  show('handbook');
  handbookFusePageSeen();
}
// The fuse page: ripped out. The diagram must be online; copy it into the notebook from there
function handbookFusePageSeen() {
  if (S.hbPage !== HANDBOOK_FUSE_PAGE || !leadOpen('fusebook')) return;
  anger(5);
  closeLead('fusebook', 'x', 'Owner\'s handbook: the fuse page has been ripped out');
  lead('meaning', 'fusediagram', 'Find the fuse box diagram online, and copy it into the notebook', 'you', 'hopeful', 'app:TechDocs');
}
// Turn a page (the radio page: the code goes in the notebook)
function handbookPage(d) {
  S.hbPage = Math.max(0, Math.min(handbookPages().length, (S.hbPage || 0) + d));
  sfx('click');
  if (S.hbPage === 3) radioCodeNoted('it\'s in the handbook');
  handbookFusePageSeen();                                          // the fuse page: ripped out
}

// =====================================================================
// THE BATTERY LEADS: each comes off by itself; with either off there's no power at all,
// the engine dies, and the radio forgets its code
// =====================================================================
function batteryLead(side) {
  S.battery = S.battery || { plus: true, minus: true };
  const name = side === 'plus' ? 'the + (red)' : 'the − (black)';
  pass(5);
  sfx('ratchet');
  if (batteryLeadOn(side)) {                                          // take it off
    S.battery[side] = false;
    S.flags.running = false;                                          // the engine stops dead
    radioForgets();
    return say('The battery', `You undo ${name} lead and lift it off the post.`);
  }
  S.battery[side] = true;                                             // put it back
  const other = side === 'plus' ? 'minus' : 'plus';
  const rest = batteryLeadOn(other) ? 'Both leads are on. There should be power again.' : 'The other lead is still off.';
  say('The battery', `You put ${name} lead back on and tighten it. ${rest}`);
}
// No power: the radio loses its code, and asks for it again
function radioForgets() {
  const R = radioState();
  R.unlocked = false; R.on = false; R.digits = [null, null, null, null]; R.pos = 0;
  const j = findJob('radio');
  if (j && j.status === 'done') { j.status = 'open'; note('radio', 'The battery was off: it wants the code again', 'info'); }
}

// The radio code: once you know it, it goes in the notebook (under a job to get the radio working)
function radioJob() { if (!findJob('radio')) job('radio', 'Get the radio working (it wants a code)', null); }
function radioCodeNoted(how) {
  radioJob();
  if (S.flags.radioCode) return;
  S.flags.radioCode = true;
  note('radio', 'Radio code: 1234 (' + how + ')', 'ok');
}

// Still in the pub after ten: the wife texts (once a night)
function pubLate() {
  if (S.mins < 22 * 60 || S.flags.wifeTexted === S.day) return;
  S.flags.wifeTexted = S.day;
  textMsg('The wife', 'Husband. Where are you? It\'s gone ten. Come home. x');
}

// =====================================================================
// TOO MANY DRINKS: more than three and you're off your stool, thrown out, sick in the street,
// and the wife comes in her sister's car to fetch you. No driving till the morning.
// =====================================================================
const PUB_LIMIT = 3;                                                   // the most the barman puts up with
const SOBER_AT = 7 * 60;                                               // you're fit to drive again at 7 the next morning
const nowAbs = () => S.day * 1440 + S.mins;                            // the time, counted from the start of the game
// One more drink: returns how many that makes since you were last sober (or since yesterday)
function haveADrink() {
  const newDay = !S.drinks || S.drinks.day !== S.day;
  const sober = boozeNow() <= 0;                                       // it's all worn off
  if (newDay || sober) S.drinks = { day: S.day, n: 0 };                // start counting again (Steve)
  S.drinks.n += 1;
  boozeTo(S.drinks.n);                                                 // the BEER meter: a quarter for each drink, full at the fourth (Steve)
  return S.drinks.n;
}
// ---------- the BOOZE meter: each drink puts one on; one wears off an hour; a night's sleep clears it ----------
//   While you're drinking, the meter shows exactly how many you've had (none wear off between rounds), so the fourth fills it (Steve)
//   S.booze: { level (drinks' worth when last topped up), at (when, counted from the start of the game) }
const BOOZE_WEARS = 60;                                                // minutes for one drink to wear off
const BOOZE_FULL = PUB_LIMIT + 1;                                      // the meter's full: off your stool
// How much is in you now (drinks' worth, wearing off as the time goes by)
function boozeNow() {
  if (!S.booze) return 0;                                              // not had a drink
  const worn = (nowAbs() - S.booze.at) / BOOZE_WEARS;                  // how many have worn off since
  return Math.max(0, S.booze.level - worn);
}
// A drink (or more) on top of what's still in you
function boozeAdd(n) {
  if (n > 0) BOOZE_UP = performance.now();                             // going up: the BEER bar shakes (art.js)
  const level = boozeNow() + n;
  S.booze = { level, at: nowAbs() };
}
// The meter at so many drinks' worth (a drink: how many you've had since you were last sober)
function boozeTo(level) {
  if (level > boozeNow()) BOOZE_UP = performance.now();               // going up: the BEER bar shakes (art.js)
  S.booze = { level, at: nowAbs() };                                   // it wears off from now
}
// Sober again: slept it off
function soberUp() { S.booze = null; S.drinks = null; }
// How many drinks' worth is still in you, rounded up (half a drink still counts)
const boozeDrinks = () => Math.ceil(boozeNow() - 0.001);
// How full the meter is, 0 to 100
const boozePercent = () => Math.min(100, Math.round(boozeNow() / BOOZE_FULL * 100));
// How many drinks you've had today
const drinksToday = () => (S.drinks && S.drinks.day === S.day ? S.drinks.n : 0);
// Still drunk? (from being thrown out until 7 the next morning, or a night's sleep)
const isDrunk = () => !!S.flags.drunkTill && nowAbs() < S.flags.drunkTill;
// The fourth drink: the BEER meter's full, its word fills the screen (no siren: Steve); then you slide off your bar stool onto the floor
function fallOffStool() {
  const short = BOOZE_FULL - boozeNow();                               // a drink or two had worn off: the meter's still full now
  if (short > 0) boozeAdd(short);
  meterFull('BEER', false, offTheStool);                               // the big BEER first
  SPEAKER = keeperHead();
  say('The Hesketh Tavern', '"Right. That\'s your fourth, and you\'re on my floor. Out."', [{ label: 'OK', run: thrownOut }]);
}
// Off the stool and flat on the floor
function offTheStool() {
  S.flags.pubSat = false;                                              // off the stool…
  S.flags.pubFloor = true;                                             // …and on the floor
  moment('stoolFall', 1800); sfx('thud');
  stillAfter('pubfloor');                                              // flat on the pub floor
}
// The barman warns you with every drink, firmer each time; if you've been thrown out before, he brings it up
const BARMAN_WARNS = [
  '"Go steady, mate. Three\'s the limit in here. Any more and you\'re out."',
  '"That\'s two. Easy does it, mate. I\'m counting."',
  '"That\'s your third, and your last. One more and you\'re out on your ear. I mean it."'
];
const BARMAN_LAST_TIME = [
  '"And none of what happened last time. Off my stool, sick on my step, and your missus fetching you home."',
  '"I\'ve still got the mop out from last time."',
  '"Remember last time? Your missus does."'
];
function barmanWarning(drinks) {
  const k = Math.min(drinks, PUB_LIMIT) - 1;                           // first, second or third
  const before = S.flags.thrownOutDay !== undefined && S.flags.thrownOutDay < S.day;   // thrown out on an earlier day
  const warning = BARMAN_WARNS[k];
  if (!before) return warning;
  return warning + '\n\n' + BARMAN_LAST_TIME[k];
}
// Out on the pavement, and sick in the gutter
const SICK_STILL_AT = 0.5;                                             // the still flashes up halfway through, mid-sick
function thrownOut() {
  S.flags.pubFloor = false;
  S.inside = false;                                                    // outside the pub
  S.spot.outside = [150, 52];                                          // by the door, where he landed
  const tomorrow = S.mins >= SOBER_AT ? S.day + 1 : S.day;             // the next 7am
  S.flags.drunkTill = tomorrow * 1440 + SOBER_AT;
  S.flags.sick = S.day;                                                // the puddle stays on the pavement all day
  S.flags.thrownOutDay = S.day;                                        // the barman won't forget
  anger(10);
  sfx('door');
  momentWithStill('sick', 2600, SICK_STILL_AT, 'sick');              // half of it, the still, then the rest (Steve)
  say('Outside the pub', 'The door slams behind you. The pavement comes up to meet you, and you\'re sick in the gutter.\n\nA man walking his dog crosses the road.', [{ label: 'OK', run: wifePicksUp }]);
}
// The barman rings her; twenty minutes later she's there, in her car (wifePicksUp: lift.js)
// She drives you home in her car (yours is left outside the pub); she goes in, and all you can manage is to follow her.
// It's always late enough by then for her to be in her nightie when you get in (to match the still: Steve)
const DRUNK_HOME_AT = 19 * 60 + 15;                                    // home no earlier than quarter past 7 in the evening
function takenHome() {
  delete S.flags.pickup;
  if (!isBedtime()) pass(DRUNK_HOME_AT - S.mins);                      // the day's gone: by now it's evening
  S.flags.drunkHome = true;                                            // too drunk to do anything but go in
  S.flags.wifeWalksIn = true;                                          // she walks into the house ahead of you
  S.flags.wifeWatches = true;                                          // …and stands there in her nightie till he's out cold (Steve)
  S.spot.home = [-26, 92];                                             // out of her car, on her drive
  if (!inWifesCar()) carLeftAt(S.place);                               // yours stays there: fetch it later
  if (S.flags.carAt) S.flags.herCarStays = true;                       // hers stays on her drive (till you've fetched yours on the bus)
  visit('Home');
  const left = S.flags.carAt ? `\n\nYour car's still outside ${S.flags.carAt}. You'll have to fetch it.` : '';
  say('Home', `She drives you home in her car, in silence. She doesn't need to say a word.\n\nShe goes in, and takes the car keys with her.${left}`);
}
// ---------- going to bed; the alarm: with a fine to pay, once you've seen the Post Office queue, up at 5 to beat it (Steve) ----------
const ALARM = 5 * 60;
const alarmOffered = () => !!S.fine && !S.fine.paid && !!S.flags.poTried;
const alarmWentOff = () => S.flags.alarmDay === S.day;                  // this morning
function goToBed(wake) {
  sfx('door');
  S.flags.bedLate = isBedtime();                                       // late: she's in her nightie and comes too (it's morning by the time you wake)
  S.flags.bedAsleep = isAsleep();                                      // she's already asleep: she stays in bed
  S.flags.bedOut = wifeSunbathing();                                   // she's out in the garden: you go to bed on your own
  const calmer = sleepUntilMorning(wake);
  moment('night', 3200);                                               // dusk, black, then morning (the message waits for it)
  if (wake === ALARM) {
    S.flags.alarmDay = S.day;
    sfx('ringtone', 2.6);
    anger(5);
    return say('5 am', `The alarm. It's ${weekday()}, and it's still dark.\n\nThe wife says a word you didn't know she knew.`);
  }
  const morning = calmer ? 'You feel a bit better.' : 'You lay awake all night, fuming about the bloody car. You need a pint.';   // past sleep: the pub
  say('Next morning', `It's ${weekday()} morning. ${morning}`);
}
// Through the door: he staggers halfway across the room and folds up on the floor, asleep
const COLLAPSE_AT = [100, 78];                                         // halfway across the room
function drunkCollapse() {
  delete S.flags.drunkHome;
  S.spot.room = [105, 130];                                            // in through the door
  walkTo(COLLAPSE_AT[0], COLLAPSE_AT[1], () => {
    S.flags.onFloor = true;                                            // flat out on the carpet
    moment('collapse', 1400); sfx('thud');
    ANIM.then = () => flashStill('asleep', wifeGoesToBed);             // face down on the carpet: the still; only then does she go to bed
    say('Zzzz', 'You stagger halfway across the room… and fold up on the carpet, fast asleep.', [{ label: 'OK', run: sleepItOff }]);
  });
}
// The morning after she fetched you from the pub: her car's on the drive, but tap it and she shouts out of the house
const HER_CAR_BUS = '"Hands off my car, Husband! I need it. Take the bus and fetch your own."';
// He's out cold and she's seen enough: she walks off to bed (life.js walks her there)
function wifeGoesToBed() {
  delete S.flags.wifeWatches;
  S.flags.wifeOffToBed = true;
}
// The night goes by on the floor; the morning is not kind
function sleepItOff() {
  WIFE.pos = BEDSIDE.slice();                                          // she's in bed by now (even if you tapped on before she got there)
  sleepUntilMorning();
  anger(15);                                                           // a hangover
  moment('night', 3200);
  say('Next morning', `It's ${weekday()} morning. You wake up face down on the carpet. Your head is pounding, and your mouth tastes of the pub floor.`, [{ label: 'OK', run() { delete S.flags.onFloor; delete S.flags.wifeOffToBed; delete S.flags.wifeWatches; } }]);
}

// ---------- out in the garden: she shouts in from the back door; the first time you find her, the still (Steve) ----------
const OUT_HERE = '"I\'m out here, Husband!"';
// In the house while she's out the back (and you've not been out to her today): her shout, from the back door
function shoutFromGarden() {
  if (!wifeSunbathing() || S.flags.gardenSeen === S.day) return;     // she's in, or you've already been out to her today
  [ISO.ox, ISO.oy] = VIEW.room;
  const door = P((BACK_DOOR[0] + BACK_DOOR[1]) / 2, 0, BACK_DOOR[2]);  // the top of the back door
  SPEAKER = [door[0], door[1] - 4];                                   // the bubble comes from there
  say('The wife', OUT_HERE);
  DIALOG.fromGarden = true;                                           // she's shouting from out there: not in the room while she says it (Steve)
}
// Out in the garden: there she is; the first time ever, the still of her flashes up (never again),
// after a second of seeing the garden (Steve)
const GARDEN_LOOK_MS = 1000;
// The first time you walk into the house and she's in there in her blue dress (by day): you see her for 3 seconds,
//   then Steve's painting of her in it (stills/dress.webp)
const HOUSE_LOOK_MS = 3000;
function firstSightInHouse() {
  if (window.NO_DRESS_STILL) return;                                  // (the tests turn it off, so they aren't held up by it)
  if (S.flags.dressStill) return;                                     // you've seen it before
  const look = S.wifeLook || 'navy';                                  // what she's wearing by day
  if (look !== 'navy') return;                                        // not the blue dress
  if (isBedtime() || wifeSunbathing()) return;                        // in her nightie, or out the back on her lounger
  S.flags.dressStill = true;
  afterWhatsPlaying(lookThenDress);
  return true;                                                        // (it's on: nothing else first-time this time in)
}
// Run `next` once the moment playing now has finished (or straight away, if nothing is playing)
function afterWhatsPlaying(next) {
  if (!ANIM) return next();                                           // nothing playing: straight in
  const before = ANIM.then;                                           // something playing: after it
  ANIM.then = () => {
    if (before) before();
    next();
  };
}
// ---------- the wife at the computer (Steve) ----------
// Twice a game, when you walk in and she's there (not asleep, not in her nightie, not out in the garden): she's bent over the
// computer desk; 3 seconds of that, then Steve's painting of it (stills/computer.webp, from computer3.png); then she's standing
// by the desk and tells you what she's found: the computer job that'll get you on.
//   1. after the engine scan (you've the codes): what's next on the computer, Reedit first
//   2. when you need the wiring diagram for the soldering: it's on Weak-a-pedia
// The apps by the names on the screen: Reedit (the forum), Weak-a-pedia (TechDocs), Zamanon, Thee Bay
const PC_LOOK_MS = 3000;
// What she's found, for each computer lead: the most useful first (a lead id, then her words)
const PC_HINTS = [
  ['wire-colours', 'Weak-a-pedia\'s wiring page has been vandalised. It just says see Wiring Diagrams Volume 2. Isn\'t that one of your books on the garage shelf?'],
  ['wire-book', 'That Wiring Diagrams Volume 2. It\'s on your shelf in the garage, Husband. Circuit 214.'],
  ['forum', 'There\'s a forum, Reedit. Loads of people with the same red light. Have a look.'],
  ['fusediagram', 'The fuse box diagram\'s on Weak-a-pedia. Copy it into your notebook.'],
  ['bat-online', 'You can get those little batteries on Zamanon. They\'d come tomorrow.'],
  ['ten-online', 'Zamanon do whole socket sets. It\'d come tomorrow.'],
  ['ebuy-lot', 'Thee Bay has a job lot of sensors. Three hundred of them. One\'s bound to fit.'],
  ['mega-sensor', 'Zamanon have a sensor that fits all models. It says so. With a little star.'],
  ['techdocs', 'Look it up on Weak-a-pedia, Husband. It\'s all on there.']
];
// What she'd tell you about the computer job you've got on (null: none)
function pcHint() {
  for (const [id, words] of PC_HINTS) if (leadOpen(id)) return words;
  return null;
}
// Which time this would be: 'wiring' (you need the wiring diagram), 'scan' (after the engine scan), or null (not due)
function pcWifeOccasion() {
  const needWiring = leadOpen('wire-colours') || leadOpen('wire-book');   // the soldering: which wire goes where
  if (needWiring && !S.flags.pcWifeWiring) return 'wiring';
  if (S.flags.codes && !S.flags.pcWife && pcHint()) return 'scan';          // you've had the engine scanned: what's next
  return null;
}
// Is she due at the computer as you come in?
function wifeAtComputerDue() {
  if (window.NO_PC_WIFE) return false;                                // (the tests turn it off, so they aren't held up by it)
  if ((S.wifeLook || 'navy') !== 'navy') return false;                // the painting's her blue dress
  if (isBedtime() || wifeSunbathing()) return false;                  // asleep, in her nightie, or out the back: she's not there at the computer
  if (S.flags.wifeWatches || S.flags.wifeOffToBed || S.flags.onFloor) return false;   // home from the pub: not now
  return !!pcWifeOccasion();
}
function wifeAtComputer() {
  if (!wifeAtComputerDue()) return;
  if (pcWifeOccasion() === 'wiring') S.flags.pcWifeWiring = true;     // (the wiring time)
  S.flags.pcWife = true;                                              // (the after-the-scan time: done too, either way)
  S.flags.chairOut = true;                                            // she's pushed the computer chair aside (and leaves it there)
  PC_WIFE.state = 'bent';                                             // you come in and there she is (life.js)
  WIFE.pos = PC_WIFE_AT.slice();
  afterWhatsPlaying(() => {
    moment('look', PC_LOOK_MS);                                       // 3 seconds of her there…
    ANIM.then = () => {
      PC_WIFE.state = 'stand';                                        // (under the painting, she straightens up)
      flashStill('computer', pcWifeSays);                             // …then the painting
    };
  });
}
// A lead to the wiring book on the manuals shelf (from Weak-a-pedia, or the wife)
function wireBookLead(who) {
  lead('new-sensor', 'wire-book', 'Wiring Diagrams Vol. 2, circuit 214: on the manuals shelf', who, 'fairly sure', 'shelf');
}
// Standing by the desk: what she's found
function pcWifeSays() {
  const wiring = leadOpen('wire-colours') || leadOpen('wire-book');  // she's found where the wiring diagram is: the book on the shelf
  if (wiring) wireBookLead('the wife');
  SPEAKER = wifeHead();
  say('The wife', '"I\'ve been on the computer, Husband, looking for something to help. ' + pcHint() + '"', [
    { label: 'OK', run() { PC_WIFE.state = 'back'; } }                // then back to what she was doing
  ]);
}
// Three seconds of seeing her in the room, then the painting
function lookThenDress() {
  moment('look', HOUSE_LOOK_MS);                                      // you take her in…
  ANIM.then = () => flashStill('dress');                              // …then the still
}
function firstSightInGarden() {
  if (!wifeSunbathing()) return;
  S.flags.gardenSeen = S.day;                                         // no more shouting in today
  if (S.flags.sunStill) return;                                       // you've seen the still before
  S.flags.sunStill = true;
  moment('look', GARDEN_LOOK_MS);                                     // a second to take in the garden (and her)…
  ANIM.then = () => flashStill('sunbathe');                           // …then the still
}

// ---------- the wife rings you at the pub (once a day) ----------
//   It rings for 10 seconds. Answer: she talks from the phone in your hand. Leave it: a missed call, then a text 10 seconds later
const CALL_TIMES = { after: 4000, ring: 10000, text: 10000 };         // ms: how long after you go in she rings; how long it rings; the text after a missed call
const WIFE_PUB_CALL = 'Where are you? Are you at the pub again? Don\'t drink too much!';
let CALL = null;                                                       // the call ringing now: { who, bell, timer }
let ON_PHONE = false;                                                  // he's holding the phone to his ear (drawn in the pub)
const inPub = () => S.screen === 'place' && S.inside && placeStyle(S.place) === 'pub';
// Going into the pub: she'll ring in a moment (once a day; not once she's asleep)
function pubCallLater() {
  if (S.flags.pubCall === S.day || isAsleep()) return;
  S.flags.pubCall = S.day;
  setTimeout(tryRinging, CALL_TIMES.after);
}
// Ring now, unless he's left (no call) or something's on screen (try again in a second)
function tryRinging() {
  if (!inPub() || S.flags.phoneDead) return;                            // gone, or the phone's flat
  if (DIALOG || ANIM) return setTimeout(tryRinging, 1000);
  incomingCall();
}
// The phone rings: it glows and rattles in your pocket (bottom right). Tap it to answer, or leave it
//   who: who's ringing; words: what they say if you answer; text: what they text if you don't
function incomingCall(who = 'The wife', words = '"' + WIFE_PUB_CALL + '"', text = WIFE_PUB_CALL + ' x') {
  const ring = () => { sfx('ringtone'); sfx('buzz'); };                // the ringtone, and the buzz of it vibrating
  ring();
  const bell = setInterval(ring, 1500);                                // it keeps ringing
  CALL = { who, words, text, bell, timer: setTimeout(missedCall, CALL_TIMES.ring) };
  render();                                                            // the still phone comes out of the picture: the ringing one moves
}
// Stop the ringing (answered, or rung off)
function stopRinging() {
  if (!CALL) return;
  clearInterval(CALL.bell);
  clearTimeout(CALL.timer);
  CALL = null;
  render();                                                            // the phone goes still again
}
// Answered: phone to his ear, and their voice comes out of it (in the pub you see him holding it)
function answerCall() {
  const { who, words } = CALL;
  stopRinging();
  if (inPub()) ON_PHONE = true;                                       // in the pub you see him hold it to his ear
  SPEAKER = callerVoice();                                            // their words: a bubble from the phone (Steve)
  say(who, words, [{ label: 'OK', run() { ON_PHONE = false; } }]);
}
// Where a caller's voice comes from: the phone at his ear (the pub), the phone screen, or the phone in your pocket
function callerVoice() {
  if (inPub()) return phoneInHand();                                   // held to his ear
  if (S.screen === 'phone') return PHONE_VOICE;                        // the phone's out
  const s = W > 500 ? 2 : 1;                                           // (the town map is drawn twice size)
  const [x, y] = phoneIconAt(s);                                       // in your pocket, bottom right
  return [x + 5 * s, y];                                               // the top of it
}
// Not answered: a missed call, and then they text
function missedCall() {
  const { who, text } = CALL;
  stopRinging();
  S.msgs.unshift({ from: who, body: 'Missed call', when: clockText(), read: false });
  sfx('buzz');
  save(); render();
  setTimeout(() => { textMsg(who, text); save(); render(); }, CALL_TIMES.text);
}
// ---------- other people ring you now and then (each once): Mum, a wrong number, a cold caller, the dealer, Paul ----------
//   [id, who, what they say if you answer, what they text if you don't]
const PHONE_CALLS = {
  mumdad: ['Mum & Dad', '"Hello love, it\'s Mum. Your dad says come over any time and he\'ll have a look at the car. He knows cars."\n\nIn the background: "I DO KNOW CARS."',
    'Come over any time love. Dad says bring the car, he\'ll have a look x'],
  wrong: ['Unknown number', '"Is that Kebab Kingdom? Large doner, extra chilli, and a—"\n\nYou tell him it isn\'t.\n\n"…Are you sure?"',
    'large doner extra chilli. 20 mins?'],
  cold: ['Unknown number', '"Hello! We understand you\'ve been in an accident that wasn\'t your fault."\n\nYou haven\'t.\n\n"Are you sure? Your car sounds very upset."',
    'You may be entitled to compensation. Reply STOP to stop. Reply START to start.'],
  dealer: ['Main Dealer', '"Hi, it\'s the Main Dealer! Your Zafira\'s due a service. We can fit you in on the 14th of next month. That\'s £299. Shall I put you down?"\n\nYou say you\'ll think about it. You won\'t.',
    'Your Zafira is due a service. Call us to book (from £299).'],
  jack: ['Paul', '"Mate. Your jack. Funny story. I lent it to Dodgy Dave."\n\n"No, I don\'t know where he lives either."',
    'got ur jack. sort of. long story']
};
let NO_CALLS = !!window.NO_CALLS;                                      // the tests turn the calls off (a test turns them on)
// Someone rings: as soon as the phone's on screen and nothing else is going on (not while the phone's dead)
function ringWhenFree(id) {
  if (NO_CALLS) return;
  const [who, words, text] = PHONE_CALLS[id];
  const tryNow = () => {
    if (S.flags.phoneDead) return setTimeout(tryNow, 5000);           // dead: they'll get through once it's charged
    if (!HUD_SHOWN || DIALOG || ANIM || CALL) return setTimeout(tryNow, 1000);   // busy: try again in a second
    incomingCall(who, words, text);
  };
  setTimeout(tryNow, 1500);
}
// At your car outside the pub with a drink in you: ring a taxi, or try to drive (the key game, then the police)
function drunkAtCar() {
  say('Your car', "You've had a drink. You know you have.", [
    { label: `Ring for a taxi home (£${TAXI_FARE})`, run: taxiFromPub },
    { label: 'Drive anyway', run: keyStart },
    { label: 'Not yet', run() {} }
  ]);
}
// After a drink or three: the key in the car door (a little game: the key wobbles and drifts about)
function keyStart() {
  KEY.drinks = boozeDrinks();                                          // how much is still in you
  KEY.scratches = [];
  KEY.aim = [KEYHOLE[0] + 120, KEYHOLE[1] + 60];                       // his hand starts off to one side
  show('keyhole');
}
// Tap: is the tip of the key in the lock?
function keyTry() {
  const [kx, ky] = KEY.pos;
  const inLock = Math.hypot(kx - KEYHOLE[0], ky - KEYHOLE[1]) <= KEY_FIT;
  if (!inLock) {                                                       // missed: a scratch on the paintwork
    KEY.scratches.push([kx, ky]);
    sfx('slip');
    anger(2);
    if (KEY.scratches.length >= KEY_GIVE_UP) return keyStuck();        // that's enough: you're not getting in
    return render();
  }
  sfx('click');
  const tries = KEY.scratches.length;
  const scratched = tries ? ` (and ${tries} new scratch${tries > 1 ? 'es' : ''} round the lock)` : '';
  say('The car door', `Click. It goes in at last${scratched}. You get in and sit very still for a minute.`, [{ label: 'OK', run: pullOver }]);
}
// How many misses before you give up on the lock
const KEY_GIVE_UP = 8;
// You can't get the key in: you're stuck here until it wears off
function keyStuck() {
  const n = KEY.scratches.length;
  const scratches = n ? `${n} new scratch${n > 1 ? 'es' : ''} round the lock, and ` : '';
  const hours = Math.max(1, Math.ceil(boozeNow() * BOOZE_WEARS / 60));  // how long it'll take to wear off
  say('The car door', `${scratches}the key still won't go in. You're not driving anywhere like this.\n\nYou're stuck here till it wears off: about ${hours} hour${hours > 1 ? 's' : ''}. Or get a taxi.`, [
    { label: `Ring for a taxi home (£${TAXI_FARE})`, run: taxiFromPub },
    { label: 'Sit on the wall till it wears off', run: waitItOff },
    { label: 'Leave it for now', run() { show('place'); } }
  ]);
}
// Sitting on the wall outside till the drink wears off: then you can drive
function waitItOff() {
  const mins = Math.max(15, Math.ceil(boozeNow() * BOOZE_WEARS / 15) * 15);   // to the next quarter of an hour
  pass(mins);
  soberUp();
  anger(5);
  KEY.scratches = [];
  show('place');                                                       // back outside, by the car
  say('The wall', `You sit on the wall by the car for ${mins >= 60 ? Math.round(mins / 60 * 10) / 10 + ' hours' : mins + ' minutes'}. It wears off.\n\nYou're cold and you need the loo, but you're fit to drive.`);
}
// A new headlight in on this side: the smashed one comes out (into the parts box)
function fitLamp(side) {
  const have = spareLamps();
  pass(30); sfx('ratchet');
  have[side] -= 1;
  finishJob(side === 'left' ? 'broke-headlight' : 'broke-headlight2', `New ${side} headlight fitted`);
  junkIt(side === 'left' ? 'lamp-left' : 'lamp-right');               // the smashed one goes in the parts box
  say('The headlight', 'Four clips, two screws and one skinned knuckle later, it works.\n\nThe smashed one goes in the parts box.');
}
// The spare on the shelf is for the other side
function wrongLamp(side) {
  const got = side === 'left' ? 'right' : 'left';
  pass(15); anger(10);
  say('The headlight', `You try the one off the shelf. It doesn't go. It's a ${got} one, and the smashed one is the ${side}.\n\nIt goes back on the shelf. One day that side will need it.`);
}
// The code reader out of the port: back on the garage shelf
function unplugReader() {
  S.flags.readerIn = false;
  sfx('click');
  say('Code reader', 'You unplug it. It goes back on the garage shelf.');
}
// Driving off after a drink: first the police car behind you, pulling you over (road.js); then the knock on the window
function pullOver() {
  sfx('policesiren');                                                  // the two-tone, all the way through
  show('pullover');
  moment('pullover', PULLOVER_MS);
  ANIM.then = policeStop;
}
// Driving off after a drink: you always get pulled over
function policeStop() {
  say('Blue lights', 'You get as far as the end of the road. Blue lights in the mirror.\n\nA policeman taps on your window. "Evening, sir. Had a drink tonight, have we? Blow into this, please."', [{ label: 'OK', run: breathStart }]);
}
// The breath test: hold to blow for about 3 seconds; the lights climb from green to red; a ping when you've blown long enough
//   1 drink: half way, a pass. 2 or 3: all the way to red, three beeps, a fail; blow again, fail again, and a £300 fine
const BREATH_TIME = { secs: 3 };                                       // how long you have to blow for (Steve: faster; it was 6)
const BREATH_LEDS = 10;                                                // the row of lights on the breathalyser
const BREATH_FINE = 300;
const BREATH = { drinks: 1, t0: null, lit: 0, tries: 0, beeped: false, pinged: false, ticket: false };
function breathStart() {
  BREATH.drinks = boozeDrinks();                                       // what's still in you
  BREATH.tries = 0;
  BREATH.ticket = false;
  breathReset();
  show('breath');
}
// Ready for a (fresh) blow
function breathReset() { BREATH.t0 = null; BREATH.lit = 0; BREATH.beeped = false; BREATH.pinged = false; BREATH.short = false; }
// How far up the lights go for him (1 drink: half; more: all the way)
const breathTop = () => (BREATH.drinks <= 1 ? BREATH_LEDS / 2 : BREATH_LEDS);
// Press and hold: he starts blowing
function breathDown() {
  if (BREATH.ticket) return;
  breathReset();
  BREATH.t0 = performance.now();
  blowSound(true);                                                     // you hear him blowing into it (sound.js)
}
// Each frame while blowing: light the row up to how long he's blown for
function breathTick() {
  if (BREATH.t0 === null) return;
  const held = (performance.now() - BREATH.t0) / 1000 / (BREATH_TIME.secs * 0.5);   // the lights climb in half the time you blow for (Steve: faster)
  const lit = Math.min(breathTop(), Math.floor(held * breathTop() + 0.001));
  for (let k = BREATH.lit; k < lit; k++) breathBeep(k);                // each light that comes on beeps, each a bit higher (sound.js)
  BREATH.lit = lit;
  if (BREATH.lit >= BREATH_LEDS && !BREATH.beeped) { BREATH.beeped = true; sfx('beep3'); }   // red: beep beep beep
  breathDonePing();                                                    // blown long enough: ping
}
// Blown for long enough: it pings once, so you know you can stop (Steve)
function breathDonePing() {
  const secs = (performance.now() - BREATH.t0) / 1000;                 // how long he's blown for
  const longEnough = secs >= BREATH_TIME.secs;
  if (!longEnough || BREATH.pinged) return;                           // not yet, or it's already pinged
  BREATH.pinged = true;
  sfx('ping');
}
// Let go: long enough? then the result; too short, blow again
function breathUp() {
  if (BREATH.t0 === null) return;
  breathTick();
  blowSound(false);                                                    // he stops blowing
  const held = (performance.now() - BREATH.t0) / 1000;
  BREATH.t0 = null;
  if (held < BREATH_TIME.secs) {                                        // stopped too soon
    BREATH.short = true; BREATH.lit = 0;
    return render();
  }
  if (BREATH.drinks <= 1) {                                             // half way: under the limit
    flashStill('breathpass');                                           // green and amber: a pass
    return say('The policeman', '"Green and amber. Just under, sir. Drive carefully now."', [{ label: 'OK', run() { show('city'); } }]);
  }
  BREATH.tries += 1;
  anger(10);
  if (BREATH.tries < 2) {                                               // a fail: they make you do it again
    flashStill('breath');                                               // all the way to red
    return say('The policeman', '"All the way to red, sir. That\'s a fail. We\'ll do it again, just to be sure."', [{ label: 'OK', run() { breathReset(); render(); } }]);
  }
  // failed again: the fine, on paper
  BREATH.ticket = true;
  fineIssued();                                                        // the fine comes in the post (police.js)
  anger(15);
  render();
  say('The policeman', `"Red again, sir." He writes you up. "A £${BREATH_FINE} fixed penalty. It'll come in the post."\n\n"Leave the car here and walk home. And don't let me see you behind the wheel tonight."`, [{ label: 'OK', run: walkHomeFined }]);
}
// After the fine: you walk home; the car's left where they stopped you, until the morning
function walkHomeFined() {
  pass(40);
  S.flags.drunkTill = (S.mins >= SOBER_AT ? S.day + 1 : S.day) * 1440 + SOBER_AT;   // no driving till morning
  visit('Home');
  say('Home', 'A long walk home, with the ticket in your pocket.');
}

// Trying to drive while drunk: no keys
function noKeys() {
  anger(3);
  say('The car', "Not tonight. You're in no state to drive, and you know it. Best sleep it off.");
}

// The barman's advice (no help at all)
const BARMAN = [
  '"Have you tried turning it off and on again?"',
  '"Sounds like the big end, mate. It\'s always the big end."',
  '"My cousin had a Zafira. Sold it to a man in a pub. Might have been you."',
  '"You want a bit of WD-40 on that."',
  '"Last orders at midnight, mind."'
];

// What your wife says about the car (mostly: scrap it)
const WIFE_SCRAP = [
  '"Just scrap it, Husband. Get a little Fiesta."',
  '"The man at the scrapyard said he\'d give us £150 for it."',
  '"You\'ve spent more on that car than we spent on the wedding."',
  '"My sister\'s husband scrapped his. He\'s never been happier."',
  '"Is it fixed yet, Husband? No? Scrap it."',
  '"I\'ve found a lovely little Micra. One owner. A vicar."'
];
// What she says, in person or on the phone (the same either way)
//   late: come to bed; otherwise mostly "scrap it", and every third time something useful
// What she says on her sun lounger, not looking up from her magazine
const GARDEN_LINES = [
  '"You\'re in my sun, Husband."',
  '"It says here a man in Leeds fixed his car with a hairdryer. Have you tried a hairdryer?"',
  '"This is my martini. Get your own. Then scrap the car."',
  '"Shh. I\'m reading about a woman whose husband sold his car and took her to Spain."',
  '"Is it fixed? No? Then why are you out here?"'
];
function gardenLine() {
  wifeWindsYouUp();                                                    // never any help, out there
  if (sunnyAfterTheWalk()) return '"Look at that sky, Husband. Rain? You fell in something."';   // she still doesn't believe it rained
  S.gardenTalks = (S.gardenTalks || 0) + 1;                            // she goes through them in turn
  return GARDEN_LINES[(S.gardenTalks - 1) % GARDEN_LINES.length];
}
function wifeLine() {
  S.wifeTalks = (S.wifeTalks || 0) + 1;
  if (isBedtime()) wifeWindsYouUp();
  if (isBedtime()) return S.wifeTalks % 2 ? '"Come to bed, Husband. The car will still be broken in the morning."' : '"Leave the car, Husband. Come to bed."';   // in her nightie: bed
  const n = S.wifeTalks;
  if (n >= 3 && n % 4 !== 0) {                                          // after the first couple of moans: what's going on (now and then a moan again)
    if (n % 2 === 1) return wifeTip();                                  // something that might actually help
    const remark = wifeRemark();                                        // or just a remark about it
    if (remark) {                                                      // (no help: that winds you up)
      wifeWindsYouUp();
      return remark;
    }
    return wifeTip();
  }
  if (S.flags.wifePaid && n % 3 === 1) { wifeWindsYouUp(); return '"I paid for that, Husband. Again. For a car I told you to scrap."'; }   // she's paid out: she's not happy
  wifeWindsYouUp();                                                    // "scrap it" again
  return WIFE_SCRAP[Math.floor(S.wifeTalks / 3 * 2) % WIFE_SCRAP.length];
}
// What's going on, as she sees it: not always helpful, just about what's happened (null if nothing much)
function wifeRemark() {
  const k = kickedLamps();
  if (S.road && !S.road.walked) return '"Where IS the car, Husband?"';
  if (S.road) return '"I\'m not a taxi, Husband. Get that wheel and be quick about it."';
  if (S.flags.carAt) return `"Where's the car? Still outside the pub? Of course it is."`;
  if (S.fine && S.fine.clamped && !S.fine.paid) return '"There\'s a yellow thing on your car, Husband. The neighbours are looking."';
  if (boozeNow() > 0) return '"Have you been at the pub? You have. I can smell it."';
  if (k.left && k.right) return '"Both headlights, Husband. Both."';
  if (k.left || k.right) return '"You kicked the headlight in. I saw. Ken saw."';
  if (S.flags.jarSpilt && !S.flags.jarSwept) return '"Why are there screws all over the garage floor?"';
  if (S.flags.boxOff && !S.flags.boxUp && !S.flags.fitted) return '"What\'s that metal box doing on your workbench? Is that off the car?"';
  if (S.flags.screwsTried && S.flags.screwsTried.length) return '"Have you been through every screw in that jar? You have, haven\'t you."';
  if (S.flags.mumMoneyDay !== undefined) return '"Your mother rang. She says you sounded skint."';
  if (S.flags.paulLent) return '"Paul says you owe him twenty pounds. He said it twice."';
  if (S.brother) return '"Was that Paul? Did he take something? He always takes something."';
  if (S.flags.thrownOutDay !== undefined) return '"The barman rang me again, Husband. Again."';
  if (S.junked && S.junked.length > 3) return '"Your parts boxes are full of broken things. Like the car."';
  if (S.flags.codes) return '"You and your codes. P-whatever. It\'s still broken."';
  return null;
}
// ---------- putting the box back on: the two bolts and the nut, each to be done up again ----------
//   at: where it is on the close-up; r: how big it's drawn
const REDO = {
  b1: { name: 'Bolt 1', at: [194, 120], r: 8, says: 'It winds in. Nice and tight.' },
  b2: { name: 'Bolt 2', at: [298, 164], r: 8, says: 'The rounded one. It goes in, just. It is never coming out again.' },
  n3: { name: 'Nut 3', at: [194, 162], r: 7, says: 'The nut. You do not drop it. You hardly breathe.' }
};
let REDO_NOW = null;                                                    // the one being done up (the moment draws it)
// Is this one in? (not undone yet, or done up again)
function fixingIn(which) {
  const f = S.flags;
  if (f.fitted) return true;
  const beingDone = ANIM && ANIM.kind === 'boltBack' && REDO_NOW === which;   // on its way in: the moment draws it
  if ((f.redone || []).includes(which)) return !beingDone;
  return { b1: !f.b1, b2: !f.b2, n3: !f.n3lost }[which];
}

// ---------- the two bolts and the nut under the car are all 10 mm, and you've no 10 mm socket and no 10 mm spanner: you need a full socket set (Steve) ----------
const SOCKET_SET = 'Socket set';                                        // off a tool shop's shelf (extras.js)
const SPANNER_SET = 'Spanner set';                                      // off a tool shop's shelf too: it has a 10 in it (Steve)
const haveSockets = () => boughtOne(SOCKET_SET);                        // a socket set with a 10
const haveTen = () => haveSockets() || boughtOne(SPANNER_SET);         // a 10 mm of some sort: a socket or a spanner
const tenTool = () => haveSockets() ? 'socket' : 'spanner';             // what you use on the 10s (the socket, if you've got both)
// Tried to undo one without it
function needTen(title) {
  pass(5); anger(5); sfx('clink');
  if (!findJob('ten')) {
    job('ten', 'Get a 10 mm: a full socket set', 'sensor-off');
    lead('ten', 'ten-drawer', 'Look for the 10 mm socket (toolbox, drawer 1)', 'you', 'hopeful', 'toolbox');
    lead('ten', 'ten-spanner', 'Look for a 10 mm spanner (toolbox, drawer 2)', 'you', 'hopeful', 'toolbox');
    lead('ten', 'ten-online', 'Order a socket set on Zamanon', 'you', 'hopeful', 'app:MegaMart');
    lead('ten', 'ten-shop', 'Buy a full socket set', 'you', 'sure', 'place:Tool Shop');
  }
  say(title, 'It\'s a 10. They\'re all 10s.\n\nYou\'ve got every socket but the 10, and every spanner but the 10. You need a full socket set.');
}
// ---------- before you know it's a 10: try your sockets and spanners on it, one size at a time (Steve) ----------
//   Too small won't go over the head; too big spins round on it. Once you've found 9 too small and 11 too big, it's a 10, and the 10 is the one you haven't got
const SOCKET_SIZES = [8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19];        // what's in drawer 1 (no 10)
const SPANNERS_IN_DRAWER = SPANNER_SIZES.filter(n => n !== SPANNER_MISSING);   // what's in drawer 2 (no 10)
const NEEDED_SIZE = 10;                                                 // what they all are
const SIZE_TRY_MS = 1400;                                               // trying one on: in, a go at it, out again
let SIZE_TRY = null;                                                    // the one being tried now: { which, tool, size } (the moment draws it)
// Tap a bolt or the nut without a 10: try something on it (or, once you know, you need a 10)
function whatSize(which) {
  if (S.inv['sockets-zam']) return whitworthTried(which);              // the new set off Zamanon: you try that first
  if (S.flags.tenKnown) return needTen(REDO[which].name);              // you know it's a 10, and you've no 10
  say(REDO[which].name, 'What size is it? No idea. You\'ll have to try them.', toolChoice(which));
}
// The two things you can try, or leave it
function toolChoice(which) {
  return [
    { label: 'Try a socket', run() { pickSize(which, 'socket'); } },
    { label: 'Try a spanner', run() { pickSize(which, 'spanner'); } },
    { label: 'Leave it', run() {} }
  ];
}
// Under the car with the Zamanon set: you try it, and only now find out it's Whitworth. It goes in the parts box (Steve)
function whitworthTried(which) {
  pass(5);
  anger(10);
  S.inv['sockets-zam'] = false;                                         // off the shelf…
  junkIt('sockets-zam');                                                // …and into the parts box
  const ten = findJob('ten');
  if (ten && ten.status === 'open') note('ten', 'The Zamanon socket set: Whitworth (imperial), not metric. No 10 mm', 'x');
  SIZE_TRY = { which, tool: 'socket', size: 9.5 };                      // you see one go on: 3/8 W, not quite a 10, knocking on the head
  moment('sizeTry', SIZE_TRY_MS);
  ANIM.then = () => { SIZE_TRY = null; };
  sfx('clink', SIZE_TRY_MS * 0.45 / 1000);
  say(REDO[which].name, 'You open the new Zamanon set. 108 pieces*.\n\n3/8 W: won\'t go on. 7/16 W: spins round. They\'re all in fractions of an inch. Whitworth. Imperial. For a tractor from 1952.\n\nNot one of them is 10 mm. The small print: "*Whitworth sizes."\n\nIt goes in the parts box.');
}
// Every size of that tool you've got (no 10), the ones you've tried marked with a cross
function pickSize(which, tool) {
  const sizes = tool === 'socket' ? SOCKET_SIZES : SPANNERS_IN_DRAWER;   // what's in its drawer
  const tried = sizesTried(tool);                                       // what you've already had a go with
  const pick = n => ({ label: tried.includes(n) ? `${n} ✗` : String(n), run() { trySize(which, tool, n); } });
  const options = sizes.map(pick);                                      // one button for each size
  options.push({ label: 'Leave it', run() {} });
  say(REDO[which].name, `Which ${tool}? (mm)`, options);
}
// The sizes of a tool you've tried so far
function sizesTried(tool) {
  S.flags.sizesTried = S.flags.sizesTried || { socket: [], spanner: [] };
  return S.flags.sizesTried[tool];
}
// Have you tried a 9 and an 11 (of either)? Then it's a 10
function tenWorkedOut() {
  const all = sizesTried('socket').concat(sizesTried('spanner'));
  return all.includes(NEEDED_SIZE - 1) && all.includes(NEEDED_SIZE + 1);
}
// Try one on: you see it go on (or not), then how it went
function trySize(which, tool, size) {
  pass(2);
  const tried = sizesTried(tool);
  if (!tried.includes(size)) tried.push(size);                          // crossed off
  const tooSmall = size < NEEDED_SIZE;
  SIZE_TRY = { which, tool, size };
  moment('sizeTry', SIZE_TRY_MS);
  ANIM.then = () => { SIZE_TRY = null; };
  sfx(tooSmall ? 'clink' : 'slip', SIZE_TRY_MS * 0.45 / 1000);          // it knocks on the head, or slips round it
  const name = REDO[which].name;
  const how = tooSmall ? `${size}: too small. It won't go over the head.` : `${size}: too big. It just spins round on it.`;
  if (tenWorkedOut()) return tenDawns(name, how);                       // that's it: it's a 10
  frustrated();
  say(name, how, [
    { label: `Another ${tool}`, run() { pickSize(which, tool); } },
    { label: tool === 'socket' ? 'Try a spanner' : 'Try a socket', run() { pickSize(which, tool === 'socket' ? 'spanner' : 'socket'); } },
    { label: 'Leave it', run() {} }
  ]);
}
// 9's too small and 11's too big: it's a 10. And you know what that means
function tenDawns(name, how) {
  S.flags.tenKnown = true;
  say(name, how + '\n\n9\'s too small. 11\'s too big. So it\'s a 10.\n\nIs it a 10? It\'s a 10. Where\'s the 10?', [{ label: 'OK', run() { needTen(name); } }]);
}
// The moment: the socket on its ratchet, or the spanner, comes in to the bolt; too small, it knocks against the head and won't go on;
// too big, it goes over and spins round, gripping nothing; then it comes away
MOMENTS.sizeTry = function (p) {
  if (!SIZE_TRY) return;
  const { which, tool, size } = SIZE_TRY;
  const [bx, by] = REDO[which].at, r = REDO[which].r;
  const tooSmall = size < NEEDED_SIZE;
  const coming = Math.min(1, p / 0.3), going = p > 0.8 ? (p - 0.8) / 0.2 : 0;   // in, a go at it, away again
  const off = (1 - coming + going) * 46;                                // how far away it is
  const go = p > 0.3 && p < 0.8 ? (p - 0.3) / 0.5 : 0;                  // the go at it
  const knock = tooSmall ? Math.abs(Math.sin(go * Math.PI * 6)) * 3 : 0;   // too small: it bumps against the head
  const sit = tooSmall ? r * 0.9 + knock : 0;                           // …and sits off to one side of it; too big: right over it
  const x = bx + off * 0.7 + sit * 0.7, y = by - off * 0.7 - sit * 0.7;
  const wobble = tooSmall ? 0 : Math.sin(go * Math.PI * 2) * 2.4;       // too big: round and round it goes
  if (tool === 'socket') return ratchet(x, y, -0.9 + wobble, 80, r * size / NEEDED_SIZE + 1);
  const turn = -0.9 + wobble;                                           // the spanner: its jaw on the bolt, the handle up and to the right
  const jaw = [x, y], end = [x + Math.cos(turn) * 70, y + Math.sin(turn) * 70];
  drawSpanner(end, jaw, spannerFor(r, size));
};
// A spanner as big on screen as this bolt (a 10 just fits its head); a smaller or bigger one in step
function spannerFor(r, size) {
  const fits = (r * 1.25 - 2.4) / 0.28;                                 // the drawer's size whose jaw fits this bolt (spannerHead, screens.js)
  return fits * size / NEEDED_SIZE;
}
// Bought a socket set or a spanner set: that's the 10 sorted
function boughtTen(name) {
  const sockets = name === SOCKET_SET;                                  // which it is
  closeLead('ten-shop', 'ok');                                          // a set off a shelf: the shop leads are done
  closeLead('ten-hardware', 'ok');
  finishJob('ten', sockets ? 'A full socket set. With a 10 in it' : 'A spanner set. With a 10 in it');
  if (sockets) return '\n\nThe socket set: every size, even the 10. You check it twice.';
  return '\n\nThe spanner set: every size, even the 10. You check it twice.';
}
// …and now and then, something that actually helps (whatever you're stuck on)
function wifeTip() {
  if (S.flags.cardBlocked) return '"Go to the bank about your card, Husband. They\'re only open Monday to Wednesday, ten till two."';
  if (S.fine && !S.fine.paid) return '"Pay that fine at the Post Office, Husband. Before they clamp the car."';
  if (needMoney()) return '"Go and see your mum. She\'ll help. She always helps."';
  if (S.flags.nutSeen && !S.inv.stick) return '"Use something long, Husband. There\'s that golf club in your boxes."';
  if (S.flags.n3lost && !S.flags.n3found && !S.flags.torchLit) return '"There\'s a torch in your toolbox, Husband. Your phone\'s one is broken."';
  if (findJob('ten') && findJob('ten').status === 'open') return '"Buy a whole socket set, Husband. The Tool Shop. Then don\'t lose the 10."';
  if (S.flags.b2round && !S.flags.b2 && !S.inv['extractor-cheap'] && !S.inv['extractor-good']) return '"Ken next door says you want a bolt extractor. The Tool Shop."';
  if (S.flags.sheared && !S.flags.stubOut) return '"That snapped screw: grab it with the pliers, Husband. They\'re in your drawers."';
  if (S.flags.stubOut && !S.flags.screw3) return '"There\'s a whole jar of screws on your shelf, Husband."';
  if (S.flags.codes && !leadExists('sensor')) return '"Old Ron at the pub knows about cars. So he says."';
  if (!S.inv.handbook && !S.flags.handbookTip) { handbookTip(); return '"Have you looked in the car handbook, Husband? It\'ll all be in the handbook."'; }
  if (!S.flags.codes) return '"Can\'t you plug something into it? Gaz had a gadget that reads the codes."';
  if (S.flags.needHammer && !S.inv.hammer) return '"Paul never gave your hammer back. The Hardware Shop will have one, whatever they tell you."';
  if (leadOpen('fusebook') || leadOpen('fusediagram')) return '"Have you checked the fuses? My dad always checked the fuses first."';
  if (S.radio && !S.radio.unlocked) { radioCodeNoted('your wife says it\'s always 1234'); return '"The radio code\'s in the handbook. Or it\'s 1234. It\'s always 1234."'; }
  wifeWindsYouUp();                                                    // nothing useful to say
  return '"Have a cup of tea first, Husband. Then scrap it."';
}

// =====================================================================
// THE BREAKERS YARD: by appointment only. The number's on a card on the gate;
// ring it and book a 2-hour slot, and only in that slot will they let you in
// =====================================================================
const YARD = 'Scrap Yard';
const YARD_PHONE = '01632 960451';                                 // a made-up number (01632 960 numbers are kept for drama)
const YARD_SLOT = 120;                                             // a slot lasts 2 hours
// Is your booked slot on right now?
function yardSlotNow() {
  const slot = S.yardSlot;                                         // the slot you booked, if any: { day, from }
  if (!slot || slot.day !== S.day) return false;                   // none, or not today
  return S.mins >= slot.from && S.mins < slot.from + YARD_SLOT;    // inside its two hours?
}
// Has your booked slot been and gone?
function yardSlotMissed() {
  const slot = S.yardSlot;
  if (!slot) return false;                                         // nothing booked
  if (slot.day < S.day) return true;                               // it was on an earlier day
  return slot.day === S.day && S.mins >= slot.from + YARD_SLOT;    // it was earlier today
}
// A slot's day in words: today, tomorrow, yesterday, or the day's name
function slotDay(slot) {
  if (slot.day === S.day) return 'today';
  if (slot.day === S.day + 1) return 'tomorrow';
  if (slot.day === S.day - 1) return 'yesterday';
  return DAYS[slot.day % 7];
}
// A slot written out: "tomorrow 09:00–11:00" (or, for the notebook, "WED 09:00–11:00", which doesn't go out of date)
function slotText(slot, byName) {
  const day = byName ? DAYS[slot.day % 7] : slotDay(slot);
  return `${day} ${hhmm(slot.from)}–${hhmm(slot.from + YARD_SLOT)}`;
}
// Why the yard won't let you in (null: your slot is on, so it's open)
function yardShut() {
  if (yardSlotNow()) return null;                                  // your slot: in you go
  if (yardSlotMissed()) return `By appointment only. Your slot was ${slotText(S.yardSlot)}. You missed it. Ring ${YARD_PHONE} to book another.`;
  if (S.yardSlot) return `By appointment only. Your slot is ${slotText(S.yardSlot)}. Not before.`;
  return `By appointment only. A card on the gate says: "Ring ${YARD_PHONE} to book."`;
}
// At the gate: the number goes in your phone (the first time), and a job to get in
function yardGate() {
  if (S.flags.yardNumber) return '';                               // you've already got it
  S.flags.yardNumber = true;                                       // it's in the phone now
  job('yard', 'Get into the Scrap Yard (by appointment only)', null);
  lead('yard', 'yard-ring', 'Ring the Scrap Yard to book a slot', 'the card on the gate', 'sure', 'phone');
  return '\n\nYou put the number in your phone.';
}
// The slots he offers: today's next one (if there's time), and tomorrow morning and afternoon
function yardSlotsOffered() {
  const [open, shut] = PLACE_INFO[YARD].open;                      // the yard's hours: slots fit inside them
  const offered = [];
  const soonest = Math.ceil((S.mins + 60) / 60) * 60;              // today: on the hour, an hour from now at the earliest
  const today = Math.max(open, soonest);
  if (today + YARD_SLOT <= shut) offered.push({ day: S.day, from: today });
  offered.push({ day: S.day + 1, from: open });                    // tomorrow morning
  offered.push({ day: S.day + 1, from: shut - YARD_SLOT });        // tomorrow afternoon
  return offered;
}
// Ringing the yard: an answerphone out of hours; otherwise pick a slot
function ringYard() {
  const [open, shut] = PLACE_INFO[YARD].open;
  if (S.mins < open || S.mins >= shut) {                           // out of hours: nobody's there
    frustrated();
    return say('Ringing the Scrap Yard', `An answerphone: "Scrap Yard. Office ${hhmm(open)} till ${hhmm(shut)}. Strictly by appointment." Beep.`);
  }
  const slots = yardSlotsOffered().map(slot => ({ label: 'Book ' + slotText(slot), run() { bookYard(slot); } }));
  say('Ringing the Scrap Yard', '"Yard. Appointment, is it? Two-hour slots. When d\'you want?"\n\nA dog barks the whole time.', slots.concat([{ label: 'Never mind', run() {} }]));
}
// Book a slot (a new one replaces the old one)
function bookYard(slot) {
  S.yardSlot = slot;
  job('yard', 'Get into the Scrap Yard (by appointment only)', null);
  closeLead('yard-ring', 'ok');                                     // rang them
  note('yard', 'Booked a slot: ' + slotText(slot, true), 'ok');     // in the notebook, by the day's name
  lead('yard', 'yard-go', 'Go to the Scrap Yard in your slot', 'the man at the yard', 'sure', 'place:' + YARD);
  say('Ringing the Scrap Yard', `"${slotText(slot)}. Don't be late. The dog doesn't like late."`);
}
// In through the gate in your slot
function yardIn() {
  if (S.place !== YARD) return;
  closeLead('yard-go', 'ok');
  finishJob('yard', 'In through the gate, in my slot');
}

// Is a place open right now? Returns null if open, or the reason it isn't
function closedReason(name) {
  const info = PLACE_INFO[name] || {};
  if (info.gone) return 'Boarded up. OUT OF BUSINESS. The website still takes bookings.';
  if (info.holiday) return 'A sign on the door: "On holiday. Back in 3 weeks. Sorry for any inconvenience."';
  if (info.byAppointment) return yardShut();                       // the yard: only in a slot you've booked
  if (placeStyle(name) === 'house') {                               // someone's house: not "closed", but they're in bed or not up yet
    if (S.mins < 6 * 60) return "The lights are all off and the curtains are drawn. They've gone to bed.";   // midnight till 6
    if (S.mins < 8 * 60) return 'The curtains are still drawn. Too early.';                                 // 6 till 8
    return null;
  }
  if (info.closedDays && info.closedDays.includes(weekday())) return `Closed on ${weekday()}s.`;
  const [from, to] = info.open || [9 * 60, 17 * 60 + 30];
  if (S.mins < from) return `Closed. Opens at ${hhmm(from)}.`;
  if (S.mins >= to) return `Closed. Shut at ${hhmm(to)}. It's ${hhmm(S.mins)}.`;
  if (info.lunch && S.mins >= 12 * 60 && S.mins < 14 * 60) return 'A sign on the door: "Back in 10 minutes." (It\'s been there since 12:00.)';
  return null;
}
// Arriving at a place: open, or closed (with a reason)
function arriveAt(name) {
  S.spot = S.spot || {};
  S.counter = null;                                                // not up at anyone's counter yet
  S.spot.place = [105, 140];                                       // you come in at the door
  S.spot.outside = [100, 52];                                       // and get out of the car on the pavement
  S.inside = placeStyle(name) === 'house';                         // shops: you see the outside first; houses: you're on the doorstep
  if (name === MUM_DAD) S.spot.place = MUM_DAD_YOU;                 // Mum & Dad's: you're out at the car with Dad
  if (name === 'Post Office') {                                     // the post office: when you got here decides your place in the queue
    S.po = { day: S.day, arrived: S.mins };
    if (poInQueue()) S.spot.outside = poSlot(poAhead());              // before 9: you join the back of the queue outside
  }
}
// Into the Post Office with the queue already in there: you have to get here earlier, and that goes in the notebook (Steve)
function poTooLate() {
  anger(WASTED_TRIP);                                                 // that queue
  S.flags.poTried = true;                                             // (the alarm's offered at bedtime)
  const fine = findJob('fine');
  if (fine && fine.status === 'open' && !S.flags.poNoted) {
    S.flags.poNoted = true;
    note('fine', 'The Post Office queue never moves. Get there early, before it opens at 9', 'x');
  }
  flashStill('postoffice');                                           // Steve's painting: you, chin on fist, at the back of the queue (stills/postoffice.webp); the message waits for it
  say('Post Office', 'The whole queue is in here already. Ten people. Nobody moves.\n\nYou\'ll have to get here earlier, before they open.');
}
// Talking at the counter (or on the doorstep)
// THE CAFÉ: buy a coffee. Like the bank, he asks question after question (ten); then he calls out its whole name (Steve)
const COFFEE_PRICE = 6.85;
const COFFEE_QUESTIONS = [
  ['"What size?"', ['Tall', 'Grande', 'Venti']],
  ['"What milk?"', ['whole milk', 'nonfat', 'oat milk']],
  ['"Any syrup?"', ['sugar-free vanilla', 'hazelnut', 'pumpkin spice']],
  ['"And what drink is it?"', ['caramel macchiato', 'flat white', 'cappuccino']],
  ['"How many shots?"', ['double shot', 'quad shot', 'decaf']],
  ['"Temperature?"', ['extra hot', 'iced', 'kids\' temperature']],
  ['"Foam?"', ['extra foam', 'no foam', 'light foam']],
  ['"Whipped cream?"', ['add whip', 'no whip', 'double whip']],
  ['"Sweetener?"', ['add 3 Splenda', 'add 2 sugars', 'no sweetener']],
  ['"And on top?"', ['extra caramel drizzle', 'mocha drizzle', 'a cinnamon dusting']]
];
function coffeeOrder(n = 0, picks = []) {
  const [q, answers] = COFFEE_QUESTIONS[n];
  const intro = n === 0 ? '"Hiya! What can I get you?"\n\nYou: "Just a coffee, please."\n\n"Lovely."\n\n' : '';
  say('Café', intro + q, answers.map(a => ({ label: a, run() {
    SPEAKER = keeperHead();
    const chosen = picks.concat([a]);
    if (n + 1 < COFFEE_QUESTIONS.length) return coffeeOrder(n + 1, chosen);   // the next question
    return coffeeServed(chosen);
  } })));
}
// All ten answered: he makes it, and calls out its full name
function coffeeServed(picks) {
  if (!spend(COFFEE_PRICE, true)) return noHelp('Café', '"Card\'s been declined, love."\n\n(She won\'t pay for coffee.)');   // a treat: the wife won't pay
  pass(15); anger(-8); sfx('pour');
  const name = picks.slice(0, -1).join(', ') + ', and ' + picks[picks.length - 1];   // every choice, in order
  say('Café', `He makes it. It takes a while.\n\n"A ${name}!"\n\nHe's written "DAVE" on the cup. You're not Dave. It's £${COFFEE_PRICE.toFixed(2)}. It tastes of coffee.`);
}
// Ringing someone between midnight and six in the morning: woken up, and they let you know it
const LATE_CALLS = {
  Gaz: ['Ringing Gaz', `"Mate. MATE. It's gone midnight. Is the car on fire? No? Then ring me tomorrow." Click.`],
  Mum: ['Dad', `Dad answers. "Who's died?"\n\n"Nobody? Then why are you ringing at this time? You've woken your mother." Click.`],
  Brother: ['Ringing Paul', `"It's the middle of the night! I'm up at five for work!" He hangs up.`],
  Wife: ['Ringing the wife', `Her phone buzzes on the bedside table. "WHAT. It's past midnight, Husband. I'm asleep. Come to bed."`],
  Yard: ['Ringing the Scrap Yard', `It rings and rings. Then the dog starts barking somewhere in the yard. Nobody answers. It's the middle of the night.`]
};
// THE FRUIT MACHINE in the pub: £1, £5 or £10 a go; three the same on the win line pays ten times your stake (Steve).
//   It mostly doesn't: about one go in twelve wins
const FRUIT_STAKES = [1, 5, 10];
const FRUIT_SYMBOLS = ['cherry', 'bell', 'seven', 'lemon', 'bar'];
const FRUIT_WIN_CHANCE = 1 / 12;
function fruitOffer() {
  say('Fruit machine', 'JACKPOT £100, it says. It flashes and plays a little tune at you.\n\nThree the same pays ten times what you put in.', FRUIT_STAKES.map(st => ({ label: `Play for £${st}`, run() { fruitPlay(st); } })).concat([{ label: 'Leave it', run() {} }]));
}
// Put the money in (change from the bar: kerching, as money goes out: Steve) and pull: the reels spin, stop one by one, and then you know
function fruitPlay(stake) {
  if (!spend(stake, true)) return noHelp('Fruit machine', 'Your card won\'t go in. It\'s a fruit machine. It takes coins. You get some change from the bar… which your card won\'t pay for either.');   // a treat: the wife won't pay
  const win = Math.random() < FRUIT_WIN_CHANCE;
  const pick = () => FRUIT_SYMBOLS[Math.floor(Math.random() * FRUIT_SYMBOLS.length)];
  let result;
  if (win) { const s = pick(); result = [s, s, s]; }                   // three the same
  else {                                                               // anything but three the same
    result = [pick(), pick(), pick()];
    if (result[0] === result[1] && result[1] === result[2]) result[2] = FRUIT_SYMBOLS[(FRUIT_SYMBOLS.indexOf(result[2]) + 1) % FRUIT_SYMBOLS.length];   // all the same by chance: nudge the last one off
  }
  FRUIT.spinTo = result;
  sfx('pop');                                                          // the coin drops
  moment('reels', REELS_MS);
  for (let k = 0; k < 3; k++) sfx('kerchunk', REELS_MS * reelStop(k) / 1000);   // ker-chunk, as each reel stops (Steve)
  ANIM.then = () => fruitResult(stake, result, win);
}
// The reels have stopped: a win pays out ten times the stake; otherwise nothing
function fruitResult(stake, result, win) {
  FRUIT.show = result;
  pass(5);
  const says = result.map(r => (r === 'bar' ? 'BAR' : r === 'seven' ? '7' : 'a ' + r)).join(', ');
  if (win) {
    moneyIn(stake * 10, `£${stake * 10} off the fruit machine`, 'coins');   // the coins clatter out…
    anger(-10);
    moment('payout', PAYOUT_MS);                                       // …into the tray and over the floor
    return say('Fruit machine', `${says}. Three the same!\n\nIt rattles and clanks and pays out £${stake * 10}. The regulars look over. Old Ron says it's never paid out before.`, [{ label: 'Play again', run: fruitOffer }, { label: 'Quit while you\'re ahead', run() {} }]);
  }
  anger(3);
  sfx('nowin');                                                        // the no-win beep
  say('Fruit machine', `${says}. Nothing.\n\nIt plays a sad little tune.`, [{ label: 'Play again', run: fruitOffer }, { label: 'Leave it', run() {} }]);
}
// The reels spinning: each a blur of symbols, the first stopping, then the second, then the third
const REELS_MS = 1800, PAYOUT_MS = 1800;
const reelStop = k => 0.45 + k * 0.22;                                // when reel k stops (how far through the spin)
MOMENTS.reels = function (p) {
  for (let k = 0; k < 3; k++) {
    const stopAt = reelStop(k);
    if (p >= stopAt) { fruitReel(k, FRUIT.spinTo[k]); continue; }
    const tick = Math.floor(performance.now() / 70 + k * 3);          // fast, then a symbol at a time
    fruitReel(k, FRUIT_SYMBOLS[tick % FRUIT_SYMBOLS.length]);
  }
};
// A win: coins pour out of the payout tray, bounce on the floor and lie there
MOMENTS.payout = function (p) {
  const [x, y] = FRUIT_AT, trayY = y + 118, secs = p * PAYOUT_MS / 1000;
  for (let k = 0; k < 40; k++) {
    const age = secs - k * 0.03;                                       // each coin comes out a moment after the last
    if (age < 0) continue;
    const startX = x + 14 + hash(k, 5) * 26, sideways = (hash(5, k) - 0.6) * 40;
    const floorY = PUB.floor + 2 + hash(k, 9) * 10;
    const fell = trayY + 120 * age * age * 2;                          // falling
    const landed = Math.sqrt((floorY - trayY) / 240);                  // when it reaches the floor (seconds)
    const bounce = age > landed ? Math.max(0, Math.sin((age - landed) * 14)) * Math.max(0, 6 - (age - landed) * 12) : 0;   // a little bounce or two
    const cy = Math.min(fell, floorY) - bounce, cx = startX + sideways * Math.min(age, landed + 0.3);
    rect(cx - 1, cy - 1, 3, 2, hex('#f0c030')); px(cx, cy - 1, hex('#fff0a0'));   // a gold coin, with a glint
  }
};
function talk(name) {
  pass(10);
  SPEAKER = keeperHead();                                          // what they say comes in a speech bubble from them
  const fn = TALK[name];
  if (fn) return fn();
  // everywhere else: friendly, sure of itself, and no help
  const lines = [
    "Not us, mate. Try round the corner.",
    "We don't do that. Never have.",
    "Twenty years I've done this and I've never heard of that.",
    "You want the main dealer for that. Or don't. They're useless.",
    "Ooh. No. Couldn't tell you.",
    "We had one of those last week. Can't remember what it was.",
    "Sounds electrical. Or mechanical. One of the two."
  ];
  const i = Math.floor(hash(name.length * 7, name.charCodeAt(0)) * lines.length);
  frustrated();                                                    // no help at all
  say(name, lines[i]);
}
// Family on the doorstep: Steve's painting, the first time you knock each visit, and only by day (the paintings are sunny: Steve)
//   their words wait for it; S.flags.greeted is cleared each time you drive somewhere (visit, engine.js)
function doorstepStill(still) {
  const firstKnock = !S.flags.greeted;                               // not knocked yet this visit?
  S.flags.greeted = true;                                            // (not again till next time)
  if (firstKnock && !lightsOn()) flashStill(still);                  // by day: the painting (lightsOn: art.js)
}
// Auntie Jean: you're Harold, home at last
const JEAN_LINES = [
  '"Harold! You\'re home! I\'ve kept your tea warm."',
  '"Did you fix that gearbox, Harold? Do be careful with that sensor."',
  '"You haven\'t aged a day, Harold. Is that a new jumper?"',
  '"Come in, Harold, before the neighbours see. They all think you\'re dead."',
  '"Forty years you\'ve been in that garage, Harold. It must be mended by now."'
];
const TALK = {
  // the pub: the barman takes your order (or gives you advice you didn't need)
  'The Hesketh Tavern'() {
    const name = 'The Hesketh Tavern';
    const pour = (drink, price, taste) => ({ label: `${drink} (£${price.toFixed(2)})`, run() {
      SPEAKER = keeperHead();
      if (!spend(price, true)) return noHelp(name, pubDeclined());   // (she won't pay for beer)
      pass(30); anger(-12); sfx('pour'); S.flags.pint = true; pubLate();
      const cured = pintCures();                                       // were you past tea and sleep? (extras.js)
      if (cured) anger(-30);                                           // then this is the one that works
      const relief = cured ? 'The first sip. Oh, that\'s better. That\'s MUCH better.\n\n' : '';
      const drinks = haveADrink();                                     // how many you've had today, this one included
      if (drinks > PUB_LIMIT) return say(name, `He pulls you a ${drink}. ${taste}\n\nYou drink it far too fast. The bar starts to tilt.`, [{ label: 'OK', run: fallOffStool }]);
      say(name, `He pulls you a ${drink}. ${taste}\n\n${relief}${barmanWarning(drinks)}`);   // every drink: a warning, firmer each time
    } });
    S.flags.pubSat = true;                                              // you sit up at the bar to order
    say(name, '"Evening. What\'ll it be?"', [
      pour('Hazy DIPA', 6.2, 'It tastes of grapefruit and regret. 8.2%.'),
      pour('Cider', 4.8, 'Cloudy. Possibly made this morning.'),
      pour('Lager', 4.9, 'Cold. Fizzy. Fine.'),
      pour('Bitter', 4.2, 'Flat, brown and perfect.'),
      { label: 'Just some advice', run() { SPEAKER = keeperHead(); noHelp(name, BARMAN[(S.pubTalks = (S.pubTalks || 0) + 1) % BARMAN.length]); } }
    ]);
  },
  'MOT Test Centre'() {
    // the first time: his verdict, and he hands over the failure sheet
    if (!S.flags.motDone) {
      closeLead('tester', 'ok');
      motVerdict();                                                   // the real job starts here
      motStill();                                                     // 3 seconds at his counter, then Steve's painting; then what he says
      return say('MOT Test Centre', '"Lovely car, this. Brakes are good, tyres are good, lights are good. Not a spot of rust."\n\n"But there\'s a red light on the dashboard. That\'s a fail."\n\nHe hands you the failure sheet.', [{ label: 'OK', run() {
        SPEAKER = keeperHead();                                       // tap to carry on: then he waits for your questions
        say('MOT Test Centre', '"Anything else, mate?"', testerQuestions());
      } }]);
    }
    // after that: ask him whatever you like
    noHelp('MOT Test Centre', '"Rebook when it\'s fixed, mate. If it\'s ever fixed."', testerQuestions());
  },
  'Police Station'() { policeTalk(); },                                  // no help (police.js)
  'Bank'() { bankTalk(); },
  'Café'() { coffeeOrder(); },                                         // ten questions, then a coffee with a very long name
                                             // a blocked card: security questions (bank.js)
  'Post Office'() {
    if (postFirst() && payFineAtPost()) return;                         // a fine to pay, at the front: window 3 (police.js). There's no skipping the queue (Steve)
    if (postFirst()) return noHelp('Post Office', '"Next!"\n\nYou\'re first. You\'ve been waiting outside since before nine for this.\n\n"What are you posting?"\n\nYou haven\'t got anything to post yet.');
    anger(WASTED_TRIP);
    S.flags.poTried = true;                                             // you've seen the queue: the alarm's offered at bedtime
    const fine = S.fine && !S.fine.paid ? '\n\n"Fines? Window 3, love. Same queue."' : '';
    say('Post Office', `You join the back of the queue. Ten people. Nobody moves.${fine}`);   // waiting in it: the watch
  },
  'Spanner & Son'() {
    if (S.flags.spanner) return noHelp('Spanner & Son', '"Still three months, mate."');
    S.flags.spanner = true;
    anger(5);
    closeLead('ask-mech', 'x', 'Spanner & Son: earliest is 3 months');
    lead('codes', 'quickfix', 'Try Quickfix Motors', "Spanner's son", 'sure', 'place:Quickfix Motors');
    say('Spanner & Son', '"Ooh, not good. Earliest I can look at it is three months, mate."\n\nHis son leans out of the office: "Try Quickfix."');
  },
  'Quickfix Motors'() {
    if (S.flags.quickfix) return noHelp('Quickfix Motors', '"Like I said: we don\'t do autos."');
    S.flags.quickfix = true;
    closeLead('quickfix', 'x', "Quickfix: they don't do autos");
    closeLead('ask-mech', 'x');
    lead('codes', 'sparkys', "Get the codes read at Sparky's", 'Quickfix', 'very sure', "place:Sparky's Auto Electrics");
    lead('codes', 'dealer', 'The main dealer can read the codes', 'Quickfix', 'sure, but dear', 'place:Main Dealer');
    noHelp('Quickfix Motors', '"We don\'t do autos. You want the codes read first. Sparky\'s has a reader. Or the main dealer, if you\'re made of money."');
  },
  "Sparky's Auto Electrics"() {
    if (S.flags.sparky) return noHelp("Sparky's", '"Still broken, mate."');
    S.flags.sparky = true;
    closeLead('sparkys', 'x', "Sparky's: their reader's broken");
    lead('codes', 'mega-reader', 'Buy your own code reader on Zamanon', 'Sparky', 'fairly sure', 'app:MegaMart');
    noHelp("Sparky's Auto Electrics", '"Reader\'s broken, mate. Waiting on a part. Get your own: Zamanon do one for a tenner."');
  },
  'Main Dealer'() {
    if (S.flags.codes) return noHelp('Main Dealer', '"Anything else? That\'ll be £120."');
    say('Main Dealer', '"We can plug it in, sir. That\'s £120 for the diagnostic."', [
      { label: 'Pay £120', run() {
        if (!spend(120)) { anger(10); return say('Main Dealer', declinedWords()); }
        pass(30);
        closeLead('dealer', 'ok', 'Main dealer read the codes (£120)');
        readCodes('main dealer, £120');
      } },
      { label: 'Too dear', run() { anger(5); say('Main Dealer', '"Suit yourself."'); } }
    ]);
  },
  'Tameside Transmissions'() {
    frustrated();
    closeLead('gurus', 'x', 'Tameside Transmissions: "that\'s electrics"');
    if (S.flags.codes) lead('meaning', 'voltz', 'Next door: Voltz Auto Electric', 'Tameside Transmissions', 'very sure', 'place:Voltz Auto Electric');
    say('Tameside Transmissions', '"P0705? That\'s electrics, mate. Nothing to do with the gearbox. Go next door to Voltz Auto Electric."');
  },
  'Voltz Auto Electric'() {
    anger(10);
    closeLead('voltz', 'x', 'Voltz: "that\'s the gearbox" (round and round)');
    say('Voltz Auto Electric', '"P0705? That\'s the gearbox, mate. Go next door to Tameside Transmissions."');
  },
  "Mum & Dad's"() {                                                   // Mum on the doorstep
    doorstepStill('mum');                                               // Steve's painting: Dad under your bonnet, Mum at the door with her tea
    if (askMumForMoney('Mum')) return;                                  // skint: she slips you some
    S.flags.mumTalks = (S.flags.mumTalks || 0) + 1;
    const lines = ['"Come in, love! Have you eaten? You look thin."', '"Your dad\'s been looking forward to this all week."', '"Is Paul coming? He never comes."', '"Do you want a cup of tea? I\'ll put the kettle on."'];
    anger(-8);                                                          // Mum: it helps, a bit
    say('Mum', lines[(S.flags.mumTalks - 1) % lines.length]);
  },
  "Paul's"() {                                                          // your brother, at home
    doorstepStill('bro');                                               // Steve's painting: Paul at his door, a big handshake
    if (askPaulForMoney('Paul')) return;                                // skint, or your card's blocked: twenty quid, once
    S.flags.paulTalks = (S.flags.paulTalks || 0) + 1;
    noHelp('Paul', BROTHER_LINES[(S.flags.paulTalks - 1) % BROTHER_LINES.length]);
  },
  "Auntie Jean's"() {                                                   // she thinks you're her late husband (Steve)
    doorstepStill('aunt');                                              // Steve's painting of her at the door, thrilled to see you
    S.flags.jeanTalks = (S.flags.jeanTalks || 0) + 1;
    const line = JEAN_LINES[(S.flags.jeanTalks - 1) % JEAN_LINES.length];
    noHelp('Auntie Jean', line + '\n\n(Harold was her husband. He died in a freak gearbox sensor accident in 1982.)');
  },
  "Mate Gaz's"() {
    if (S.inv['reader-old'] || S.flags['tried-reader-old'] || !leadExists('gaz-reader')) return say("Gaz's", '"Alright? Did my reader work?"');   // you've had it already (you've still got it)
    if (!S.flags.gazTried) {
      S.flags.gazTried = S.day;
      return noHelp("Gaz's", '"Can\'t find it. Might\'ve lent it to the brother-in-law. Come back tomorrow."');
    }
    if (S.flags.gazTried === S.day) return noHelp("Gaz's", '"Still looking, mate. Tomorrow."');
    S.inv['reader-old'] = true;
    note('codes', "Got Gaz's code reader (old type)", 'info');
    say("Gaz's", '"Found it! It\'s the old type, mind."\n\nTry it in the car: the port is under the dash.');
  },
  'Tool Shop'() { shopCounter('Tool Shop', '"What are you after?"'); },
  'Pound Shop'() {
    if (askForBattery('Pound Shop')) return;                         // after a battery for the meter: no luck
    noHelp('Pound Shop', '"Yes, the Pound Shop. Everything is priced in pounds."');
  },
  'Hardware Shop'() {
    if (askForBattery('Hardware Shop')) return;                      // after a battery for the meter: no luck
    if (S.flags.needHammer && !S.inv.hammer && !S.flags.hammerAsked) {   // they say they haven't got one; they have
      S.flags.hammerAsked = true;
      closeLead('hammer-shop', 'x', 'Hardware Shop: "no hammers"');
      lead('hammer', 'hammer-shelf', 'Look along their shelves yourself', 'you', 'hopeful', 'place:Hardware Shop');
      return noHelp('Hardware Shop', '"A hammer? Not got any, mate. Sold the last one Tuesday."');
    }
    shopCounter('Hardware Shop', '"Yes?"');
  },
  'Car Spares Direct'() {
    if (csdSensor()) return;                                            // after a sensor: "we can order it in" (sensors.js)
    return noHelp('Car Spares Direct', '"Car spares? Direct? That\'s us. What do you want?"');
  },
  'Halfords Car Parts'() {
    if (S.inv['part-p4l'] || S.flags.p4lReady) return noHelp('Halfords Car Parts', '"It\'s at the other branch, like I said."');
    if (!findJob('new-sensor')) return noHelp('Halfords Car Parts', '"What part do you need? No part number, no part."');
    S.flags.p4lReady = now() + 120;
    closeLead('motor-factors', 'ok', 'Halfords Car Parts: ordered, ready in 2 hours at the other branch');
    lead('new-sensor', 'p4l', 'Collect it at Parts 4 Less', 'Halfords Car Parts', 'sure', 'place:Parts 4 Less');
    say('Halfords Car Parts', '"Got one. Ready in two hours… at our other branch. Parts 4 Less. They shut at half four."');
  },
  'Parts 4 Less'() {
    if (S.inv['part-p4l']) return say('Parts 4 Less', '"You\'ve already got it."');
    if (!S.flags.p4lReady) return noHelp('Parts 4 Less', '"Nothing here for you, love."');
    if (now() < S.flags.p4lReady) return noHelp('Parts 4 Less', '"Not come over yet. Try later."');
    say('Parts 4 Less', '"Here it is. £31.50."', [
      { label: 'Pay £31.50', run() {
        if (!spend(31.5)) { anger(10); return say('Parts 4 Less', declinedWords()); }
        S.inv['part-p4l'] = true;
        closeLead('p4l', 'ok', 'Bought a sensor at Parts 4 Less');
        lead('new-sensor', 'try-p4l', 'Try the new sensor on the bench', 'you', 'hopeful', 'bench');
        say('Parts 4 Less', 'It looks right. It looks… nearly right.');
      } },
      { label: 'Not now', run() {} }
    ]);
  },
  // Worn Out and Tired: a part-worn wheel when your car's on a flat (road.js); otherwise, tyres you don't need
  'Worn Out and Tired'() {
    if (wheelWanted()) return buyWheel(TYRE_SHOP);
    if (S.road) return noHelp(TYRE_SHOP, `"Not fitted it yet? We only fit here, mate. Get that wheel on it and bring the car in."\n\nThe car is on a flat on ${ROADSIDE}.`);   // you've got a wheel
    if (spareAt(TYRE_SHOP)) return;                                     // the flat spare: a new tyre on it (road.js)
    const tail = S.spare === 'good' ? 'For now.' : 'How\'s your spare? Nobody ever checks the spare."\n\n"It\'s in your boot. Have a look.';
    noHelp(TYRE_SHOP, `"Tyres? Your tyres are fine, mate. ${tail}"`);
  },
  'Scrap Yard'() {
    if (wheelWanted()) return buyWheel('Scrap Yard');                   // your car's on a flat: a wheel off a wreck
    if (spareAt('Scrap Yard')) return;                                  // the flat spare: one off a wreck (road.js)
    if (!findJob('new-sensor')) return say('Scrap Yard', '"Got all sorts. What are you after?"\n\nRows of dead cars. Any of them might be good for parts one day.', [{ label: 'Look round the yard', run: ACTIONS.yardcars }, { label: 'Not today', run() {} }]);
    noHelp('Scrap Yard', '"A Zafira automatic? Don\'t think I\'ve got one, mate. Have a look round if you like. Mind the dog."\n\nRows of dead cars. Any of them might be good for other parts one day.', [
      { label: 'Look round the yard', run: ACTIONS.yardcars },
      { label: 'Not today', run() {} }
    ]);
  },
  'Home'() { show('home'); }
};
// A shop counter with things for sale
function shopCounter(place, greeting) {
  const items = (PLACE_INFO[place].shop || []).map(id => ({
    label: ITEMS[id].none ? `${ITEMS[id].name}?` : `Buy ${ITEMS[id].name} (£${ITEMS[id].price.toFixed(2)})`,
    run() { buy(id, place); }
  }));
  say(place, greeting, items.concat([{ label: 'Nothing, thanks', run() {} }]));
}
// Buying something at a counter
function buy(id, place) {
  const item = ITEMS[id];
  if (item.none) { anger(5); return say(place, '"A 9? There\'s no such thing as a 9, mate."'); }
  if (!spend(item.price)) { anger(10); return say(place, declinedWords()); }
  S.inv[id] = true;
  if (id === 'extractor-cheap') closeLead('extractor', 'ok');
  if (id === 'extractor-good') closeLead('extractor2', 'ok');
  if (id === 'fuses') note('meaning', 'Bought fuses: all the wrong amps', 'x');
  say(place, `You buy: ${item.name}.`);
}

// =====================================================================
// WHEN YOU OPEN CERTAIN SCREENS
// =====================================================================
// Out from under the car, just after nut 3 dropped: you see it bounce away across the floor (once). Returns true if it did
function nutGetsAway() {
  if (!S.flags.n3lost || S.flags.nutEscaped) return false;             // not dropped, or already gone
  S.flags.nutEscaped = true;
  moment('nutEscape', 2200); sfx('drop');
  say('Nut 3', 'There it goes: out from under the car, bouncing across the floor… and gone. Somewhere.');
  return true;
}
const SCREEN_ENTER = {
  city() { S.spareOut = false; S.wheelOut = false; },                  // off in the car: whatever tyre you were carrying is in the boot
  boot() { GAUGE_T0 = performance.now(); },                            // the boot opens: the gauge's needle rides up from 0 (car.js)
  garage() {
    if (wifeHelping() && !DIALOG && !STILL) S.flags.wifeHelping = false;   // she helped earlier and went back in
    if (nutGetsAway()) return;                                          // the nut you just dropped: first, before anything else (Steve)
    if (isBedtime() && !isAsleep() && S.flags.wifeCalled !== nightOf()) return wifeComesIn();
    if (brotherArrives()) return;                                       // your brother, come to help (brother.js)
  },
  home() {
    const cameFrom = S.history[S.history.length - 1];                 // the screen he's just left
    if (cameFrom === 'garage' && wifeInGarage()) wifeFollowsOut();    // she came to fetch him: she follows him out
    const fresh = S.doorstep.filter(p => !p.seen);
    if (!fresh.length) return;
    fresh.forEach(p => { p.seen = true; });
    moment('van', 2600); sfx('van'); sfx('thud', 1.2);
  },
  underZoom() {
    // once you know what P0705 is (a book, someone who knows, or online), a look at the gearbox finds the sensor
    if (!S.flags.codes || S.flags.sensorJob) return;
    if (!leadExists('sensor')) return;                                // you don't know what you're looking for yet
    S.flags.sensorJob = true;
    closeLead('sensor', 'ok', 'Found the sensor on the gearbox');
    finishJob('meaning', 'Probably the gearbox sensor');
    job('sensor-off', 'Get the old sensor off', 'light');
    note('sensor-off', 'It\'s fixed into a box. 2 bolts and a nut hold the box on.', 'info');
  },
  room() {
    S.flags.beenIn = true;                                            // you've been in the house: the flat tyre can happen now (road.js)
    delete S.flags.wifeWalksIn;                                       // she's in ahead of you
    if (S.flags.drunkHome) return drunkCollapse();                     // home from the pub: he doesn't get far
    if (wifeWantsYouUp()) return wifeAtTheDoor();                      // late: she's up in her nightie and wants you in bed (Steve's painting)
    if (firstSightInHouse()) return;                                  // she's in, in her blue dress: Steve's painting, the first time
    wifeAtComputer();                                                 // a computer job on: she's at the computer, the first time (Steve's painting)
    shoutFromGarden();                                                // she's out the back: she shouts in to you (after the check above: mid-shout she counts as in the room)
  },
  garden() { firstSightInGarden(); },                                 // out there on her lounger: the still, the first time
  shelf() { handbookNotOnShelf(); },                                // looking for the handbook: not here
  pc() { pass(5); },
  phone() { for (const m of S.msgs) m.read = true; }
};

// =====================================================================
// ACTIONS (from the buttons under the picture and the dialogs)
// =====================================================================
const ACTIONS = {
  // ----- moving round -----
  go(target) { goTo(target); },
  keytry() { keyTry(); },                                               // the car door: try the key in the lock
  keygiveup() { keyStuck(); },
  blowhere() {},                                                        // the breath test's BLOW box: the press itself does the blowing
  dicedown() { takeDiceDown(); },
  unplug() { unplugReader(); },                                         // the driver's seat: the code reader out of the port                                       // the driver's seat: the dice off the mirror (extras.js)                                          // the car door: give up on the lock
  handbook() { if (S.inv.handbook) return openHandbook(); show('shelf'); },   // a lead: read it (or go and look for it)
  hbpage(d) { handbookPage(+d); },                                      // the handbook: turn a page
  hbclose() { show(S.hbFrom || 'garage'); },                            // put it down: back to the manuals shelf, or the garage
  batlead(side) { batteryLead(side); },
  glovebox() { sfx('click'); show('glovebox'); },                       // the driver's seat: open the glove box
  glove(k) {                                                            // look at a thing in it
    if (GLOVE_THINGS[+k][0] === 'Torch') return gloveTorch();           // the torch: take it to the garage shelf
    if (GLOVE_THINGS[+k][0] === 'Tyre pressure gauge') return gloveGauge();   // the gauge: likewise
    lookAtThing(GLOVE_THINGS, k);
  },
  gloveshut() { sfx('click'); show('dash'); },                          // shut it, back in the driver's seat                                 // under the bonnet: a battery lead off, or back on
  // the shopkeeper: you go up to the counter (a close-up of him), then he talks
  talk() {
    const queueing = S.place === 'Post Office' && !postFirst();       // at the back of the post office queue: you shout from there
    if (hasCounter(S.place) && !queueing) S.counter = S.place;        // up to the counter
    talk(S.place);
  },
  counteroff() { S.counter = null; },                                  // step back from the counter, into the shop
  // a regular at the bar: their advice, round and round
  dad() { dadTalk(); },                                                 // Mum & Dad's: Dad under the bonnet with you (interiors.js)
  punter(k) {
    const p = PUNTERS[+k];
    if (+k === 0 && sensorFound('Old Ron, at the pub', 'sure')) {        // Old Ron, once you've the codes: he actually knows
      pass(10); pubLate();
      SPEAKER = punterHead(0);
      return say(p.name, '"P0705? That\'s your selector sensor, son. Little box on the side of the gearbox. Had the same on a Cavalier."\n\nHe goes back to his pint as if nothing happened.');
    }
    S.punterTalks = S.punterTalks || [0, 0];
    const line = p.lines[S.punterTalks[+k]++ % p.lines.length];
    pass(10); pubLate();
    SPEAKER = punterHead(+k);
    say(p.name, line);
  },
  // the phone's torch: on (so you can see under things) or off; then put the phone away
  // a spare headlight off the garage shelf: fit it on the side it's for, if that one's smashed
  fitlight() {
    const have = spareLamps();
    if (brokeOpen('headlight') && have.left > 0) return fitLamp('left');
    if (brokeOpen('headlight2') && have.right > 0) return fitLamp('right');
    const need = brokeOpen('headlight') ? 'left' : 'right';
    return wrongLamp(need);
  },
  // tap a headlight under the bonnet: smashed and you've a spare for that side, it goes in
  lamp(side) {
    const id = side === 'left' ? 'headlight' : 'headlight2', have = spareLamps(), other = side === 'left' ? 'right' : 'left';
    if (!brokeOpen(id)) return say(`The ${side} headlight`, 'Whole. For now.');
    if (have[side] > 0) return fitLamp(side);
    if (have[other] > 0) return wrongLamp(side);
    say(`The ${side} headlight`, `Smashed. You need a new ${side} one: a parts shop, Zamanon or Thee Bay online, or one off a wreck at the Scrap Yard.`);
  },
  nbclose() { back(); },
  menuclose() { back(); },
  fruit() { fruitOffer(); },                                            // the fruit machine in the pub                                              // put the café menu down: back in the café
  sparefetch() { fetchSpare(); },                                        // at the tyre shop: the flat spare out of the boot (road.js)
  wifecar() {                                                           // her car: only when yours is stuck (then it's straight into town)
    if (inWifesCar()) return goTo('city');
    wifeWindsYouUp();
    SPEAKER = houseVoice();                                            // shouted out of the house (Steve)
    if (S.flags.herCarStays) return say('The wife', HER_CAR_BUS);     // the morning after the pub: yours is still there
    say('The wife', '"That\'s my car, Husband. I need it. Use your own."');
  },                                                // the notebook: put it away
  nbpage(d) { S.nbPage = (S.nbPage || 0) + +d; sfx('click'); },          // leaf through the notebook
  phoneaway() { back(); },                                              // tap off the phone: put it away
  phonetorch() {
    sfx('click');                                                      // broken: the phone stays open (Steve)
    say('Your phone', 'The torch is broken. It has been since you dropped the phone in the engine bay.\n\nYou need a proper torch.');
  },
  msgdel(i) { S.msgs.splice(+i, 1); },                                   // delete a message or a missed call
  // your wife: she wants the car scrapped; every third time, something useful
  wife() {
    if (soakedAtHome() && !isAsleep() && (S.screen === 'room' || S.screen === 'garden')) {   // home soaked: she wants to know why (road.js)
      if (S.screen === 'room' && wifeSunbathing()) return render();   // (she's out in the garden)
      return tellWife();
    }
    if (isAsleep()) return say('The wife', 'Zzzz… She\'s fast asleep. Best not.');   // in bed: she doesn't wake
    if (S.screen === 'room' && wifeSunbathing()) return render();     // she's out in the garden: nobody in here to talk to
    const herHead = wifeHead();                                        // where she is now (before the time passes)
    pass(5);
    SPEAKER = herHead;                                                 // in person: a speech bubble from her
    if (S.screen === 'garden') return say('The wife', gardenLine());   // on her lounger: she doesn't look up
    say('The wife', wifeLine());
  },
  // through the back door into the garden, and back in
  garden() { S.spot.garden = SPOT_HOME.garden.slice(); show('garden'); },
  backin() { S.spot.room = [38, 12]; show('room'); },
  // the watch (bottom left, on every screen): wait an hour, wherever you are; if you're stuck, a hunch comes to you
  wait() {
    anger(5);                                                           // waiting about: it winds you up
    pass(60);
    if (S.screen === 'place' && S.place === 'Post Office' && S.inside && !postFirst()) {   // in the queue: it doesn't move
      return say('The queue', `It's ${hhmm(S.mins)}. The queue hasn't moved. The man at the front is posting forty parcels to Peru, one at a time.\n\nTip: be standing outside before it opens at 9:00. Good luck with the traffic.`);
    }
    const where = S.screen === 'place' && !S.inside ? ' on the pavement' : '';
    const stuck = giveHunch();                                         // stuck on a job with no leads: a hunch
    const hunch = stuck ? '\n\nThen a hunch: it\'s in the notebook.' : '';
    say('You wait', `An hour goes by${where}. It's ${hhmm(S.mins)}.${hunch}`);
  },
  // outside the post office at night: sleep in the car, and wake at 5:45 first in the queue
  carsleep() {
    if (!poCanSleep()) return;
    const toWake = (PO_WAKE - S.mins + 1440) % 1440;                     // minutes until 5:45 (tomorrow, or later tonight)
    pass(toWake);                                                       // overnight, you're first in the queue (poStayedOvernight)
    if (!poInQueue()) S.po = { day: S.day, arrived: 0 };                // slept here after midnight: still here before anyone
    S.spot.outside = poSlot(0);                                         // by the door
    anger(5);                                                           // a terrible night's sleep
    textMsg('The wife', 'Where ARE you?? Are you asleep in the car outside the POST OFFICE??');
    moment('night', 3200);                                              // dark, black, then the morning (the message waits for it)
    say('5:45 am', "You wake with a stiff neck and the handbrake in your ribs. Your breath has fogged up every window.\n\nNobody else here yet. You're first in the queue!\n\nIt opens at 9. Tap the watch to wait.");
  },
  // look at another part of town on the map (centre it on that block)
  cam(arg) {
    const [bi, bj] = arg.split(',').map(Number);
    const cx = bi * BLOCK + STREET + 35, cy = bj * BLOCK + STREET + 35;
    S.cam.ox = 291 - (cx - cy);                                         // the middle of the town map (582 x 328)
    S.cam.oy = 172 - (cx + cy) / 2;
  },
  // ----- home -----
  tea() {
    pass(10); moment('tea', 1400); stillAfter('tea'); sfx('pour');
    if (!comforted()) return say('A cup of tea', 'You make a tea. You look at it.\n\nTea? TEA? Sod the tea. You pour it down the sink.\n\nYou need a pint.');   // past tea now: the pub
    anger(-15);                                                        // it helps
    say('A cup of tea', (S.mins % 3) ? 'You make a tea. You calm down a bit.' : 'You make a tea. It goes cold before you drink it.');
  },
  bed() {
    if (!alarmOffered()) return goToBed();
    say('Bed', 'There\'s that fine to pay, and that queue.', [
      { label: 'Set the alarm for 5 am', run() { goToBed(ALARM); } },
      { label: 'Just go to sleep', run() { goToBed(); } },
      { label: 'Not yet', run() {} }
    ]);
  },
  parcel() {
    const p = S.doorstep.shift();
    if (!p) return say('The doorstep', 'Nothing there.');
    sfx('pop');
    openParcel(p.item);
  },
  // ----- garage -----
  // ----- finding nut 3: a torch to look under things, then a stick to hook it out -----
  // look under something in the garage (any time); while nut 3 is lost, it's a hunt for it
  search(where) {
    pass(10);
    S.under = where;
    show('lookunder');                                                  // down on the floor, looking under it
    const hunting = S.flags.n3lost && !S.flags.n3found;                // is nut 3 lost somewhere down here?
    if (!S.flags.torchLit) {                                          // no light: black (the phone's torch is broken)
      if (hunting) lead('nut3', 'torch', 'A torch: there was one in the toolbox', 'you', 'fairly sure', 'toolbox');
      frustrated();
      return say('Under ' + where, 'Pitch black under there. You need a torch. The one on your phone is broken.');
    }
    if (hunting) { closeLead('search', 'ok'); anger(3); }
    BEAM = { x: BEAM_START.x, y: BEAM_START.y };                       // the torch starts pointing down by your hand
    UNDER_SEEN = {};
    const spider = !S.flags.spiderSeen || Math.random() < SPIDER_CHANCE;   // the first time, always; then now and then
    UNDER_SPIDER = spider ? { x: 250 + Math.random() * 180, y: 172 + Math.random() * 50 } : null;   // a spider somewhere in the dark
    render();
    if (SCREWS_SPILL && where === 'the workbench' && !S.flags.screwsSpilt) {   // (saved for later: off for now)
      S.flags.screwsSpilt = true; anger(10); moment('screws', 1500); sfx('screws');
      return say('Under the workbench', 'You lean on the bench to look underneath and knock a box of hundreds of screws off it. They go everywhere.');
    }
  },
  // tap a thing on the floor: what it is, if the beam's on it
  underlook(n) {
    const where = S.under || 'the tool chest';
    const finds = (UNDER_FINDS[where] || []).filter(([, , k]) => k !== 'nut' || (S.flags.n3lost && !S.flags.n3found));
    const f = finds[+n];
    if (!f) return;
    if (!haveLight()) return say('Under ' + where, 'Pitch black under there. You need a light.');
    if (!inTorchLight(f[0], f[1])) return say('Under ' + where, 'Too dark to see what that is. Point the torch at it.');
    if (f[2] === 'nut') return nutSpotted();
    say('Under ' + where, UNDER_LINES[f[2]] || 'Nothing much.');
  },
  hooknut() { fishStart(); show('fish'); },                             // with the stick: hook the nut out
  takeTorch() {
    if (S.inv.torch) return say('The torch', 'You\'ve got it.');
    S.inv.torch = true; sfx('click');
    closeLead('torch', 'ok');
    lead('nut3', 'batteries', 'AA batteries for the torch: the Pound Shop sells them', 'you', 'sure', 'place:Pound Shop');   // (no kitchen drawer full of batteries: Steve)
    say('The torch', 'You click it on. Nothing. You shake it. Nothing. Flat batteries.');
  },
  hedge() {
    say('The hedge', 'A privet hedge. Neatly trimmed. Nothing on it but leaves.');   // just to look at: no stick off it (Steve); the golf club in the parts box is the stick
  },
  giveup() { anger(10); show('garage'); },
  // ----- the Scrap Yard: out to the cars, and back in to the office -----
  yardcars() { S.counter = null; S.spot.yard = [100, 150]; sfx('door'); show('yard'); },
  yardoffice() { S.inside = true; S.spot.place = [14, 32]; sfx('door'); show('place'); },
  // ----- in a shop -----
  enter() {
    const shut = closedReason(S.place);
    if (shut) {
      sfx('door'); anger(WASTED_TRIP);                                 // shut
      const gate = (PLACE_INFO[S.place] || {}).byAppointment ? yardGate() : '';   // by appointment: the number goes in your phone
      return say(S.place, shut + gate);
    }
    // the post office: in the queue outside before it opened? in you go, and there's no queue
    if (S.place === 'Post Office' && poInQueue()) S.flags.poFirst = S.day;
    if (S.place === 'Post Office' && !postFirst()) poTooLate();          // the queue's all inside: too late
    S.inside = true; S.spot.place = S.place === 'Post Office' ? (postFirst() ? [104, 76] : [118, 146]) : [105, 140]; sfx('bell');
    if (placeStyle(S.place) === 'pub') pubCallLater();                  // the pub: the wife will ring
    yardIn();                                                           // the yard: in, in your slot
  },
  leave() {
    S.flags.pubSat = false;                                             // off your bar stool
    S.counter = null;                                                   // and away from the counter
    const unpaid = basketHere().length;
    S.basket = (S.basket || []).filter(b => b.place !== S.place);     // you can't walk out with it
    S.inside = false; S.spot.outside = [162, 52]; sfx('bell');
    if (unpaid) say('The basket', 'You leave the basket by the door. You haven\'t paid for it.');
  },
  browse() { pass(5); say('The stock', BROWSE[placeStyle(S.place)]); },
  posters() { const [a, b] = POSTERS[placeStyle(S.place)] || ['', '']; pass(2); say('The posters', `"${a}" (${b}). And one that just says SALE. It's from 2017.`); },
  // ----- the scrap yard: look at each wreck -----
  wreck(n) {
    const i = +n;
    pass(10);
    S.flags['wreck' + i] = true;
    if (i === 4) { anger(10); sfx('sad'); } else { anger(3); sfx('clink'); }
    const seen = WRECKS.slice(0, MAYBE_YOURS).filter((w, k) => S.flags['wreck' + k]).length;   // only the six that might be yours count
    const allSeen = i < MAYBE_YOURS && seen === MAYBE_YOURS;
    if (allSeen) closeLead('breakers', 'x', 'Scrap Yard: six Zafiras (nearly), not one sensor');
    const text = WRECKS[i][4] + (allSeen ? '\n\nThat\'s all six that might have been yours.' : '');
    const side = needHeadlight();                                     // which headlight you still need (if any)
    if (i === 2 && side) {                                            // a Zafira just like yours: its headlights are fine
      return say('A wreck', text + `\n\nIts ${side} headlight is perfect, though.`, [
        { label: 'Take its headlight (£10 to the man)', run() { if (!spend(10)) return noHelp('The yard', '"Cash only, mate." You haven\'t got it.'); gotHeadlight(); sfx('ratchet'); say('The headlight', 'Ten minutes with a screwdriver and it\'s yours. A bit scratched.'); } },
        { label: 'Leave it', run() {} }
      ]);
    }
    if (i === 0 && yardSensorOffer(text)) return;                     // the 1999 Zafira: its sensor's still in (sensors.js)
    say('A wreck', text);
  },
  // ----- the dashboard: tap the key to turn it one click -----
  rev() { if (!S.flags.running) return; engineRev(); moment('rev', 1600); },
  // parp! (the horn works with the key off, like a real car; not with a battery lead off)
  horn() {
    if (!carPowered()) { sfx('click'); return say('The horn', 'Nothing. Not a squeak.'); }   // no power
    sfx('hornnear'); moment('horn', 500);
  },
  turnkey() {
    if (S.flags.running) {                                               // running: switch it all off
      S.flags.running = false;
      S.key = 0;
      radioState().on = false;                                           // the key off turns the radio off too
      sfx('click');
      return;
    }
    ACTIONS.key(String(S.key + 1));
  },
  // the accelerator: revs the engine if it's running; otherwise the pedal just goes down
  pedal() {
    if (S.flags.running) return ACTIONS.rev();
    sfx('click');
    moment('pedal', 400);
  },
  // the hatch under the steering wheel: open it; then the port behind it takes a code reader
  hatch() {
    if (!S.flags.hatch) {                                                // shut: pop it open
      S.flags.hatch = true;
      sfx('click');
      return say('Under the steering wheel', 'You pop the little hatch off. Behind it: a flat socket with 16 pins. The diagnostic port.');
    }
    if (S.flags.readerIn || ownedPlugs().length) return show('port');   // a reader in, or one or two to try: close up on the port (the same as the button)
    S.flags.hatch = false;                                               // nothing to plug in: put the hatch back
    sfx('click');
  },
  // the button under the picture: open the hatch and close up on the port
  port() {
    S.flags.hatch = true;
    show('port');
  },
  portback() { show('dash'); },                                          // back to the driver's seat
  // try a reader's plug in the port: it goes up to the port; then it fits, or it doesn't
  tryplug(id) {
    if (!S.inv[id] || ANIM) return;                                      // not yours, or one already on its way up
    if (S.flags.readerIn) return;                                        // the port's taken
    const slot = PLUGS.find(([pid]) => pid === id);                      // where it lies
    const fits = id === PLUG_IN;                                         // only the used one from Thee Bay is the right shape
    PLUG_TRY = { id, x: slot[2], fits };
    sfx('click');
    moment('plugtry', 900);
    ANIM.then = () => { PLUG_TRY = null; plugTried(id); };              // when it's been tried: what happened
  },
  // the panel under the dashboard: unscrew it, and the ECU is behind it
  ecu() {
    sfx('click');
    show('ecu');
    if (S.flags.ecuSeen) return;
    S.flags.ecuSeen = true;                                              // the first time: the screws take a while
    pass(5);
    say('The panel under the dash', "Four screws. You undo them and the panel drops into the footwell.\n\nBehind it: a silver box covered in stickers. The ECU, the car's computer.");
  },
  ecuthing(k) { lookAtThing(ECU_THINGS, k); },                         // look at a thing behind the panel
  ecushut() { sfx('click'); show('dash'); },                             // screw the panel back on, back in the seat
  // the radio's three buttons: dir -1 = ◀, 0 = the middle one, 1 = ▶
  radio(dir) {
    if (!carPowered()) return say('Radio', 'Nothing. Not even the clock. No power.');
    if (S.key < 1) return say('Radio', 'Nothing. The radio needs the key at I.');
    const R = radioState();
    const d = +dir;
    sfx('click');
    if (!R.unlocked) {                                                   // locked: put the code in
      radioJob();                                                        // a job in the notebook: get the radio working
      if (d !== 0) { R.pos = (R.pos + d + 4) % 4; return; }              // ◀ ▶ pick a place
      const now = R.digits[R.pos];
      R.digits[R.pos] = now === null ? 0 : (now + 1) % 10;               // the middle one turns it 0, 1 … 9, 0
      if (R.digits.join('') === RADIO_CODE) {                            // the right code: it unlocks, and it's written down
        R.unlocked = true;
        sfx('beep');
        radioCodeNoted('it worked');
        finishJob('radio', 'Radio unlocked with 1234');
      }
      return;
    }
    if (d === 0) { R.on = !R.on; return; }                               // unlocked: the middle one turns it on or off
    if (R.on) R.station = (R.station + d + STATIONS.length) % STATIONS.length;   // on: ◀ ▶ change the station
  },
  // ----- the toolbox -----
  drawer(n) {
    const d = +n;
    const closing = S.drawer === d;
    DRAWER_MOVE = { d, opening: !closing };                       // the moment slides it out or back in
    S.drawer = closing ? 0 : d;
    sfx('drawer');
    moment('drawer', 320);
  },
  find10() {
    pass(10); anger(5); sfx('clink'); sfx('clink', 0.3);
    closeLead('ten-drawer', 'x', 'No 10 mm socket. A 10-shaped gap');
    if (haveTen()) return say('The 10 mm', "Still a 10-shaped gap. The new set's on the garage shelf.");
    say('The 10 mm', "It's not there. It's never there. There's a 10-shaped gap in the foam.");
  },
  findspanner() {
    pass(15); anger(5); sfx('screws');
    closeLead('ten-spanner', 'x', 'No 10 mm spanner either');
    if (haveTen()) return say('The 10 mm spanner', "Still no 10 in here. The new set's on the garage shelf.");
    say('The 10 mm spanner', '4, 5, 6, 7, 8, 9… 11. There\'s a gap. There\'s always a gap. There\'s never a 10.');
  },
  meter() { testMeter(); },
  // ----- dashboard -----
  key(pos) {
    S.key = +pos;
    S.flags.running = false;
    if (S.key === 0) radioState().on = false;                            // the key off turns the radio off
    if (S.key === 3 && !carPowered()) {                                  // no power: the starter doesn't even click
      S.key = 2;
      sfx('click');
      return say('Start it', 'Nothing. No lights, no starter, no nothing.');
    }
    if (S.key === 3) {
      S.key = 2;
      S.flags.running = true;
      const wereGone = !!S.flags.codesGone;                              // you'd cleared them: starting it brings them back (Steve, v146)
      S.flags.codesGone = false;
      moment('start', 1800); sfx('start');
      if (S.flags.fitted) {                                              // the red light goes off: the end of branch 1 plays out (Steve)
        sfx('fanfare', 0.9);
        endingStarts();                                                  // the light's off from now: 3 seconds of it, then YESSS!
        return render();
      }
      if (wereGone) anger(5);                                            // so close
      return say('Start it', wereGone ? 'It starts. The red light stays off… for two seconds. Then it comes back on.\n\nThe codes are back too.' : 'It starts. The red light stays on.');
    }
    render();
  },
  // the right reader, plugged into the port: it needs power and the key at II to read the codes
  plug() {
    S.flags.hatch = true;                                                // the port is behind the hatch: open it
    if (!carPowered()) return say('Code reader', 'It fits! Click. But nothing: there\'s no power anywhere in the car.');
    if (S.key < 2) return say('Code reader', 'It fits! Click. But the screen stays blank: the key needs to be at II for the reader to wake up.');
    pass(10);
    sfx('beep');
    S.flags.readerIn = true;
    closeLead('plug-in', 'ok');
    readCodes('own reader');
  },
  clear() {
    if (!S.flags.codes || S.flags.codesGone) return;
    pass(5);
    S.flags.codesCleared = true;
    S.flags.codesGone = true;                                            // no codes and no red light, till you start the car again (Steve, v146)
    moment('clear', 1500); sfx('beep');
    say('Clear the codes', '"Codes cleared." The reader says no codes, and the red light goes out.\n\nYou sit there looking at it. Off. Actually off.');
  },
  // ----- under the car: the gearbox -----
  bolt1() {
    if (!haveTen()) return whatSize('b1');
    pass(10); S.flags.b1 = true; moment('bolt1Out', 1200); sfx('ratchet'); sfx('clink', 0.9); note('sensor-off', 'Bolt 1 out', 'ok'); say('Bolt 1', 'It comes out. Just like that. Suspicious.');
  },
  // tap bolt 2: the first time, the 10 mm (socket or spanner); once it's rounded off, try whatever you've got
  boltmenu() {
    if (!S.flags.b2round) return ACTIONS.bolt2();
    const opts = [{ label: `The 10 mm ${tenTool()}`, run: ACTIONS.bolt2 }];
    if (S.inv['extractor-cheap']) opts.push({ label: 'The cheap extractor', run() { ACTIONS.extract('cheap'); } });
    if (S.inv['extractor-good']) opts.push({ label: 'The proper extractor', run() { ACTIONS.extract('good'); } });
    opts.push({ label: 'Leave it', run() {} });
    say('Bolt 2', 'Rounded off. What do you try on it?', opts);
  },
  bolt2() {
    if (!haveTen()) return whatSize('b2');
    pass(10);
    if (S.flags.b2round) { anger(5); moment('boltSpin', 1200); sfx('slip'); sfx('slip', 0.5); return say('Bolt 2', `The ${tenTool()} just spins round and round on it. It's rounded off.`); }
    S.flags.b2round = true;
    anger(15);
    moment('boltRound', 1200); sfx('ratchet'); sfx('slip', 0.65);
    job('bolt2', 'Get the rounded bolt out', 'sensor-off');
    lead('bolt2', 'extractor', 'Buy a bolt extractor', 'you', 'sure', 'place:Tool Shop');
    say('Bolt 2', `The ${tenTool()} slips. The bolt head is rounded off. Brilliant.`);
  },
  nut3() {
    if (!haveTen()) return whatSize('n3');
    pass(10);
    S.flags.n3lost = true;
    anger(10);
    moment('nutDrop', 1700); sfx('drop');
    stillAfter('nut');                                                // once it's bounced off the screen: Steve's painting of it (stills/nut.webp, from nut4.png); then on under the car
    job('nut3', 'Find nut 3', 'sensor-off');
    lead('nut3', 'search', 'Search the garage floor', 'you', 'hopeful', 'garage');
    say('Nut 3', 'It comes off, drops, bounces off your face… and bounces out from under the car. You hear it skitter across the garage floor. Then nothing.');
  },
  extract(kind) {
    pass(20);
    const good = kind ? kind === 'good' : !!S.inv['extractor-good'];   // which one you used (the proper one if you don't say)
    if (good) {
      S.flags.b2 = true;
      moment('extractOk', 1400); sfx('creak'); sfx('pop', 1.0);
      finishJob('bolt2', 'The proper extractor got it out');
      return say('Bolt 2', 'The proper extractor bites… and the bolt turns. It\'s out!');
    }
    delete S.inv['extractor-cheap']; junkIt('extractor-cheap');   // what's left of it goes in the parts box
    anger(20);
    moment('extractSnap', 1300); sfx('creak'); sfx('snap', 0.75);
    note('bolt2', 'The cheap extractor snapped off inside the bolt', 'x');
    lead('bolt2', 'extractor2', 'A better extractor from the Hardware Shop', 'the man at the Tool Shop (who sold you the first)', 'very sure', 'place:Hardware Shop');
    say('Bolt 2', 'The cheap extractor snaps. Half of it is now stuck in the bolt as well.');
  },
  wiring() { pass(15); closeLead('loom', 'x', 'The wiring looks fine (as far as you can tell)'); say('The wiring', 'You follow the wires. They look fine. As far as you can tell.'); },
  // take the box off the car: the sensor is fixed into it, so the whole box comes off, sensor and all
  pull() {
    const stillHeld = !(S.flags.b1 && S.flags.b2 && S.flags.n3lost);
    if (stillHeld) frustrated();
    if (stillHeld) return say('Take the box off', 'It won\'t budge. Something\'s still holding it.');
    pass(10);
    S.flags.boxOff = true;                                             // the box is on the workbench now, the old sensor still in it
    moment('sensorPull', 1100); sfx('pop', 0.15);
    finishJob('sensor-off', 'The box is off, with the old sensor still in it');
    job('sensor-out', 'Get the old sensor out of the box', 'light');   // the next job: on the workbench
    note('sensor-out', '4 screws hold the sensor in the box.', 'info');
    lead('sensor-out', 'box-bench', 'Unscrew it on the workbench', 'you', 'sure', 'bench');
    say('The box', 'You pull, and the sensor won\'t come out on its own: it\'s fixed into a box. With a twist and a heave, the whole box comes off, sensor and all.\n\nOff to the workbench with it.');
  },
  fit() {
    if (!S.flags.fits) return say('Fit it', S.flags.boxOff ? 'The box is on the workbench, and there\'s no sensor in it that fits yet.' : 'You haven\'t got one that fits yet.');
    if (!S.flags.n3found) return say('Fit it', 'Two bolts… and nut 3 is still lost.');
    if (S.flags.sheared && !S.flags.stubOut) return say('Fit it', 'Not with the snapped screw\'s stub still in the box: the sensor\'s only held by three. Get the stub out first: pliers, from the drawers.');
    if (S.flags.sheared && !S.flags.screw3) return say('Fit it', 'The sensor\'s only held by three screws. Find a fourth that matches: the screw jar on the garage shelf.');
    if (S.flags.boxUp) return;                                         // it's up there already
    pass(10);
    S.flags.boxUp = true;                                              // held in its mount: the two bolts and the nut to do up again
    S.flags.redone = [];
    moment('sensorFit', 1300); sfx('clink', 0.8);
    say('Fit it', 'You heave the box back up into its mount and hold it there with your knee.\n\nNow the two bolts and the nut. All three.');
  },
  // do one of the three back up (b1, b2 or n3); all three done, and it's fitted (Steve)
  redo(which) {
    const done = S.flags.redone || [];
    if (!S.flags.boxUp || S.flags.fitted || done.includes(which)) return;
    if (!haveTen()) return needTen('It\'s a 10');
    pass(10);
    REDO_NOW = which;
    S.flags.redone = done.concat(which);
    moment('boltBack', 1300); sfx('ratchet'); sfx('ratchet', 0.5); sfx('clink', 1.1);
    const left = Object.keys(REDO).length - S.flags.redone.length;
    if (left) return say(REDO[which].name, REDO[which].says + (left === 1 ? '\n\nOne to go.' : '\n\nTwo to go.'));
    S.flags.fitted = true;
    closeLead('fit', 'ok', 'New sensor fitted and plugged in');
    lead('light', 'test', 'Start the car and see', 'you', 'hopeful', 'dash');
    say(REDO[which].name, REDO[which].says + '\n\nThat\'s all three. Plug the connector in (gently: the tab). Done.\n\nNow the moment of truth: start it.');
  },
  // ----- under the bonnet -----
  fuses() {
    pass(10);
    sfx('click'); sfx('click', 0.3);
    if (!S.flags.knowF23) {                                         // which one is it? the lid says see the manual; the manual's not much help
      lead('meaning', 'fusebook', 'Note 7: the owner\'s handbook', 'the fuse box lid', 'sure', 'act:handbook');
      return say('The fuses', 'Thirty fuses. Which one is the gearbox? The lid says F23 "Instr. (see note 7)". Note 7 says "see owner\'s manual".');
    }
    if (!S.flags.f23Checked) {                                      // F23 first: it looks fine, but you can't tell by looking
      S.flags.f23Checked = true;
      closeLead('checkf23', 'x', 'Fuse F23 looks fine');
      if (meterFound()) lead('meaning', 'meter', 'Test every fuse with the multimeter (garage shelf)', 'you', 'sure', 'stores');   // found already: it's on the shelf
      else lead('meaning', 'meter', 'Test every fuse with the multimeter (toolbox, drawer 5)', 'you', 'sure', 'toolbox');
      if (S.flags.meterFlat) meterBatteryJob();                     // you already know its battery's flat
      return say('Fuse F23', 'You pull F23 and hold it up to the light. It looks fine.\n\nBut you can\'t always tell by looking. The only way to be sure: test every fuse with a multimeter. There\'s one in the toolbox.');
    }
    if (S.flags.fusesTested) return say('The fuses', 'You\'ve tested all thirty. All fine, except the cigarette lighter.');
    if (!S.flags.meterOK) {                                         // nothing to test them with yet
      if (S.flags.meterFlat) return say('The fuses', 'Thirty fuses, and nothing to test them with. The multimeter on the garage shelf has a flat battery.');
      return say('The fuses', 'Thirty fuses. You need the multimeter from the toolbox to test them.');
    }
    testAllFuses();
  },
  look(what) { pass(5); if (what === 'Spare wheel') findFlatSpare(); say(what, (what === 'Spare wheel' ? spareLook() : LOOKS[what]) || 'Looks fine. Probably.'); },   // the spare: as it is now (road.js)
  // ----- the workbench -----
  // a screw holding the old sensor in the box: the first two come out; the last one always shears off
  screw(n) {
    const f = S.flags;
    f.screws = f.screws || [];                                         // the screws out so far (of 4)
    if (f.screws.includes(+n)) return;                                 // already out
    pass(5);
    f.screws.push(+n);
    const back = +n === 4 ? 'The one at the back, behind the sensor. You can\'t see it: you find it with the screwdriver by feel.\n\n' : '';
    if (f.screws.length < SENSOR_SCREWS) {                             // not the last one: out it comes
      moment('screwOut', 900); sfx('ratchet');
      note('sensor-out', `Screw ${n} out`, 'ok');
      return say(`Screw ${n}`, back + ['It comes out. Nice and easy.', 'That one too. This is going well.', 'And that one. Suspiciously well.'][f.screws.length - 1]);
    }
    f.sheared = +n;                                                    // the last one: the head snaps off, the stub stays in the box
    anger(15);
    moment('screwShear', 1100); sfx('creak'); sfx('snap', 0.6);
    stillAfter('snap');                                                // the screw head flying off
    note('sensor-out', `Screw ${n} sheared off: its stub is stuck in the box`, 'x');
    job('stub', 'Get the snapped screw\'s stub out of the box', null);   // it'll have to come out before the box goes back on
    lead('stub', 'stub-pliers', 'Grip the stub with pliers: there are some in the tool chest drawers', 'you', 'sure', 'bench');
    say(`Screw ${n}`, (+n === 4 ? 'The one at the back, behind the sensor. You can\'t see it: you find it by feel. ' : '') + 'It turns… stiffer… stiffer… SNAP. The head shears clean off. The rest of the screw is stuck in the box.');
  },
  // the snapped screw's stub: the pliers from the drawers get it out (Steve); the extractors don't:
  // the cheap one snaps (as on bolt 2), the proper one is too big for a screw this small and just spins
  // tap the snapped screw: try what you've got on it
  stubmenu() {
    const opts = [{ label: 'The screwdriver', run() { anger(3); say('The snapped screw', 'There\'s nothing for a screwdriver to grip: the head\'s gone. Something that grips, then.'); } }];
    opts.push({ label: 'The pliers (from the drawers)', run() { ACTIONS.stubout('pliers'); } });   // always there: they're in the tool chest
    if (S.inv['extractor-cheap']) opts.push({ label: 'The cheap extractor', run() { ACTIONS.stubout('cheap'); } });
    if (S.inv['extractor-good']) opts.push({ label: 'The proper extractor', run() { ACTIONS.stubout('good'); } });
    opts.push({ label: 'Leave it', run() {} });
    say('The snapped screw', 'Its stub is stuck in the box. What do you try on it?', opts);
  },
  stubout(kind) {
    pass(10);
    // The pliers: grip what's left of it and twist it out
    if (kind === 'pliers') {
      S.flags.stubOut = true;                                           // the hole's clear
      moment('stubPliers', 1400); sfx('creak'); sfx('pop', 1.1);       // the jaws on the stub, a slow twist, and out it comes
      finishJob('stub', 'The pliers got the stub out');
      closeLead('stub-pliers', 'ok');
      screwJob();                                                       // now the hole needs a screw (screws.js)
      const andBit = S.flags.stubBit ? ', bit of snapped extractor and all' : '';   // (the cheap extractor's broken end comes out with it)
      return say('The stub', `Grip what's left of it in the pliers, a slow twist anticlockwise… and the stub winds out${andBit}. A clean hole.\n\nNow it needs a screw that matches. There's a jar of them on the garage shelf.`);
    }
    // The proper extractor: too big for a screw this small, so it just spins
    if (kind === 'good') {
      anger(5);
      STUB_SNAP = false;                                                // (the bit turns, and the stub stays put)
      moment('stubExtract', 1300); sfx('creak');
      note('stub', 'The proper extractor\'s too big for the stub: it just spins', 'x');
      return say('The stub', 'The proper extractor\'s made for bolts. On a screw this small it just spins, polishing the stub nicely. It doesn\'t budge.');
    }
    // The cheap extractor: it snaps, as on bolt 2
    delete S.inv['extractor-cheap']; junkIt('extractor-cheap');   // what's left of it goes in the parts box
    anger(15);
    S.flags.stubBit = true;                                            // a bit of it's stuck in the stub now
    STUB_SNAP = true;
    moment('stubExtract', 1300); sfx('creak'); sfx('snap', 0.8);      // it twists… and snaps
    ANIM.then = () => { STUB_SNAP = false; };
    note('stub', 'The cheap extractor snapped off in the stub', 'x');
    say('The stub', 'The cheap extractor twists… and snaps. Now there\'s a bit of extractor in the stub as well.');
  },
  // lift the old sensor out of the box (once all three screws are out, or snapped)
  boxout() {
    if ((S.flags.screws || []).length < SENSOR_SCREWS) return say('The old sensor', 'It won\'t come out. There are still screws holding it in.');
    pass(5);
    S.flags.sensorOut = true;                                          // the box is empty: parts can be tried in its hole
    S.inv['old-sensor'] = true;
    moment('benchLift', 1000); sfx('pop', 0.3);
    closeLead('box-bench', 'ok');
    finishJob('sensor-out', 'The old sensor is out of the box');
    job('new-sensor', 'Find a sensor that fits', 'light');
    note('new-sensor', 'Part number on the old one: 55 352 10? (the last digit is worn off)', 'info');
    lead('new-sensor', 'mega-sensor', 'Zamanon: "fits all models*"', 'Zamanon', 'very sure', 'app:MegaMart');
    lead('new-sensor', 'motor-factors', 'A proper parts shop', 'the forum', 'fairly sure', 'place:Halfords Car Parts');
    lead('new-sensor', 'breakers', 'The Scrap Yard has a Zafira', 'Gaz', 'maybe', 'place:Scrap Yard');
    lead('new-sensor', 'ebuy-lot', 'Thee Bay: a job lot of sensors', 'you', 'hopeful', 'app:eBuy');
    lead('new-sensor', 'csd', 'Car Spares Direct', 'you', 'maybe', 'place:Car Spares Direct');
    say('The old sensor', 'With that screw head gone, nothing\'s holding it. It lifts straight out of the box, leaving a hole where it was.\n\nNow you need one that fits.');
  },
  // try a sensor in the box's hole: lined up and pushed in, in one go
  pick(id) {
    const b = S.bench;
    if (sensorScrewedIn()) return say('The workbench', `The ${sensorName(S.flags.fittedPart)} is in, and all four screws hold it. You're not trying anything else in there now.`);   // screwed in (Steve)
    if (b && b.state === 'stuck') return say('The workbench', 'The other one\'s stuck in the hole. Pull it out first.');
    if (b && b.state === 'in' && b.part === 'old-sensor') return say('The workbench', 'The old one\'s back in the hole. Pull it out first.');
    const rotated = id === 'part-p4l' ? !!S.flags.linedUp : true;       // the Parts 4 Less one: the first time, you don't line the pins up (and it jams)
    S.bench = { part: id, rotated, state: 'over' };
    ACTIONS.push();
  },
  push() {
    const b = S.bench;
    if (!b) return say('The workbench', 'Pick a part to try first.');
    pass(5);
    const fit = sensorFit(b.part);                                     // how this one fits (sensors.js)
    if (b.part === 'part-mega') closeLead('try-mega', 'x', 'Zamanon sensor: wrong shape (hex, not round)');
    if (b.state === 'stuck') return say('Push', 'It won\'t go any further.');
    if (!b.rotated && b.part !== 'old-sensor') { b.state = 'stuck'; anger(10); moment('benchStuck', 1100); sfx('creak'); return say('Push', 'It goes in halfway… and sticks. Now it won\'t come out either.'); }   // not lined up: it jams
    if (fit !== 'right' && fit !== 'old') return tryWrongSensor(b);    // touches the hole, and fails its own way
    if (b.part === 'old-sensor') {                                     // the old one came out of here, so it goes back in (once lined up)
      if (!b.rotated) return say('Push', 'The pins don\'t line up. Rotate it.');
      b.state = 'in';
      moment('benchFit', 1000); sfx('clink', 0.65);
      return say('Push', 'Click. The old one goes straight back in. Of course it does. It\'s the old one.');
    }
    b.state = 'in';
    S.flags.fits = true;
    S.flags.fittedPart = b.part;                                       // the one that fits (the Parts 4 Less one or the job lot one, the old plug soldered on)
    moment('benchFit', 1000); sfx('clink', 0.65); sfx('ding', 0.8);
    stillAfter('click');                                               // it fits!
    finishJob('new-sensor', `The ${sensorName(b.part)} fits!`);
    closeLead('try-p4l', 'ok'); closeLead('try-soldered', 'ok');
    lead('light', 'fit', 'Fit the box (new sensor and all) back on the car', 'you', 'sure', 'underZoom');
    const stub = S.flags.sheared && !S.flags.stubOut ? '\n\nThree screws hold it in. The fourth hole still has the stub of the snapped screw in it: get that out with the pliers, then find a screw for it.'
      : S.flags.sheared && !S.flags.screw3 ? '\n\nThree screws hold it in. The fourth hole needs a screw that matches: the jar on the garage shelf.' : '\n\nAll four screws hold it in.';
    say('Push', 'Click. It fits. It actually fits.' + stub + '\n\nThen fit the box back on the car.');
  },
  pullpart() {
    const b = S.bench;
    if (!b) return;
    pass(5);
    if (b.state === 'stuck' && !S.flags.tapped) {                  // jammed: it needs a tap with a hammer first
      anger(8); sfx('creak');
      if (!S.flags.needHammer) {
        S.flags.needHammer = true;
        job('hammer', 'Find a hammer', 'new-sensor');
        lead('hammer', 'hammer-box', 'The hammer in the toolbox (drawer 6)', 'you', 'sure', 'toolbox');
      }
      return say('Pull', 'It won\'t budge. It\'s jammed solid. A tap with a hammer might free it.');
    }
    if (b.state === 'stuck') { b.state = 'over'; S.flags.tapped = false; S.flags.linedUp = true; anger(5); moment('benchPull', 1000); sfx('creak'); return say('Pull', 'With a lot of wiggling, it comes out. Eventually.\n\nNext time, line the pins up first.'); }
    if (b.state === 'in' && b.part === 'old-sensor') { S.bench = null; sfx('creak'); return say('Pull', 'You pull the old one back out.'); }
    say('Pull', 'It\'s not in.');
  },
  // ----- the phone -----
  ring(who) {
    pass(5);
    if (S.mins < 6 * 60 && LATE_CALLS[who]) { anger(3); return say(LATE_CALLS[who][0], LATE_CALLS[who][1]); }   // past midnight: they're not happy (Steve)
    if (who === 'Yard') return ringYard();                              // the Scrap Yard: book a slot
    if (who === 'Brother' && askPaulForMoney()) return;                 // skint: Paul lends you twenty (once)
    if (who === 'Brother') return ringBrother();                        // your brother: he'll come round (brother.js)
    if (who === 'Mum' && askMumForMoney('Ringing Mum & Dad')) return;    // skint: Mum sends some (now and then)
    if (who === 'Wife') {                                              // she says just what she'd say to your face
      if (withWife()) wifeWindsYouUp();
      if (withWife()) return say('Ringing the wife', S.road && S.road.watching ? '"I\'m stood right here, Husband."' : '"I\'m in the car, Husband. Outside. Hurry up, my hair won\'t cut itself."');   // she's giving you a lift (lift.js)
      if (isAsleep()) frustrated();
      if (isAsleep()) return say('Ringing the wife', 'It rings and rings. She\'s asleep.');
      const line = wifeLine();
      return say('Ringing the wife', line);                            // in her own voice, down the phone (say() chatters it: 'Ringing the wife' is a woman's voice)
    }
    const lines = {
      Gaz: S.flags.gazTried ? '"Still looking for it, mate."' : '"Come round, I\'ll have a look for that reader."',
      Mum: '"Come over any time, love. Your dad\'ll have a look at the car." In the background: "I KNOW CARS."',
      Brother: '"Can\'t talk, in the van. Ring you back." (He doesn\'t.)'
    };
    const noUse = !lines[who] || who === 'Brother' || (who === 'Gaz' && S.flags.gazTried);   // no answer, or no use
    if (noUse) frustrated();
    say('Ringing ' + who, lines[who] || 'No answer.');
  },
  // ----- the computer -----
  buy(id) {
    const item = ITEMS[id];
    if (S.flags['ordered-' + id]) return say('Already ordered', 'It\'s on its way.');
    if (!spend(item.price)) { anger(10); return say('Payment', declinedWords()); }
    S.flags['ordered-' + id] = true;
    const fromBay = ['reader-good', 'headlight-bay', 'sensor-lot'].includes(id);   // Thee Bay: used, 2 days; Zamanon: next day
    const days = fromBay ? 2 : 1;
    order(id, days, fromBay ? 'Thee Bay' : 'Zamanon');
    if (id === 'reader-cheap') closeLead('mega-reader', 'ok', 'Ordered a code reader from Zamanon (due tomorrow)');
    if (id === 'reader-good') closeLead('ebuy-reader', 'ok', 'Ordered a used code reader on Thee Bay (2 days)');
    if (id === 'part-mega') { closeLead('mega-sensor', 'ok', 'Ordered the Zamanon sensor (due tomorrow)'); }
    if (id === 'sensor-lot') closeLead('ebuy-lot', 'ok', 'Ordered a job lot of 300 sensors on Thee Bay (2 days)');
    if (id === 'sockets-zam') closeLead('ten-online', 'ok', 'Ordered a socket set from Zamanon (due tomorrow)');
    if (id === 'battery-23a') {
      closeLead('bat-online', 'ok', 'Ordered 23A batteries on Zamanon (due tomorrow)');
      for (const shop of ['bat-pound', 'bat-hardware']) if (leadOpen(shop)) closeLead(shop, 'skip');   // ordered: no need to try the shops now (Steve)
    }
    say('Order placed', `${item.name}: £${item.price.toFixed(2)}.

It arrives ${arrivesWhen(days)}. It'll be left by the front door.`);
  },
  readforum() {
    if (!S.flags.codes) return say('The forum', 'Without the error codes you don\'t know what to search for.');
    if (S.flags.forumRead) return say('The forum', 'You\'ve read it. Three times.');
    S.flags.forumRead = true;
    pass(30);
    closeLead('forum', 'ok', 'The forum has three ideas');
    sensorFound('forum, 2009', 'fairly sure');
    lead('meaning', 'loom', "It's the wiring loom", 'MrTorque', 'sure', 'underZoom');
    lead('meaning', 'fuses', 'Check your fuses first', 'MrTorque', '"tbh"', 'fuseZoom');
    say('The forum', 'Half an hour of reading. Three ideas: the sensor, the wiring, or the fuses. All posted with total confidence.');
  },
  readdocs() {
    pass(20);
    anger(5);
    closeLead('techdocs', 'x', 'TechDocs: every word is real, none of it helps');
    say('TechDocs', 'You read it twice. Step 2 sends you back to step 2. The diagram didn\'t load.');
  },
  watch() {
    pass(15);
    if (S.flags.codes) note('meaning', 'ViewTube: a video for the Excite. Yours is the Plus.', 'x');
    say('ViewTube', '"Right lads, first get the car on a ramp…" It\'s for the Excite. Yours is the Plus.');
  }
};
// =====================================================================
// THE MULTIMETER AND THE FUSES: test every fuse; the meter's battery is flat, and it's an odd one
// (a tiny 12 volt 23A). The Pound Shop and the Hardware Shop haven't got one; only Zamanon online has.
// =====================================================================
// The multimeter: in drawer 5 of the toolbox till you find it (try it once); then it lives on the garage shelf (Steve)
const METER_NAME = 'Multimeter';
const meterFound = () => !!S.flags.meterOK || !!S.flags.meterFlat;  // found and tried: it's on the garage shelf now
function testMeter() {
  pass(5);
  sfx('beep');
  if (S.flags.meterOK) return say('The multimeter', 'It works. Touch the probes together and it beeps. Very satisfying.');
  const boughtAAs = S.bought && S.bought['Batteries'];              // batteries off a shop shelf: the wrong ones
  if (S.flags.meterFlat && boughtAAs && !S.flags.triedAAs) {
    S.flags.triedAAs = true;
    anger(5);
    return say('The multimeter', 'You try the batteries from the shop. They\'re AAs. The meter takes one tiny battery the size of your little finger.\n\nNo.');
  }
  const justFound = !S.flags.meterFlat;                              // the first time: out of the toolbox, onto the garage shelf (Steve)
  S.flags.meterFlat = true;
  if (leadExists('meter')) meterBatteryJob();                       // you need it for the fuses: a job to get a battery
  const shelf = justFound ? '\n\nIt goes on the garage shelf.' : '';
  say('The multimeter', 'You turn it on. The screen fades, flickers and dies. Its battery is flat.\n\nYou open the back: one tiny 12 volt battery, type 23A. You\'ve never seen one in a shop.' + shelf);
}
// A job in the notebook: get a battery for the multimeter (once), with three places to try
function meterBatteryJob() {
  if (findJob('meter-battery')) return;
  if (S.flags.meterOK) return;                                       // it's got its new battery already: nothing to get (Steve)
  job('meter-battery', 'Get a battery for the multimeter', 'meaning');
  lead('meter-battery', 'bat-pound', 'The Pound Shop sells batteries', 'you', 'hopeful', 'place:Pound Shop');
  lead('meter-battery', 'bat-hardware', 'The Hardware Shop might have one', 'you', 'maybe', 'place:Hardware Shop');
  lead('meter-battery', 'bat-online', 'Order one online', 'you', 'fairly sure', 'app:MegaMart');
}
// Asking for a 23A in a shop: they haven't got one. Returns true if it was asked (the shop said its piece)
function askForBattery(place) {
  const id = place === 'Pound Shop' ? 'bat-pound' : 'bat-hardware';
  if (!leadOpen(id)) return false;
  anger(5);
  if (place === 'Pound Shop') {
    closeLead(id, 'x', 'Pound Shop: AA, AAA and watch batteries. No 23A');
    say(place, '"Batteries are on aisle 3, love. AA, AAA, and them flat ones for watches.\n\nTwelve volt? In a battery that small? Don\'t be daft."');
    return true;
  }
  closeLead(id, 'x', 'Hardware Shop: no 23A ("try online")');
  say(place, '"A 23A? Ooh. We used to get them in for garage door remotes. Not for years, mate. Try the internet."');
  return true;
}
// Test all thirty fuses with the working meter: a beep for each, and they're all fine (bar one nobody cares about)
function testAllFuses() {
  pass(45);
  S.flags.fusesTested = true;
  S.flags.meterOut = true;                                             // the multimeter, out on the box
  S.meterFuse = 0;
  moment('fusetest', 3600);
  for (let k = 0; k < 28; k++) sfx('beep', 0.1 + k * 0.12);         // a beep for each fuse (F27 and F28 are empty)
  closeLead('testfuses', 'ok');
  closeLead('fuses', 'x', 'Every fuse tested: all fine (bar F17, the cigarette lighter)');
  say('Every fuse', 'Forty-five minutes. Twenty-eight fuses, twenty-eight beeps.\n\nAll fine. Except F17, the cigarette lighter, which has probably been blown since 2011.\n\nSo it\'s not the fuses.');
}

// The multimeter out (or away) on the fuse box
ACTIONS.meterout = on => {
  S.flags.meterOut = on === '1';
  S.meterFuse = 0;
  sfx('click');
};
// Looking at a fuse without the multimeter out: you can't tell
ACTIONS.fuselook = n => say('F' + n, S.flags.meterOK ? 'You can\'t tell by looking. Get the multimeter out and point the probes at it.' : 'You can\'t tell by looking. You need something to test it with.');
// The probes on one fuse (you point at it): the screen reads 0 and gives a tone if it's good; 1, and no tone, if it's blown (Steve)
ACTIONS.testfuse = n => {
  const k = +n;
  if (!meterOut() || fuseEmpty(k)) return;
  pass(1);
  S.meterFuse = k;
  S.fusesChecked = S.fusesChecked || [];
  if (!S.fusesChecked.includes(k)) S.fusesChecked.push(k);
  if (k === FUSE_BLOWN && !S.flags.f17Seen) note('meaning', 'F17 (the cigarette lighter) reads 1: blown. Probably since 2011', 'x');   // once, in the notebook (no message in the way)
  if (k === FUSE_BLOWN) S.flags.f17Seen = true;
  else sfx('beep');                                                    // a good one: 0, and the tone
  const all = S.fusesChecked.length >= 28;                             // every fuse (bar the two empty slots)
  if (all && !S.flags.fusesTested) {
    S.flags.fusesTested = true;
    closeLead('testfuses', 'ok');
    closeLead('fuses', 'x', 'Every fuse tested: all fine (bar F17, the cigarette lighter)');
    say('Every fuse', 'That\'s the lot. Twenty-eight fuses, one at a time. All fine, bar the cigarette lighter.\n\nSo it\'s not the fuses.');
  }
};
// Look at thing k in a close-up's list of [name, what you find, where it is]: its name, and what you find
function lookAtThing(list, k) {
  const [name, words] = list[+k] || [];
  if (name) say(name, words);
}
// Knocking the box of screws off the workbench when you look under it: saved for later, not used yet
const SCREWS_SPILL = false;
// The torch beam has moved (the pointer, under something): a spider in it runs; the lost nut in it glints
function underBeamMoved() {
  if (S.screen !== 'lookunder' || !haveLight() || ANIM || DIALOG) return;
  const hunting = S.flags.n3lost && !S.flags.n3found;
  if (S.under === 'the tool chest' && hunting && !UNDER_SEEN.nut) {   // the lost nut first: it's what you're after
    const [nx, ny] = UNDER_FINDS['the tool chest'][0];
    if (inTorchLight(nx, ny)) { UNDER_SEEN.nut = true; nutSpotted(); return; }
  }
  if (UNDER_SPIDER && inTorchLight(UNDER_SPIDER.x, UNDER_SPIDER.y)) {   // caught in the light: it runs for the dark
    SPIDER_RUN = UNDER_SPIDER;
    UNDER_SPIDER = null;
    S.flags.spiderSeen = true;
    moment('spider', SPIDER_MS);                                      // it freezes in the light for a second, then runs for it…
    sfx('tinkle', SPIDER_HOLD_MS / 1000);                             // …with a tinkle as it scuttles off (Steve)
    say('Under ' + S.under, 'Something in the beam moves. A spider. A big one. It scurries off into the dark.');
  }
}
// The beam's on the lost nut: there it is
function nutSpotted() {
  S.flags.nutSeen = true;
  if (!S.inv.stick) {
    lead('nut3', 'stick', 'Something long and thin to hook it out: something in the parts boxes?', 'you', 'hopeful', 'garage');
    return say('Under the tool chest', 'THERE. A glint, right at the back under the tool chest. Your fingers don\'t reach. Not even close.');
  }
  say('Under the tool chest', 'THERE it is. You lie on the floor with the torch in your teeth and the stick in your hand…', [{ label: 'Hook it out', run() { fishStart(); show('fish'); } }]);
}
// A reader's plug tried in the port (after its moment): the wrong ones don't fit; the right one goes in
function plugTried(id) {
  const first = !S.flags['tried-' + id];                               // the first go makes you cross; after that you knew
  if (id === PLUG_IN) return ACTIONS.plug();                           // it's in: you stay at the port, like the others (Steve); no power, and it comes back out
  S.flags['tried-' + id] = true;                                       // no good, but you keep it: it's there to try again (Steve)
  sfx('clink');
  if (first) anger(10);
  if (id === 'reader-old') {                                           // Gaz's: from 1994
    closeLead('gaz-reader', 'x', "Gaz's reader: wrong plug (from 1994)");
    return say("Gaz's reader", "A little round plug with five pins. Your car's port is flat, with sixteen. Gaz's reader is from 1994.");
  }
  // the Zamanon one: it's for lorries
  closeLead('try-cheap', 'x', 'Zamanon reader: wrong plug (it\'s for lorries)');
  lead('codes', 'ebuy-reader', 'Get a proper one on Thee Bay', 'a Zamanon review', 'fairly sure', 'app:eBuy');
  say('Zamanon reader', 'A round plug the size of a jam jar lid, with nine fat pins. It goes nowhere near the port.\n\nThe small print on the box: "*fits all lorries".');
}
// Opening a parcel at the front door
function openParcel(item) {
  pass(5);
  if (item === 'reader-cheap') {                                       // the Zamanon one: kept, to try in the port
    S.inv['reader-cheap'] = true;
    lead('codes', 'try-cheap', 'Try the Zamanon reader in the port', 'you', 'hopeful', 'dash');
    return say('A parcel', 'A code reader! "Fits all cars*". Its plug looks… big.\n\nThe port is under the dash.');
  }
  if (item === 'battery-23a') {                                         // the meter's battery, at last
    S.inv['battery-23a'] = true;
    S.flags.meterOK = true;
    finishJob('meter-battery', 'A pack of five 23A batteries from Zamanon. Needed one');
    closeLead('meter', 'ok', 'The multimeter works');
    lead('meaning', 'testfuses', 'Test every fuse with the multimeter', 'you', 'sure', 'fuseZoom');
    return say('A parcel', 'Five tiny 12 volt batteries in a blister pack. You needed one.\n\nOne goes in the multimeter, on the garage shelf. It beeps!\n\nNow test the fuses.');
  }
  if (item === 'reader-good') {
    S.inv['reader-good'] = true;
    lead('codes', 'plug-in', 'Plug the reader in (key to II)', 'you', 'sure', 'dash');
    return say('A parcel', 'A used code reader. The plug looks right!\n\nThe port is under the dash.');
  }
  if (item === 'sockets-zam') {                                        // the Zamanon socket set: you don't find out it's Whitworth till you're under the car (Steve)
    S.inv['sockets-zam'] = true;                                       // onto the garage shelf
    return say('A parcel', 'A socket set! 108 pieces*. A shiny black case.\n\nIt goes on the garage shelf. Now for those bolts under the car.');
  }
  if (item === 'sensor-lot') return openJobLot();                     // 300 sensors (sensors.js)
  if (item === 'part-mega') {
    S.inv['part-mega'] = true;
    lead('new-sensor', 'try-mega', 'Try the Zamanon sensor on the bench', 'you', 'hopeful', 'bench');
    return say('A parcel', 'The Zamanon sensor. It\'s blue. The old one was black. Does that matter?');
  }
  if (item === 'headlight-bay') {                                      // posted: always a right one
    addLamp('right');                                                   // on the shelf, whatever happens
    delete S.flags['ordered-headlight-bay'];                            // you can order another
    if (brokeOpen('headlight2')) return say('A parcel', 'A headlight. A right one. Which, since you kicked that one in, is exactly right.\n\nFit it under the bonnet.');
    if (!brokeOpen('headlight')) return say('A parcel', 'A headlight. A right one. Nothing\'s smashed just now. It goes on the shelf in the garage, just in case.');
    anger(10);
    note('broke-headlight', 'Thee Bay headlight: the wrong side (it\'s a right one; yours is the left)', 'x');
    return say('A parcel', 'A headlight! …for the other side. Yours is the left one. This is a right one.');
  }
  if (item === 'headlight-zam') { addLamp('left'); delete S.flags['ordered-headlight-zam']; return say('A parcel', 'A headlight. The left one. It actually looks right.\n\nFit it under the bonnet.'); }
  say('A parcel', 'Something you didn\'t order.');
}
// Looking at things under the car and the bonnet
const LOOKS = {
  'Shed': 'Locked. The key is somewhere in the garage. Probably in the parts box.',   // the back garden
  'Rear suspension': 'Springs, rust, a spider. Not the problem. Probably.',
  'Fuel tank': 'Black plastic. A strap. Not the problem.',
  'Exhaust': 'Rusty, held on by a rubber hanger and hope. Not today\'s problem.',
  'Brake lines': 'Crusty but dry. Leave them alone.',
  'Engine': 'An engine. It looks like an engine.',
  'Battery': 'It reads 12.6 volts on the dash. Fine.',
  'Spare wheel': 'A spare wheel, bolted down in its well, for a flat tyre.',
  'Jack': 'The scissor jack, folded flat in its foam tray. It winds up very, very slowly.',
  'Breaker bar': 'A breaker bar: a long, heavy spanner handle for shifting stuck bolts. Too short and too fat to hook anything out from under anything.',
  'Dog poo': 'Dog poo. Lots of it, all over the yard. Every scrap yard you\'ve ever been to: a dog, and this.\n\nThe dog watches you look at it.',
  'Wheel brace': 'The wheel brace, for the wheel nuts. It\'s the short one, so it won\'t shift a nut that\'s on tight.',
  'Air filter': 'Full of leaves. Not the problem, but you feel judged.',
  'Coolant': 'Pink, at MAX. Fine.',
  'Brake fluid': 'Fine.',
  'Manuals': 'Haynes-style manuals: the diesel, the old model, one in German. The page you need is stuck to the next one with oil.',
  'Parts boxes': 'Old parts, wrong parts, returns you never sent back, and a box of hundreds of screws.'
};
// The end of branch 1 (Steve): the key turns and the red light goes off, seen on the dash for 3 seconds; then his
// YESSS! painting (the victory still); back on the dash, where nothing can be tapped; 2 seconds later a red warning
// triangle starts blinking, with a beep each time; 5 seconds of that, then his NOOOOO! painting (the abs still), then what happened
const END_OFF_MS = 3000;                                               // the red light off on the dash, before the YESSS! painting
const END_LOOK_MS = 2000;                                              // back on the dash, all quiet, before the warning light
const END_BEEPS_MS = 5000;                                             // the warning light blinking and beeping, before the NOOOOO! painting
let ENDING = null;                                                     // the end playing out: { warnAt } (null: it isn't). Nothing can be tapped while it is
function endingStarts() {
  ENDING = { warnAt: null };                                           // nothing can be tapped from now on
  setTimeout(endingYes, END_OFF_MS);                                   // the light off, for a while…
}
// YESSS!
function endingYes() {
  if (!ENDING) return;                                                 // (a new game was started)
  flashStill('victory', endingLooks);
  render();
}
// Back on the dash: all quiet, for now
function endingLooks() {
  render();                                                            // the dash, with nothing to tap
  setTimeout(endingWarns, END_LOOK_MS);
}
// The red warning triangle comes on, blinking and beeping (drawn by the dash: car.js)
function endingWarns() {
  if (!ENDING) return;                                                 // (a new game was started)
  ENDING.warnAt = performance.now();
  setTimeout(endingStill, END_BEEPS_MS);
}
// Then the NOOOOO! painting, and what happened
function endingStill() {
  if (!ENDING) return;
  flashStill('abs', () => {
    ENDING = null;                                                     // the dash can be tapped again once it's been said
    finishBranch();
  });
}
function finishBranch() {
  finishJob('light', 'THE RED LIGHT IS OFF!');
  closeLead('test', 'ok');
  job('abs', 'Get the red warning light off', null);
  note('abs', 'A red warning triangle came on a few seconds after the red one went off. It beeps.', 'x');
  say('It starts…', 'The red light goes OFF.\n\nYou punch the air.\n\nThen a red warning triangle starts flashing. And beeping.\n\n(That\'s the end of branch 1. More branches next.)');
}
