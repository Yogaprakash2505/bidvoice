// Six languages, one set of auction rules. Known words and numbers in each language are turned into
// the English words the rules use. Unknown words are left alone and never guessed.

export const LANGUAGES = {
  en: { label: 'English', code: 'en-IN' },
  ta: { label: 'தமிழ்', code: 'ta-IN' },
  hi: { label: 'हिन्दी', code: 'hi-IN' },
  ml: { label: 'മലയാളം', code: 'ml-IN' },
  te: { label: 'తెలుగు', code: 'te-IN' },
  kn: { label: 'ಕನ್ನಡ', code: 'kn-IN' },
};

const CHILLU = { 'ൺ': 'ണ്', 'ൻ': 'ന്', 'ർ': 'ര്', 'ൽ': 'ല്', 'ൾ': 'ള്', 'ൿ': 'ക്' };

/** One spelling for characters that look the same but can be stored in different ways. */
export function normalize(text) {
  return String(text).normalize('NFC').replace(/[​-‍﻿]/g, '')
    .replace(/[ൺൻർൽൾൿ]/g, (c) => CHILLU[c])
    .replace(/[०-९]/g, (c) => c.charCodeAt(0) - 0x0966)
    .replace(/[௦-௯]/g, (c) => c.charCodeAt(0) - 0x0be6)
    .replace(/[౦-౯]/g, (c) => c.charCodeAt(0) - 0x0c66)
    .replace(/[೦-೯]/g, (c) => c.charCodeAt(0) - 0x0ce6)
    .replace(/[൦-൯]/g, (c) => c.charCodeAt(0) - 0x0d66);
}

// English meaning: every way it may be written. '' means the word can safely be skipped.
// Never skip a word that can mean "not".
const WORDS = {
  ta: {
    'next item': 'அடுத்த பொருள்|அடுத்தப் பொருள்|அடுத்த ஐட்டம்|நெக்ஸ்ட் ஐட்டம்',
    'starting price': 'ஆரம்ப விலை|தொடக்க விலை|ஸ்டார்டிங் பிரைஸ்',
    rupees: 'ரூபாய்|ரூபா|ரூபாய்க்கு', 'winner is': 'வெற்றியாளர்|வின்னர்', price: 'விலை', buyer: 'வாங்குபவர்', farmer: 'விவசாயி',
    boxes: 'பெட்டி|பெட்டிகள்|பாக்ஸ்', bags: 'மூட்டை|மூட்டைகள்', kg: 'கிலோ',
    yes: 'ஆம்|ஆமாம்|ஆமா|சரி', 'save it': 'சேமி|சேமிக்கவும்|சேமிங்க|சேவ் செய்|சேவ் பண்ணு|சேவ்', no: 'இல்லை|வேண்டாம்|தவறு|தப்பு',
    'no sale': 'விற்பனை இல்லை', undo: 'கடைசி ஏலத்தை நீக்கு', 'cancel sale': 'விற்பனையை ரத்து செய்',
    'how much': 'எவ்வளவு|எவ்வளவுக்கு', total: 'மொத்தம்',
    tomatoes: 'தக்காளி', onions: 'வெங்காயம்', potatoes: 'உருளைக்கிழங்கு|உருளை கிழங்கு',
    mangoes: 'மாம்பழம்', bananas: 'வாழைப்பழம்|வாழை பழம்', apples: 'ஆப்பிள்', carrots: 'கேரட்', coconuts: 'தேங்காய்', chillies: 'மிளகாய்', flowers: 'பூக்கள்|பூ', fish: 'மீன்', rice: 'அரிசி',
    kumar: 'குமார்', priya: 'பிரியா|ப்ரியா', david: 'டேவிட்', vikram: 'விக்ரம்', lakshmi: 'லட்சுமி|லக்ஷ்மி', joseph: 'ஜோசப்',
  },
  hi: {
    'next item': 'अगला सामान|अगला आइटम|अगला माल|नेक्स्ट आइटम|नेक्स्ट आईटम',
    'starting price': 'शुरुआती कीमत|शुरूआती कीमत|शुरुआती दाम|शुरुआती भाव|शुरूआती भाव|स्टार्टिंग प्राइस',
    rupees: 'रुपये|रुपए|रुपया|रूपये|रुपयों', 'winner is': 'विजेता|विनर', price: 'कीमत|दाम|भाव', buyer: 'खरीदार|ख़रीदार|खरीददार', farmer: 'किसान',
    boxes: 'डिब्बे|डिब्बा|डब्बे|पेटी|पेटियां|बॉक्स|बक्से', bags: 'बोरी|बोरियां|बोरे|बैग', kg: 'किलो|किलोग्राम',
    yes: 'हाँ|हां|जी हाँ|जी हां', correct: 'सही', 'save it': 'सेव करो|सेव करें|सेव कर दो|सेव', no: 'नहीं|नही|गलत|ग़लत',
    'no sale': 'बिक्री नहीं|नहीं बिका', undo: 'पिछली बोली हटाओ|आखिरी बोली हटाओ', 'cancel sale': 'बिक्री रद्द करो|बिक्री रद्द करें',
    'how much': 'कितने में|कितने|कितना|कितनी', total: 'कुल',
    tomatoes: 'टमाटर', onions: 'प्याज|प्याज़', potatoes: 'आलू',
    mangoes: 'आम', bananas: 'केले|केला', apples: 'सेब', carrots: 'गाजर', coconuts: 'नारियल', chillies: 'मिर्च|मिर्ची', flowers: 'फूल', fish: 'मछली', rice: 'चावल',
    kumar: 'कुमार', priya: 'प्रिया', david: 'डेविड', vikram: 'विक्रम', lakshmi: 'लक्ष्मी', joseph: 'जोसेफ|जोसफ',
    '': 'है|हैं|की|का|के|को|बोली',
  },
  ml: {
    'next item': 'അടുത്ത സാധനം|അടുത്ത ഐറ്റം|നെക്സ്റ്റ് ഐറ്റം',
    'starting price': 'തുടക്ക വില|ആരംഭ വില|സ്റ്റാർട്ടിംഗ് പ്രൈസ്',
    rupees: 'രൂപ|രൂപയ്ക്ക്|രൂപക്ക്', 'winner is': 'വിജയി|വിന്നർ', price: 'വില', buyer: 'വാങ്ങുന്നയാൾ', farmer: 'കർഷകൻ',
    boxes: 'പെട്ടി|പെട്ടികൾ|ബോക്സ്', bags: 'ചാക്ക്|ചാക്കുകൾ', kg: 'കിലോ',
    yes: 'അതെ|അതേ|ശരി', 'save it': 'സേവ് ചെയ്യൂ|സേവ് ചെയ്യു|സേവ് ചെയ്യുക|സേവ്', no: 'അല്ല|വേണ്ട|ഇല്ല|തെറ്റ്',
    'no sale': 'വിൽപ്പന ഇല്ല|വില്പന ഇല്ല', undo: 'അവസാന ലേലം മാറ്റൂ', 'cancel sale': 'വിൽപ്പന റദ്ദാക്കൂ',
    'how much': 'എത്ര|എത്രയ്ക്ക്', total: 'ആകെ|മൊത്തം',
    tomatoes: 'തക്കാളി', onions: 'ഉള്ളി|സവാള', potatoes: 'ഉരുളക്കിഴങ്ങ്',
    mangoes: 'മാമ്പഴം|മാങ്ങ', bananas: 'വാഴപ്പഴം', apples: 'ആപ്പിൾ', carrots: 'കാരറ്റ്|ക്യാരറ്റ്', coconuts: 'തേങ്ങ|നാളികേരം', chillies: 'മുളക്', flowers: 'പൂക്കൾ|പൂവ്', fish: 'മീൻ|മത്സ്യം', rice: 'അരി',
    kumar: 'കുമാർ', priya: 'പ്രിയ', david: 'ഡേവിഡ്', vikram: 'വിക്രം', lakshmi: 'ലക്ഷ്മി', joseph: 'ജോസഫ്',
  },
  te: {
    'next item': 'తదుపరి వస్తువు|తర్వాత వస్తువు|నెక్స్ట్ ఐటమ్|నెక్స్ట్ ఐటెం',
    'starting price': 'ప్రారంభ ధర|మొదటి ధర|స్టార్టింగ్ ప్రైస్',
    rupees: 'రూపాయలు|రూపాయల|రూపాయి|రూపాయలకు', 'winner is': 'విజేత|విన్నర్', price: 'ధర', buyer: 'కొనుగోలుదారు|కొనుగోలుదారుడు', farmer: 'రైతు',
    boxes: 'పెట్టెలు|పెట్టె|బాక్సులు|బాక్స్', bags: 'బస్తాలు|బస్తా|సంచులు', kg: 'కిలోలు|కిలో',
    yes: 'అవును|సరే', 'save it': 'సేవ్ చేయి|సేవ్ చెయ్యి|సేవ్ చేయండి|సేవ్ చెయ్యండి|సేవ్', no: 'కాదు|వద్దు|లేదు|తప్పు',
    'no sale': 'అమ్మకం లేదు', undo: 'చివరి బిడ్ తీసేయి', 'cancel sale': 'అమ్మకం రద్దు చేయి',
    'how much': 'ఎంత|ఎంతకు', total: 'మొత్తం',
    tomatoes: 'టమాటాలు|టమాటా|టమాటో|టమోటా', onions: 'ఉల్లిపాయలు|ఉల్లిపాయ|ఉల్లి', potatoes: 'బంగాళాదుంపలు|బంగాళాదుంప|ఆలుగడ్డలు',
    mangoes: 'మామిడి పండ్లు|మామిడి', bananas: 'అరటి పండ్లు|అరటిపండ్లు|అరటి', apples: 'ఆపిల్|యాపిల్', carrots: 'క్యారెట్లు|క్యారెట్', coconuts: 'కొబ్బరికాయలు|కొబ్బరికాయ|కొబ్బరి', chillies: 'మిరపకాయలు|మిర్చి', flowers: 'పూలు|పువ్వులు', fish: 'చేపలు|చేప', rice: 'బియ్యం',
    kumar: 'కుమార్', priya: 'ప్రియ|ప్రియా', david: 'డేవిడ్', vikram: 'విక్రమ్|విక్రం', lakshmi: 'లక్ష్మి', joseph: 'జోసెఫ్',
  },
  kn: {
    'next item': 'ಮುಂದಿನ ವಸ್ತು|ಮುಂದಿನ ಐಟಂ|ನೆಕ್ಸ್ಟ್ ಐಟಂ',
    'starting price': 'ಆರಂಭಿಕ ಬೆಲೆ|ಆರಂಭ ಬೆಲೆ|ಸ್ಟಾರ್ಟಿಂಗ್ ಪ್ರೈಸ್',
    rupees: 'ರೂಪಾಯಿ|ರೂಪಾಯಿಗಳು|ರೂಪಾಯಿಗೆ', 'winner is': 'ವಿಜೇತರು|ವಿಜೇತ|ವಿನ್ನರ್', price: 'ಬೆಲೆ', buyer: 'ಖರೀದಿದಾರ|ಖರೀದಿದಾರರು', farmer: 'ರೈತ|ರೈತರು',
    boxes: 'ಪೆಟ್ಟಿಗೆಗಳು|ಪೆಟ್ಟಿಗೆ|ಬಾಕ್ಸ್', bags: 'ಚೀಲಗಳು|ಚೀಲ|ಮೂಟೆ', kg: 'ಕೆಜಿ|ಕಿಲೋ',
    yes: 'ಹೌದು|ಸರಿ', 'save it': 'ಸೇವ್ ಮಾಡಿ|ಸೇವ್ ಮಾಡು|ಸೇವ್', no: 'ಇಲ್ಲ|ಅಲ್ಲ|ಬೇಡ|ತಪ್ಪು',
    'no sale': 'ಮಾರಾಟ ಇಲ್ಲ', undo: 'ಕೊನೆಯ ಬಿಡ್ ತೆಗೆದುಹಾಕಿ', 'cancel sale': 'ಮಾರಾಟ ರದ್ದು ಮಾಡಿ',
    'how much': 'ಎಷ್ಟು|ಎಷ್ಟಕ್ಕೆ', total: 'ಒಟ್ಟು',
    tomatoes: 'ಟೊಮೆಟೊ|ಟೊಮ್ಯಾಟೊ|ಟೊಮೇಟೊ', onions: 'ಈರುಳ್ಳಿ', potatoes: 'ಆಲೂಗಡ್ಡೆ|ಆಲೂಗೆಡ್ಡೆ',
    mangoes: 'ಮಾವಿನ ಹಣ್ಣು|ಮಾವು', bananas: 'ಬಾಳೆಹಣ್ಣು|ಬಾಳೆ ಹಣ್ಣು', apples: 'ಸೇಬು', carrots: 'ಕ್ಯಾರೆಟ್', coconuts: 'ತೆಂಗಿನಕಾಯಿ', chillies: 'ಮೆಣಸಿನಕಾಯಿ', flowers: 'ಹೂವುಗಳು|ಹೂವು|ಹೂ', fish: 'ಮೀನು', rice: 'ಅಕ್ಕಿ',
    kumar: 'ಕುಮಾರ್', priya: 'ಪ್ರಿಯಾ|ಪ್ರಿಯ', david: 'ಡೇವಿಡ್', vikram: 'ವಿಕ್ರಮ್|ವಿಕ್ರಂ', lakshmi: 'ಲಕ್ಷ್ಮಿ', joseph: 'ಜೋಸೆಫ್',
  },
};

// Spoken numbers. "ones", "tens" and "hundreds" run in order from 1, 10 and 100. "/" separates spellings.
const NUMBERS = {
  ta: {
    ones: 'ஒன்று/ஒரு இரண்டு/ரெண்டு மூன்று/மூணு நான்கு/நாலு ஐந்து/அஞ்சு ஆறு ஏழு எட்டு ஒன்பது',
    tens: 'பத்து இருபது/இருபத்தி முப்பது/முப்பத்தி நாற்பது/நாற்பத்தி ஐம்பது/ஐம்பத்தி/அம்பது அறுபது/அறுபத்தி எழுபது/எழுபத்தி எண்பது/எண்பத்தி தொண்ணூறு/தொண்ணூற்றி',
    hundreds: 'நூறு/நூற்றி/நூத்தி இருநூறு/இருநூற்றி/இருநூத்தி முந்நூறு/முன்னூறு/முந்நூற்றி/முன்னூற்றி/முன்னூத்தி நானூறு/நானூற்றி/நானூத்தி ஐநூறு/ஐந்நூறு/ஐநூற்றி/ஐநூத்தி அறுநூறு/அறுநூற்றி/அறுநூத்தி எழுநூறு/எழுநூற்றி/எழுநூத்தி எண்ணூறு/எண்ணூற்றி/எண்ணூத்தி தொள்ளாயிரம்/தொள்ளாயிரத்து/தொள்ளாயிரத்தி',
    thousand: 'ஆயிரம்/ஆயிரத்து/ஆயிரத்தி',
  },
  hi: {
    // Hindi has a separate word for every number up to 99.
    all: 'एक दो तीन चार पाँच/पांच छह/छः/छे सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह/पन्द्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस/बाइस तेईस/तेइस चौबीस पच्चीस छब्बीस सत्ताईस/सत्ताइस अट्ठाईस/अठाईस उनतीस/उन्तीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस/चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन/अठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी/उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी/अठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे/पंचानवे छियानवे सत्तानवे अट्ठानवे/अठानवे निन्यानवे',
    hundred: 'सौ',
    thousand: 'हज़ार/हजार',
  },
  ml: {
    ones: 'ഒന്ന്/ഒരു രണ്ട് മൂന്ന് നാല് അഞ്ച് ആറ് ഏഴ് എട്ട് ഒമ്പത്/ഒൻപത്',
    tens: 'പത്ത് ഇരുപത്/ഇരുപത്തി മുപ്പത്/മുപ്പത്തി നാല്പത്/നാൽപത്/നാൽപ്പത്/നാല്പത്തി അമ്പത്/അൻപത്/അമ്പത്തി അറുപത്/അറുപത്തി എഴുപത്/എഴുപത്തി എൺപത്/എൺപത്തി തൊണ്ണൂറ്/തൊണ്ണൂറ്റി',
    hundreds: 'നൂറ്/നൂറ്റി ഇരുന്നൂറ്/ഇരുനൂറ്/ഇരുന്നൂറ്റി മുന്നൂറ്/മുന്നൂറ്റി നാനൂറ്/നാന്നൂറ്/നാനൂറ്റി അഞ്ഞൂറ്/അഞ്ഞൂറ്റി അറുനൂറ്/അറുന്നൂറ്/അറുനൂറ്റി എഴുനൂറ്/എഴുന്നൂറ്/എഴുനൂറ്റി എണ്ണൂറ്/എണ്ണൂറ്റി തൊള്ളായിരം/തൊള്ളായിരത്തി',
    thousand: 'ആയിരം/ആയിരത്തി',
  },
  te: {
    ones: 'ఒకటి/ఒక రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది',
    tens: 'పది ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై',
    hundred: 'వంద/వందలు/వందల/నూట',
    thousand: 'వెయ్యి/వేలు/వేల',
  },
  kn: {
    ones: 'ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ಒಂಬತ್ತು',
    tens: 'ಹತ್ತು ಇಪ್ಪತ್ತು/ಇಪ್ಪತ್ತ ಮೂವತ್ತು/ಮೂವತ್ತ ನಲವತ್ತು/ನಲವತ್ತ ಐವತ್ತು/ಐವತ್ತ ಅರವತ್ತು/ಅರವತ್ತ ಎಪ್ಪತ್ತು/ಎಪ್ಪತ್ತ ಎಂಬತ್ತು/ಎಂಬತ್ತ ತೊಂಬತ್ತು/ತೊಂಬತ್ತ',
    hundreds: 'ನೂರು/ನೂರ ಇನ್ನೂರು/ಇನ್ನೂರ ಮುನ್ನೂರು/ಮುನ್ನೂರ ನಾನೂರು/ನಾನೂರ/ನಾಲ್ಕುನೂರು ಐನೂರು/ಐನೂರ/ಐದುನೂರು ಆರುನೂರು/ಆರುನೂರ/ಆರನೂರು ಏಳುನೂರು/ಏಳುನೂರ/ಏಳನೂರು ಎಂಟುನೂರು/ಎಂಟುನೂರ/ಎಂಟನೂರು ಒಂಬೈನೂರು/ಒಂಬೈನೂರ/ಒಂಬತ್ತುನೂರು',
    thousand: 'ಸಾವಿರ/ಸಾವಿರದ',
  },
};

const UNIT_WORDS = new Set(['boxes', 'bags', 'kg']);
const split = (text) => normalize(text).toLowerCase().replace(/(\d),(?=\d{2,3}(?!\d))/g, '$1').match(/\d+(?:[.:]\d+)?|[\p{L}\p{M}'’]+/gu) ?? [];

function build(lang) {
  const phrases = new Map();
  for (const [english, ways] of Object.entries(WORDS[lang])) {
    for (const way of ways.split('|')) phrases.set(split(way).join(' '), english);
  }
  const numbers = new Map();
  const add = (list, step, kind) => list?.split(' ').forEach((ways, i) => {
    for (const w of ways.split('/')) numbers.set(normalize(w), { value: (i + 1) * step, kind });
  });
  const n = NUMBERS[lang];
  add(n.ones, 1, 'one');
  add(n.tens, 10, 'ten');
  add(n.hundreds, 100, 'hundreds');
  n.all?.split(' ').forEach((ways, i) => {
    for (const w of ways.split('/')) numbers.set(normalize(w), { value: i + 1, kind: i < 9 ? 'one' : 'full' });
  });
  for (const [key, value] of [['hundred', 100], ['thousand', 1000]]) {
    for (const w of n[key]?.split('/') ?? []) numbers.set(normalize(w), { value, kind: key });
  }
  return { phrases, numbers };
}
const TABLES = Object.fromEntries(Object.keys(WORDS).map((lang) => [lang, build(lang)]));

function phraseAt(words, i, phrases) {
  for (let length = Math.min(4, words.length - i); length >= 1; length--) {
    const english = phrases.get(words.slice(i, i + length).join(' '));
    if (english !== undefined) return { english, length };
  }
  return null;
}

/** Reads "three hundred twenty" in another language, or a mix such as "3 hundred 20". */
function numberAt(words, start, { numbers, phrases }) {
  let total = 0;
  let current = 0;
  let last = null;
  let spoken = false;
  let i = start;
  for (; i < words.length; i++) {
    let part = numbers.get(words[i]);
    if (part) spoken = true;
    else if (/^\d+$/.test(words[i])) {
      const value = Number(words[i]);
      const next = numbers.get(words[i + 1])?.kind;
      const multiplies = next === 'hundred' || next === 'thousand';
      const unitNext = UNIT_WORDS.has(phraseAt(words, i + 1, phrases)?.english);
      // Digits join a spoken number only around "hundred" or "thousand": "3 hundred 20".
      if (multiplies && value < 100) part = { value, kind: value < 10 ? 'one' : 'full' };
      else if (spoken && ['hundred', 'hundreds', 'thousand'].includes(last) && value < 100 && !unitNext) part = { value, kind: 'full' };
    }
    if (!part) break;
    const { value, kind } = part;
    if (kind === 'thousand' && last !== 'thousand' && total === 0) {
      total = (current || 1) * 1000;
      current = 0;
    } else if (kind === 'hundred' && (last === null || last === 'one' || last === 'thousand') && current < 10) current = (current || 1) * 100;
    else if (kind === 'hundreds' && (last === null || last === 'thousand')) current = value;
    else if (kind === 'ten' && [null, 'hundred', 'hundreds', 'thousand'].includes(last)) current += value;
    else if (kind === 'full' && [null, 'hundred', 'hundreds', 'thousand'].includes(last)) current += value;
    else if (kind === 'one' && [null, 'ten', 'hundred', 'hundreds', 'thousand'].includes(last)) current += value;
    else break;
    last = kind;
  }
  return spoken ? { value: total + current, length: i - start } : null;
}

/** Turns known words and numbers into the English words used by the auction rules. */
export function toEnglish(text, lang = 'en') {
  const table = TABLES[lang];
  if (!table) return normalize(text);
  const words = split(text);
  const out = [];
  for (let i = 0; i < words.length;) {
    const number = numberAt(words, i, table);
    const unitNext = number && UNIT_WORDS.has(phraseAt(words, i + number.length, table.phrases)?.english);
    // A small number word can also mean "a" or "give", so it needs a unit after it.
    if (number && (number.value >= 10 || unitNext)) {
      out.push(number.value);
      i += number.length;
      continue;
    }
    const phrase = phraseAt(words, i, table.phrases);
    if (phrase) {
      if (phrase.english) out.push(phrase.english);
      i += phrase.length;
    } else out.push(words[i++]);
  }
  return out.join(' ');
}

/** A sample name or product in the chosen language. Other names are returned unchanged. */
export function localWord(name, lang) {
  return WORDS[lang]?.[name.toLowerCase()]?.split('|')[0] ?? name;
}

/** Example lines to say, in each language. */
export const LINES = {
  en: {
    open: (f, p, q, s) => `Next item. ${f}, ${p.toLowerCase()}, ${q} boxes, starting price ${s} rupees.`,
    bid: (n, b) => `${n} rupees, ${b}.`, close: (b, n) => `Winner is ${b}, ${n} rupees.`,
    fix: (n) => `The price is ${n} rupees.`, yes: 'Yes, save it.', teach: (b) => `300 rupees, ${b}`,
  },
  ta: {
    open: (f, p, q, s) => `அடுத்த பொருள். ${f}, ${p}, ${q} பெட்டி, ஆரம்ப விலை ${s} ரூபாய்.`,
    bid: (n, b) => `${n} ரூபாய், ${b}.`, close: (b, n) => `வெற்றியாளர் ${b}, ${n} ரூபாய்.`,
    fix: (n) => `விலை ${n} ரூபாய்.`, yes: 'ஆம், சேமி.', teach: (b) => `300 ரூபாய், ${b}`,
  },
  hi: {
    open: (f, p, q, s) => `अगला सामान। ${f}, ${p}, ${q} डिब्बे, शुरुआती कीमत ${s} रुपये।`,
    bid: (n, b) => `${n} रुपये, ${b}।`, close: (b, n) => `विजेता ${b}, ${n} रुपये।`,
    fix: (n) => `कीमत ${n} रुपये है।`, yes: 'हाँ, सेव करो।', teach: (b) => `300 रुपये, ${b}`,
  },
  ml: {
    open: (f, p, q, s) => `അടുത്ത സാധനം. ${f}, ${p}, ${q} പെട്ടി, തുടക്ക വില ${s} രൂപ.`,
    bid: (n, b) => `${n} രൂപ, ${b}.`, close: (b, n) => `വിജയി ${b}, ${n} രൂപ.`,
    fix: (n) => `വില ${n} രൂപ.`, yes: 'അതെ, സേവ് ചെയ്യൂ.', teach: (b) => `300 രൂപ, ${b}`,
  },
  te: {
    open: (f, p, q, s) => `తదుపరి వస్తువు. ${f}, ${p}, ${q} పెట్టెలు, ప్రారంభ ధర ${s} రూపాయలు.`,
    bid: (n, b) => `${n} రూపాయలు, ${b}.`, close: (b, n) => `విజేత ${b}, ${n} రూపాయలు.`,
    fix: (n) => `ధర ${n} రూపాయలు.`, yes: 'అవును, సేవ్ చేయి.', teach: (b) => `300 రూపాయలు, ${b}`,
  },
  kn: {
    open: (f, p, q, s) => `ಮುಂದಿನ ವಸ್ತು. ${f}, ${p}, ${q} ಪೆಟ್ಟಿಗೆ, ಆರಂಭಿಕ ಬೆಲೆ ${s} ರೂಪಾಯಿ.`,
    bid: (n, b) => `${n} ರೂಪಾಯಿ, ${b}.`, close: (b, n) => `ವಿಜೇತರು ${b}, ${n} ರೂಪಾಯಿ.`,
    fix: (n) => `ಬೆಲೆ ${n} ರೂಪಾಯಿ.`, yes: 'ಹೌದು, ಸೇವ್ ಮಾಡಿ.', teach: (b) => `300 ರೂಪಾಯಿ, ${b}`,
  },
};
