// Kid mode in English, Hindi and Marathi. Parent and clinic mode stay in English.
// Chosen per device in parent mode; read-aloud uses a voice for the same language.
// Marathi lines avoid verb forms that depend on the child's gender.

export type Lang = 'en' | 'hi' | 'mr';

export const LANGS: { key: Lang; label: string; speech: string }[] = [
  { key: 'en', label: 'English', speech: 'en-IN' },
  { key: 'hi', label: 'हिन्दी', speech: 'hi-IN' },
  { key: 'mr', label: 'मराठी', speech: 'mr-IN' },
];

const langKey = (userId: string) => `nutriscan:kidLang:${userId}`;

export function loadLang(userId: string): Lang {
  try {
    const v = localStorage.getItem(langKey(userId));
    return v === 'hi' || v === 'mr' ? v : 'en';
  } catch {
    return 'en';
  }
}

export function saveLang(userId: string, lang: Lang) {
  try {
    localStorage.setItem(langKey(userId), lang);
  } catch {
    // storage blocked: the choice lasts until the page reloads
  }
}

export interface PowerText {
  name: string;
  why: string;
}

export interface KidText {
  hello: (name: string) => string;
  tank: [string, string, string, string, string]; // empty, filling, half, almost, full
  myForm: string;
  forms: string[]; // by level 0-6
  shout: (name: string, level: number) => string;
  hintZen: string;
  hintTooSweet: string;
  hintMoreEnergy: string;
  hintTooMuchEnergy: string;
  hintNext: (form: string, power: string) => string;
  snap: string;
  pick: string;
  myMeals: string;
  eaten: string;
  notYet: string;
  mySuperpowers: string;
  tapPower: string;
  myWeek: string;
  today: string;
  nothingLogged: string;
  tooSweet: string;
  youHad: (meals: string) => string;
  mealTime: string;
  inForm: (form: string) => string;
  starsCount: (n: number, of: number) => string;
  eatToUnlock: (foods: string, power: string) => string;
  allPowers: string;
  tapCamera: string;
  unlockedToday: string;
  notUnlocked: string;
  foodsWithPower: string;
  read: string;
  gotIt: string;
  whoIsEating: string;
  me: string;
  readToMe: string;
  grownUps: string;
  // Adding food
  looking: string;
  noFood: string;
  unknownFood: string;
  cameraRest: string;
  saveFailed: string;
  goHome: string;
  whatDidYouEat: string;
  whatDidYouEatSay: string;
  iSee: (food: string) => string;
  yum: (food: string) => string;
  howMuch: string;
  howMuchSay: (food: string) => string;
  saving: string;
  poweredUp: (name: string) => string;
  newStar: string;
  yummy: string;
  gaveYou: (food: string) => string;
  gaveYouSay: (food: string, powers: string) => string;
  newStarSay: (name: string, powers: string) => string;
  yummySay: (name: string) => string;
  tankWentUp: string;
  energyTank: string;
  sweetsNow: string;
  moreFood: string;
  allDone: string;
  isNew: string;
  and: string;
  or: string;
  reminder: (slotKey: string) => string;
  addIt: string;
  powers: Record<string, PowerText>;
  foods: Record<string, string>; // food key or food name -> word
  slots: Record<string, string>;
  portions: Record<string, string>;
}

const EN: KidText = {
  hello: (n) => `Hi ${n}!`,
  tank: ["Let's fill your energy tank!", 'Your tank is filling up!', 'Halfway there! Great eating!', 'Almost full! Super job!', 'Tank full! You are a champion!'],
  myForm: 'My power form',
  forms: ['Normal', 'Spark', 'Blaze', 'Thunder', 'Storm', 'Cosmic', 'Zen Master'],
  shout: (n, l) => (l === 6 ? `${n} reached ZEN MASTER! A perfectly balanced day!` : `${n} went ${EN.forms[l].toUpperCase()}!`),
  hintZen: 'Perfectly balanced day! You are a Zen Master!',
  hintTooSweet: 'Zen Master needs fewer sweets. Try water or fruit!',
  hintMoreEnergy: 'Zen Master is next! Fill your energy tank a bit more.',
  hintTooMuchEnergy: 'Zen Master is about balance. Your tank is extra full today!',
  hintNext: (f, p) => `Next: ${f}! Unlock ${p}.`,
  snap: 'Snap my food',
  pick: 'Pick my food',
  myMeals: 'My meals today',
  eaten: 'eaten',
  notYet: 'not yet',
  mySuperpowers: 'My superpowers',
  tapPower: 'Tap a power to learn which foods give it!',
  myWeek: 'My week',
  today: 'Today',
  nothingLogged: 'Nothing logged',
  tooSweet: "That's enough sweets for today. Water 💧 and fruit 🍉 are great now!",
  youHad: (m) => `You had ${m} today.`,
  mealTime: 'Time for a yummy meal!',
  inForm: (f) => `You are in ${f} form!`,
  starsCount: (n, of) => `You have ${n} of ${of} stars.`,
  eatToUnlock: (f, p) => `Eat ${f} to unlock ${p}!`,
  allPowers: 'You unlocked every superpower!',
  tapCamera: 'Tap the camera to show me your food!',
  unlockedToday: 'Unlocked today! ⭐',
  notUnlocked: 'Not unlocked yet today',
  foodsWithPower: 'Foods with this power:',
  read: '🔊 Read',
  gotIt: 'Got it! 👍',
  whoIsEating: 'Who is eating?',
  me: 'Me',
  readToMe: 'Read it to me',
  grownUps: 'Grown-ups: open parent mode',
  looking: 'Looking at your food...',
  noFood: "Hmm, I can't see any food in this picture!",
  unknownFood: "I don't know this food yet! Ask a grown-up to add it.",
  cameraRest: 'The camera helper needs a rest. Try picking your food instead!',
  saveFailed: "Oops, that didn't save. Let's try again!",
  goHome: '🏠 Go home',
  whatDidYouEat: 'What did you eat?',
  whatDidYouEatSay: 'What did you eat? Tap the food!',
  iSee: (f) => `I see ${f}!`,
  yum: (f) => `Yum, ${f}!`,
  howMuch: 'How much did you eat?',
  howMuchSay: (f) => `${f}! How much did you eat? All of it, half, or a little?`,
  saving: 'Saving... ⭐',
  poweredUp: (n) => `${n} powered up!`,
  newStar: 'New star!',
  yummy: 'Yummy!',
  gaveYou: (f) => `${f} gave you:`,
  gaveYouSay: (f, p) => `${f} gave you ${p}.`,
  newStarSay: (n, p) => `Wow ${n}! New star for ${p}!`,
  yummySay: (n) => `Yummy, ${n}!`,
  tankWentUp: 'Your energy tank went up! ⛽',
  energyTank: 'Energy tank',
  sweetsNow: "🍬 That's enough sweets for today. Water 💧 and fruit 🍉 give you more powers!",
  moreFood: '🍽️ More food',
  allDone: '🏠 All done',
  isNew: '⭐ NEW!',
  and: 'and',
  or: 'or',
  reminder: (k) => `Did you have ${EN.slots[k]?.toLowerCase() ?? 'your meal'}? Add it and grow your powers!`,
  addIt: 'Add it',
  powers: {
    protein: { name: 'Strong muscles', why: 'Protein builds your muscles, so you can run, jump and climb!' },
    calcium: { name: 'Strong bones', why: 'Calcium makes your bones and teeth hard and strong, so you grow tall!' },
    iron: { name: 'Super energy', why: 'Iron carries air around your body, so you do not feel tired when you play!' },
    vitamin_c: { name: 'Germ shield', why: 'Vitamin C helps your body fight germs, so you stay healthy!' },
    fiber: { name: 'Happy tummy', why: 'Fibre keeps your tummy happy and helps food move along!' },
  },
  foods: {},
  slots: { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' },
  portions: { all: 'All of it', half: 'Half', little: 'A little' },
};

const HI: KidText = {
  hello: (n) => `नमस्ते ${n}!`,
  tank: ['चलो, अपनी ऊर्जा टंकी भरें!', 'तुम्हारी टंकी भर रही है!', 'आधी भर गई! बहुत बढ़िया!', 'लगभग भर गई! शाबाश!', 'टंकी पूरी भर गई! तुम चैंपियन हो!'],
  myForm: 'मेरा पावर रूप',
  forms: ['सामान्य', 'चिंगारी', 'ज्वाला', 'गर्जन', 'तूफ़ान', 'अंतरिक्ष', 'संतुलन गुरु'],
  shout: (n, l) => (l === 6 ? `${n}: संतुलन गुरु! एकदम संतुलित दिन!` : `${n} का रूप: ${HI.forms[l]}!`),
  hintZen: 'एकदम संतुलित दिन! तुम संतुलन गुरु हो!',
  hintTooSweet: 'संतुलन गुरु के लिए मिठाई कम करो। पानी या फल लो!',
  hintMoreEnergy: 'अगला: संतुलन गुरु! ऊर्जा टंकी थोड़ी और भरो।',
  hintTooMuchEnergy: 'संतुलन गुरु का मतलब है संतुलन। आज टंकी ज़्यादा भर गई है!',
  hintNext: (f, p) => `अगला: ${f}! ${p} खोलो।`,
  snap: 'खाने की फ़ोटो',
  pick: 'खाना चुनो',
  myMeals: 'आज मेरा खाना',
  eaten: 'खा लिया',
  notYet: 'अभी नहीं',
  mySuperpowers: 'मेरी सुपरपावर',
  tapPower: 'कौन-सा खाना कौन-सी पावर देता है, जानने के लिए दबाओ!',
  myWeek: 'मेरा हफ़्ता',
  today: 'आज',
  nothingLogged: 'कुछ नहीं लिखा',
  tooSweet: 'आज के लिए मिठाई बहुत हो गई। अब पानी 💧 और फल 🍉 अच्छे हैं!',
  youHad: (m) => `आज ${m} हो गया।`,
  mealTime: 'चलो, कुछ स्वादिष्ट खाते हैं!',
  inForm: (f) => `तुम्हारा रूप है: ${f}!`,
  starsCount: (n, of) => `तुम्हारे पास ${of} में से ${n} सितारे हैं।`,
  eatToUnlock: (f, p) => `${p} के लिए ${f} खाओ!`,
  allPowers: 'तुमने सारी सुपरपावर खोल लीं!',
  tapCamera: 'कैमरा दबाकर मुझे अपना खाना दिखाओ!',
  unlockedToday: 'आज खुल गई! ⭐',
  notUnlocked: 'आज अभी नहीं खुली',
  foodsWithPower: 'इस पावर वाले खाने:',
  read: '🔊 सुनो',
  gotIt: 'ठीक है! 👍',
  whoIsEating: 'कौन खा रहा है?',
  me: 'मैं',
  readToMe: 'पढ़कर सुनाओ',
  grownUps: 'बड़ों के लिए: पेरेंट मोड',
  looking: 'तुम्हारा खाना देख रहे हैं...',
  noFood: 'हम्म, इस फ़ोटो में खाना नहीं दिख रहा!',
  unknownFood: 'यह खाना मुझे अभी नहीं पता! किसी बड़े से जोड़ने को कहो।',
  cameraRest: 'कैमरा हेल्पर आराम कर रहा है। खाना चुनकर बताओ!',
  saveFailed: 'उफ़, सेव नहीं हुआ। फिर से कोशिश करें!',
  goHome: '🏠 घर चलो',
  whatDidYouEat: 'तुमने क्या खाया?',
  whatDidYouEatSay: 'तुमने क्या खाया? खाने पर दबाओ!',
  iSee: (f) => `मुझे ${f} दिख रहा है!`,
  yum: (f) => `वाह, ${f}!`,
  howMuch: 'कितना खाया?',
  howMuchSay: (f) => `${f}! कितना खाया? पूरा, आधा या थोड़ा?`,
  saving: 'सेव हो रहा है... ⭐',
  poweredUp: (n) => `${n} की पावर बढ़ गई!`,
  newStar: 'नया सितारा!',
  yummy: 'वाह, स्वादिष्ट!',
  gaveYou: (f) => `${f} से मिला:`,
  gaveYouSay: (f, p) => `${f} से मिला: ${p}।`,
  newStarSay: (n, p) => `वाह ${n}! ${p} का नया सितारा!`,
  yummySay: (n) => `वाह ${n}, स्वादिष्ट!`,
  tankWentUp: 'तुम्हारी ऊर्जा टंकी बढ़ गई! ⛽',
  energyTank: 'ऊर्जा टंकी',
  sweetsNow: '🍬 आज के लिए मिठाई बहुत हो गई। पानी 💧 और फल 🍉 से ज़्यादा पावर मिलेगी!',
  moreFood: '🍽️ और खाना',
  allDone: '🏠 हो गया',
  isNew: '⭐ नया!',
  and: 'और',
  or: 'या',
  reminder: (k) =>
    `${({ breakfast: 'क्या तुमने नाश्ता किया?', lunch: 'क्या तुमने दोपहर का खाना खाया?', snack: 'क्या तुमने शाम का नाश्ता किया?', dinner: 'क्या तुमने रात का खाना खाया?' } as Record<string, string>)[k] ?? 'क्या तुमने खाना खाया?'} जोड़ो और पावर बढ़ाओ!`,
  addIt: 'जोड़ो',
  powers: {
    protein: { name: 'मज़बूत मांसपेशियाँ', why: 'प्रोटीन तुम्हारी मांसपेशियाँ बनाता है, ताकि तुम दौड़ सको, कूद सको और चढ़ सको!' },
    calcium: { name: 'मज़बूत हड्डियाँ', why: 'कैल्शियम तुम्हारी हड्डियों और दाँतों को मज़बूत बनाता है, ताकि तुम्हारी लंबाई बढ़े!' },
    iron: { name: 'सुपर ऊर्जा', why: 'आयरन तुम्हारे पूरे शरीर में हवा पहुँचाता है, ताकि खेलते समय थकान न हो!' },
    vitamin_c: { name: 'कीटाणु ढाल', why: 'विटामिन C कीटाणुओं से लड़ने में मदद करता है, ताकि तुम स्वस्थ रहो!' },
    fiber: { name: 'खुश पेट', why: 'फ़ाइबर तुम्हारे पेट को खुश रखता है और खाना आगे बढ़ाने में मदद करता है!' },
  },
  foods: {
    roti: 'रोटी', rice: 'चावल', dal: 'दाल', egg: 'अंडा', milk: 'दूध', curd: 'दही', banana: 'केला', apple: 'सेब',
    orange: 'संतरा', greens: 'पालक', palak: 'पालक', rajma: 'राजमा', sweet: 'मिठाई', paneer: 'पनीर', ragi: 'रागी',
    guava: 'अमरूद', tomato: 'टमाटर', nimbu: 'नींबू', carrot: 'गाजर',
  },
  slots: { breakfast: 'नाश्ता', lunch: 'दोपहर', snack: 'शाम', dinner: 'रात' },
  portions: { all: 'पूरा', half: 'आधा', little: 'थोड़ा' },
};

const MR: KidText = {
  hello: (n) => `नमस्कार ${n}!`,
  tank: ['चला, ऊर्जेची टाकी भरूया!', 'तुझी टाकी भरते आहे!', 'अर्धी भरली! छान खाणं!', 'जवळजवळ भरली! शाब्बास!', 'टाकी पूर्ण भरली! तू चॅम्पियन आहेस!'],
  myForm: 'माझं पॉवर रूप',
  forms: ['साधं', 'ठिणगी', 'ज्वाला', 'गडगडाट', 'वादळ', 'अंतराळ', 'संतुलन गुरु'],
  shout: (n, l) => (l === 6 ? `${n}: संतुलन गुरु! अगदी संतुलित दिवस!` : `${n} चं रूप: ${MR.forms[l]}!`),
  hintZen: 'अगदी संतुलित दिवस! तू संतुलन गुरु आहेस!',
  hintTooSweet: 'संतुलन गुरुसाठी गोड कमी हवं. पाणी किंवा फळ घे!',
  hintMoreEnergy: 'पुढचं: संतुलन गुरु! ऊर्जेची टाकी अजून थोडी भर.',
  hintTooMuchEnergy: 'संतुलन गुरु म्हणजे संतुलन. आज टाकी जास्त भरली आहे!',
  hintNext: (f, p) => `पुढचं: ${f}! ${p} उघड.`,
  snap: 'जेवणाचा फोटो',
  pick: 'जेवण निवड',
  myMeals: 'आजचं माझं जेवण',
  eaten: 'खाल्लं',
  notYet: 'अजून नाही',
  mySuperpowers: 'माझ्या सुपरपॉवर',
  tapPower: 'कोणतं अन्न कोणती पॉवर देतं, हे पाहायला दाब!',
  myWeek: 'माझा आठवडा',
  today: 'आज',
  nothingLogged: 'काही नोंद नाही',
  tooSweet: 'आजसाठी गोड पुरे. आता पाणी 💧 आणि फळं 🍉 छान!',
  youHad: (m) => `आज ${m} झालं.`,
  mealTime: 'चला, काहीतरी चविष्ट खाऊया!',
  inForm: (f) => `तुझं रूप आहे: ${f}!`,
  starsCount: (n, of) => `तुझ्याकडे ${of} पैकी ${n} तारे आहेत.`,
  eatToUnlock: (f, p) => `${p} साठी ${f} खा!`,
  allPowers: 'सगळ्या सुपरपॉवर उघडल्या!',
  tapCamera: 'कॅमेरा दाबून मला तुझं जेवण दाखव!',
  unlockedToday: 'आज उघडली! ⭐',
  notUnlocked: 'आज अजून उघडली नाही',
  foodsWithPower: 'ही पॉवर देणारं अन्न:',
  read: '🔊 ऐक',
  gotIt: 'समजलं! 👍',
  whoIsEating: 'कोण जेवतंय?',
  me: 'मी',
  readToMe: 'वाचून दाखव',
  grownUps: 'मोठ्यांसाठी: पालक मोड',
  looking: 'तुझं जेवण पाहतोय...',
  noFood: 'हम्म, या फोटोत जेवण दिसत नाही!',
  unknownFood: 'हे अन्न मला अजून माहीत नाही! मोठ्यांना जोडायला सांग.',
  cameraRest: 'कॅमेरा मदतनीस विश्रांती घेतोय. जेवण निवडून सांग!',
  saveFailed: 'अरेरे, सेव्ह झालं नाही. पुन्हा प्रयत्न करूया!',
  goHome: '🏠 घरी चला',
  whatDidYouEat: 'काय खाल्लं?',
  whatDidYouEatSay: 'काय खाल्लं? अन्नावर दाब!',
  iSee: (f) => `मला ${f} दिसतंय!`,
  yum: (f) => `वा, ${f}!`,
  howMuch: 'किती खाल्लं?',
  howMuchSay: (f) => `${f}! किती खाल्लं? सगळं, अर्धं की थोडंसं?`,
  saving: 'सेव्ह होतंय... ⭐',
  poweredUp: (n) => `${n} ची पॉवर वाढली!`,
  newStar: 'नवा तारा!',
  yummy: 'वा, चविष्ट!',
  gaveYou: (f) => `${f} मुळे मिळालं:`,
  gaveYouSay: (f, p) => `${f} मुळे मिळालं: ${p}.`,
  newStarSay: (n, p) => `वा ${n}! ${p} चा नवा तारा!`,
  yummySay: (n) => `वा ${n}, चविष्ट!`,
  tankWentUp: 'तुझी ऊर्जेची टाकी वाढली! ⛽',
  energyTank: 'ऊर्जेची टाकी',
  sweetsNow: '🍬 आजसाठी गोड पुरे. पाणी 💧 आणि फळांनी 🍉 जास्त पॉवर मिळेल!',
  moreFood: '🍽️ अजून जेवण',
  allDone: '🏠 झालं',
  isNew: '⭐ नवीन!',
  and: 'आणि',
  or: 'किंवा',
  reminder: (k) =>
    `${({ breakfast: 'न्याहारी झाली का?', lunch: 'दुपारचं जेवण झालं का?', snack: 'खाऊ खाल्ला का?', dinner: 'रात्रीचं जेवण झालं का?' } as Record<string, string>)[k] ?? 'जेवण झालं का?'} नोंद कर आणि पॉवर वाढव!`,
  addIt: 'नोंद कर',
  powers: {
    protein: { name: 'मजबूत स्नायू', why: 'प्रथिनं स्नायू बनवतात, म्हणजे धावायला, उड्या मारायला आणि चढायला मजा येते!' },
    calcium: { name: 'मजबूत हाडं', why: 'कॅल्शियम हाडं आणि दात मजबूत करतं, म्हणजे उंची छान वाढते!' },
    iron: { name: 'सुपर ऊर्जा', why: 'लोह शरीरभर हवा पोहोचवतं, म्हणजे खेळताना थकवा येत नाही!' },
    vitamin_c: { name: 'जंतू ढाल', why: 'व्हिटॅमिन C जंतूंशी लढायला मदत करतं, म्हणजे तब्येत छान राहते!' },
    fiber: { name: 'आनंदी पोट', why: 'तंतुमय पदार्थ पोट आनंदी ठेवतात आणि अन्न पुढे सरकायला मदत करतात!' },
  },
  foods: {
    roti: 'पोळी', rice: 'भात', dal: 'डाळ', egg: 'अंडं', milk: 'दूध', curd: 'दही', banana: 'केळं', apple: 'सफरचंद',
    orange: 'संत्रं', greens: 'पालक', palak: 'पालक', rajma: 'राजमा', sweet: 'मिठाई', paneer: 'पनीर', ragi: 'नाचणी',
    guava: 'पेरू', tomato: 'टोमॅटो', nimbu: 'लिंबू', carrot: 'गाजर',
  },
  slots: { breakfast: 'न्याहारी', lunch: 'दुपारचं जेवण', snack: 'खाऊ', dinner: 'रात्रीचं जेवण' },
  portions: { all: 'सगळं', half: 'अर्धं', little: 'थोडंसं' },
};

export const KID_TEXT: Record<Lang, KidText> = { en: EN, hi: HI, mr: MR };

// A food's word in this language: by key ("greens"), then by English name ("palak"), else as given
export function foodWord(t: KidText, keyOrName: string, fallback?: string): string {
  return t.foods[keyOrName] ?? t.foods[keyOrName.toLowerCase()] ?? fallback ?? keyOrName;
}

export function joinWords(t: KidText, words: string[], joiner: 'and' | 'or' = 'and'): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} ${t[joiner]} ${words[words.length - 1]}`;
}
