// What BidVoice says during a sale, in each language. Less common messages stay in English.
import { localWord } from './languages.js';

const en = {
  hint: () => 'No lot is open. Say “Next item”, then the farmer, product, quantity and starting price.',
  several: () => 'I heard more than one price or buyer. Please say the correct buyer and price.',
  unknownBuyer: () => 'I did not recognise the buyer. Who is the buyer?',
  noBids: () => 'I did not hear any bids. Please say the buyer and the price.',
  checkPrice: (d) => `Check the price. The highest bid was ${d.high}, but you said ${d.said}. What is the correct price?`,
  checkBuyer: (d) => `Check the buyer. The highest bid was from ${d.high}, but you said ${d.said}. Who is the buyer?`,
  checkSale: (d) => `Check the sale. The highest bid was ${d.price} from ${d.buyer}. Please say the correct buyer and price.`,
  askPrice: () => 'What is the correct price?',
  askBuyer: () => 'Who is the correct buyer?',
  needBuyer: () => 'Who is the buyer?',
  needPrice: () => 'What is the price?',
  needFarmer: () => 'Who is the farmer?',
  needProduct: () => 'What is being sold?',
  needQty: () => 'How much is in this lot? For example, 40 crates.',
  readBack: (d) => `Lot ${d.lot}. ${d.farmer}, ${d.qty} ${d.units} of ${d.product.toLowerCase()}. Sold to ${d.buyer} for ${d.price} per ${d.unit}. Total ${d.total}. ${d.differs ? 'This is different from the highest bid I heard. ' : ''}Shall I save it?`,
  change: () => 'What should I change? Say the correct buyer, price, farmer or quantity.',
  onlyOne: () => 'I heard more than one. Please say only the correct one.',
  sayYes: () => 'Say yes to save, or say what to change.',
  saved: (d) => `Saved. Lot ${d.lot}, ${d.total}. Farmer's payment ${d.farmerGets}.`,
  reopened: (d) => `Lot ${d.lot} is open again.`,
  noSale: (d) => `Close lot ${d.lot} without a sale?`,
  closed: (d) => `Lot ${d.lot} is closed without a sale.`,
  stillOpen: (d) => `Lot ${d.lot} is still open.`,
};

const ta = {
  hint: () => '“அடுத்த பொருள்” என்று சொல்லி, விவசாயி, பொருள், அளவு, ஆரம்ப விலையைச் சொல்லுங்கள்.',
  several: () => 'ஒன்றுக்கு மேற்பட்ட விலை அல்லது பெயர் கேட்டது. சரியான பெயரையும் விலையையும் சொல்லுங்கள்.',
  unknownBuyer: () => 'வாங்குபவர் பெயர் புரியவில்லை. வாங்குபவர் யார்?',
  noBids: () => 'ஏலம் எதுவும் கேட்கவில்லை. வாங்குபவர் பெயரையும் விலையையும் சொல்லுங்கள்.',
  checkPrice: (d) => `விலையைச் சரிபாருங்கள். அதிகபட்ச ஏலம் ${d.high}. நீங்கள் சொன்னது ${d.said}. சரியான விலை என்ன?`,
  checkBuyer: (d) => `வாங்குபவரைச் சரிபாருங்கள். அதிகபட்ச ஏலம் ${d.high}. நீங்கள் சொன்னது ${d.said}. வாங்குபவர் யார்?`,
  checkSale: (d) => `விற்பனையைச் சரிபாருங்கள். அதிகபட்ச ஏலம் ${d.buyer}, ${d.price}. சரியான பெயரையும் விலையையும் சொல்லுங்கள்.`,
  askPrice: () => 'சரியான விலை என்ன?', askBuyer: () => 'வாங்குபவர் யார்?', needBuyer: () => 'வாங்குபவர் யார்?', needPrice: () => 'விலை என்ன?',
  needFarmer: () => 'விவசாயி யார்?', needProduct: () => 'என்ன பொருள்?', needQty: () => 'அளவு எவ்வளவு? எடுத்துக்காட்டு: 40 பெட்டி.',
  readBack: (d) => `எண் ${d.lot}. விவசாயி ${d.farmer}. ${d.product}, ${d.qty} ${d.units}. வாங்குபவர் ${d.buyer}. ஒரு ${d.unit} விலை ${d.price}. மொத்தம் ${d.total}. ${d.differs ? 'இது நான் கேட்ட அதிகபட்ச ஏலத்திலிருந்து வேறுபடுகிறது. ' : ''}சேமிக்கலாமா?`,
  change: () => 'எதை மாற்ற வேண்டும்?', onlyOne: () => 'ஒன்றை மட்டும் சொல்லுங்கள்.', sayYes: () => 'சேமிக்க “ஆம்” என்று சொல்லுங்கள், அல்லது மாற்றத்தைச் சொல்லுங்கள்.',
  saved: (d) => `சேமிக்கப்பட்டது. மொத்தம் ${d.total}. விவசாயிக்கு ${d.farmerGets}.`,
  reopened: () => 'ஏலம் மீண்டும் தொடங்கியது.', noSale: () => 'விற்பனை இல்லாமல் முடிக்கலாமா?', closed: () => 'விற்பனை இல்லாமல் முடிந்தது.', stillOpen: () => 'ஏலம் தொடர்கிறது.',
};

const hi = {
  hint: () => '“अगला सामान” बोलिए, फिर किसान, सामान, मात्रा और शुरुआती कीमत बताइए।',
  several: () => 'एक से ज़्यादा कीमत या नाम सुनाई दिए। सही नाम और कीमत बताइए।',
  unknownBuyer: () => 'खरीदार का नाम समझ नहीं आया। खरीदार कौन है?',
  noBids: () => 'कोई बोली नहीं सुनाई दी। खरीदार और कीमत बताइए।',
  checkPrice: (d) => `कीमत जाँचिए। सबसे ऊँची बोली ${d.high} थी, आपने ${d.said} कहा। सही कीमत क्या है?`,
  checkBuyer: (d) => `खरीदार जाँचिए। सबसे ऊँची बोली ${d.high} की थी, आपने ${d.said} कहा। खरीदार कौन है?`,
  checkSale: (d) => `बिक्री जाँचिए। सबसे ऊँची बोली ${d.buyer}, ${d.price} थी। सही नाम और कीमत बताइए।`,
  askPrice: () => 'सही कीमत क्या है?', askBuyer: () => 'सही खरीदार कौन है?', needBuyer: () => 'खरीदार कौन है?', needPrice: () => 'कीमत क्या है?',
  needFarmer: () => 'किसान कौन है?', needProduct: () => 'क्या बिक रहा है?', needQty: () => 'मात्रा कितनी है? जैसे, 40 डिब्बे।',
  readBack: (d) => `नंबर ${d.lot}. किसान ${d.farmer}. ${d.product}, ${d.qty} ${d.units}. खरीदार ${d.buyer}. एक ${d.unit} की कीमत ${d.price}. कुल ${d.total}. ${d.differs ? 'यह मेरी सुनी सबसे ऊँची बोली से अलग है। ' : ''}सेव करूँ?`,
  change: () => 'क्या बदलना है?', onlyOne: () => 'सिर्फ़ एक सही जवाब बोलिए।', sayYes: () => 'सेव करने के लिए “हाँ” बोलिए, या बदलाव बताइए।',
  saved: (d) => `सेव हो गया। कुल ${d.total}. किसान को ${d.farmerGets} मिलेंगे।`,
  reopened: () => 'बोली फिर से शुरू हो गई।', noSale: () => 'बिना बिक्री के बंद करूँ?', closed: () => 'बिना बिक्री के बंद हुआ।', stillOpen: () => 'बोली अभी जारी है।',
};

const ml = {
  hint: () => '“അടുത്ത സാധനം” എന്ന് പറഞ്ഞ ശേഷം കർഷകൻ, സാധനം, അളവ്, തുടക്ക വില എന്നിവ പറയൂ.',
  several: () => 'ഒന്നിലധികം വിലയോ പേരോ കേട്ടു. ശരിയായ പേരും വിലയും പറയൂ.',
  unknownBuyer: () => 'വാങ്ങുന്നയാളുടെ പേര് മനസ്സിലായില്ല. ആരാണ് വാങ്ങുന്നത്?',
  noBids: () => 'ലേലവിളി ഒന്നും കേട്ടില്ല. വാങ്ങുന്നയാളുടെ പേരും വിലയും പറയൂ.',
  checkPrice: (d) => `വില പരിശോധിക്കൂ. ഏറ്റവും ഉയർന്ന വിളി ${d.high}. നിങ്ങൾ പറഞ്ഞത് ${d.said}. ശരിയായ വില എത്ര?`,
  checkBuyer: (d) => `വാങ്ങുന്നയാളെ പരിശോധിക്കൂ. ഏറ്റവും ഉയർന്ന വിളി ${d.high}. നിങ്ങൾ പറഞ്ഞത് ${d.said}. ആരാണ് വാങ്ങുന്നത്?`,
  checkSale: (d) => `വിൽപ്പന പരിശോധിക്കൂ. ഏറ്റവും ഉയർന്ന വിളി ${d.buyer}, ${d.price}. ശരിയായ പേരും വിലയും പറയൂ.`,
  askPrice: () => 'ശരിയായ വില എത്ര?', askBuyer: () => 'ആരാണ് വാങ്ങുന്നത്?', needBuyer: () => 'ആരാണ് വാങ്ങുന്നത്?', needPrice: () => 'വില എത്ര?',
  needFarmer: () => 'കർഷകൻ ആരാണ്?', needProduct: () => 'എന്താണ് വിൽക്കുന്നത്?', needQty: () => 'അളവ് എത്ര? ഉദാഹരണം: 40 പെട്ടി.',
  readBack: (d) => `നമ്പർ ${d.lot}. കർഷകൻ ${d.farmer}. ${d.product}, ${d.qty} ${d.units}. വാങ്ങുന്നത് ${d.buyer}. ഒരു ${d.unit} വില ${d.price}. ആകെ ${d.total}. ${d.differs ? 'ഇത് ഞാൻ കേട്ട ഏറ്റവും ഉയർന്ന വിളിയിൽ നിന്ന് വ്യത്യസ്തമാണ്. ' : ''}സേവ് ചെയ്യട്ടെ?`,
  change: () => 'എന്താണ് മാറ്റേണ്ടത്?', onlyOne: () => 'ശരിയായ ഒന്ന് മാത്രം പറയൂ.', sayYes: () => 'സേവ് ചെയ്യാൻ “അതെ” എന്ന് പറയൂ, അല്ലെങ്കിൽ മാറ്റം പറയൂ.',
  saved: (d) => `സേവ് ചെയ്തു. ആകെ ${d.total}. കർഷകന് ${d.farmerGets}.`,
  reopened: () => 'ലേലം വീണ്ടും തുടങ്ങി.', noSale: () => 'വിൽപ്പന ഇല്ലാതെ അവസാനിപ്പിക്കട്ടെ?', closed: () => 'വിൽപ്പന ഇല്ലാതെ അവസാനിച്ചു.', stillOpen: () => 'ലേലം തുടരുന്നു.',
};

const te = {
  hint: () => '“తదుపరి వస్తువు” అని చెప్పి, రైతు, వస్తువు, పరిమాణం, ప్రారంభ ధర చెప్పండి.',
  several: () => 'ఒకటి కంటే ఎక్కువ ధరలు లేదా పేర్లు వినిపించాయి. సరైన పేరు, ధర చెప్పండి.',
  unknownBuyer: () => 'కొనుగోలుదారు పేరు అర్థం కాలేదు. కొనుగోలుదారు ఎవరు?',
  noBids: () => 'బిడ్‌లు వినిపించలేదు. కొనుగోలుదారు పేరు, ధర చెప్పండి.',
  checkPrice: (d) => `ధర సరిచూడండి. అత్యధిక బిడ్ ${d.high}. మీరు చెప్పింది ${d.said}. సరైన ధర ఎంత?`,
  checkBuyer: (d) => `కొనుగోలుదారును సరిచూడండి. అత్యధిక బిడ్ ${d.high}. మీరు చెప్పింది ${d.said}. కొనుగోలుదారు ఎవరు?`,
  checkSale: (d) => `అమ్మకం సరిచూడండి. అత్యధిక బిడ్ ${d.buyer}, ${d.price}. సరైన పేరు, ధర చెప్పండి.`,
  askPrice: () => 'సరైన ధర ఎంత?', askBuyer: () => 'కొనుగోలుదారు ఎవరు?', needBuyer: () => 'కొనుగోలుదారు ఎవరు?', needPrice: () => 'ధర ఎంత?',
  needFarmer: () => 'రైతు ఎవరు?', needProduct: () => 'ఏ వస్తువు?', needQty: () => 'పరిమాణం ఎంత? ఉదాహరణకు, 40 పెట్టెలు.',
  readBack: (d) => `నంబర్ ${d.lot}. రైతు ${d.farmer}. ${d.product}, ${d.qty} ${d.units}. కొనుగోలుదారు ${d.buyer}. ఒక్కో ${d.unit} ధర ${d.price}. మొత్తం ${d.total}. ${d.differs ? 'ఇది నేను విన్న అత్యధిక బిడ్‌కు భిన్నంగా ఉంది. ' : ''}సేవ్ చేయాలా?`,
  change: () => 'ఏమి మార్చాలి?', onlyOne: () => 'సరైనది ఒక్కటే చెప్పండి.', sayYes: () => 'సేవ్ చేయడానికి “అవును” చెప్పండి, లేదా మార్పు చెప్పండి.',
  saved: (d) => `సేవ్ అయింది. మొత్తం ${d.total}. రైతుకు ${d.farmerGets}.`,
  reopened: () => 'వేలం మళ్లీ మొదలైంది.', noSale: () => 'అమ్మకం లేకుండా ముగించాలా?', closed: () => 'అమ్మకం లేకుండా ముగిసింది.', stillOpen: () => 'వేలం కొనసాగుతోంది.',
};

const kn = {
  hint: () => '“ಮುಂದಿನ ವಸ್ತು” ಎಂದು ಹೇಳಿ, ನಂತರ ರೈತ, ವಸ್ತು, ಪ್ರಮಾಣ ಮತ್ತು ಆರಂಭಿಕ ಬೆಲೆ ಹೇಳಿ.',
  several: () => 'ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಬೆಲೆ ಅಥವಾ ಹೆಸರು ಕೇಳಿಸಿತು. ಸರಿಯಾದ ಹೆಸರು ಮತ್ತು ಬೆಲೆ ಹೇಳಿ.',
  unknownBuyer: () => 'ಖರೀದಿದಾರರ ಹೆಸರು ತಿಳಿಯಲಿಲ್ಲ. ಖರೀದಿದಾರ ಯಾರು?',
  noBids: () => 'ಯಾವುದೇ ಬಿಡ್ ಕೇಳಿಸಲಿಲ್ಲ. ಖರೀದಿದಾರರ ಹೆಸರು ಮತ್ತು ಬೆಲೆ ಹೇಳಿ.',
  checkPrice: (d) => `ಬೆಲೆ ಪರಿಶೀಲಿಸಿ. ಅತಿ ಹೆಚ್ಚಿನ ಬಿಡ್ ${d.high}. ನೀವು ಹೇಳಿದ್ದು ${d.said}. ಸರಿಯಾದ ಬೆಲೆ ಎಷ್ಟು?`,
  checkBuyer: (d) => `ಖರೀದಿದಾರರನ್ನು ಪರಿಶೀಲಿಸಿ. ಅತಿ ಹೆಚ್ಚಿನ ಬಿಡ್ ${d.high}. ನೀವು ಹೇಳಿದ್ದು ${d.said}. ಖರೀದಿದಾರ ಯಾರು?`,
  checkSale: (d) => `ಮಾರಾಟ ಪರಿಶೀಲಿಸಿ. ಅತಿ ಹೆಚ್ಚಿನ ಬಿಡ್ ${d.buyer}, ${d.price}. ಸರಿಯಾದ ಹೆಸರು ಮತ್ತು ಬೆಲೆ ಹೇಳಿ.`,
  askPrice: () => 'ಸರಿಯಾದ ಬೆಲೆ ಎಷ್ಟು?', askBuyer: () => 'ಖರೀದಿದಾರ ಯಾರು?', needBuyer: () => 'ಖರೀದಿದಾರ ಯಾರು?', needPrice: () => 'ಬೆಲೆ ಎಷ್ಟು?',
  needFarmer: () => 'ರೈತ ಯಾರು?', needProduct: () => 'ಯಾವ ವಸ್ತು?', needQty: () => 'ಪ್ರಮಾಣ ಎಷ್ಟು? ಉದಾಹರಣೆಗೆ, 40 ಪೆಟ್ಟಿಗೆ.',
  readBack: (d) => `ಸಂಖ್ಯೆ ${d.lot}. ರೈತ ${d.farmer}. ${d.product}, ${d.qty} ${d.units}. ಖರೀದಿದಾರ ${d.buyer}. ಒಂದು ${d.unit} ಬೆಲೆ ${d.price}. ಒಟ್ಟು ${d.total}. ${d.differs ? 'ಇದು ನಾನು ಕೇಳಿದ ಅತಿ ಹೆಚ್ಚಿನ ಬಿಡ್‌ಗಿಂತ ಬೇರೆಯಾಗಿದೆ. ' : ''}ಸೇವ್ ಮಾಡಲೇ?`,
  change: () => 'ಏನು ಬದಲಾಯಿಸಬೇಕು?', onlyOne: () => 'ಸರಿಯಾದ ಒಂದನ್ನು ಮಾತ್ರ ಹೇಳಿ.', sayYes: () => 'ಸೇವ್ ಮಾಡಲು “ಹೌದು” ಎಂದು ಹೇಳಿ, ಅಥವಾ ಬದಲಾವಣೆ ಹೇಳಿ.',
  saved: (d) => `ಸೇವ್ ಆಗಿದೆ. ಒಟ್ಟು ${d.total}. ರೈತರಿಗೆ ${d.farmerGets}.`,
  reopened: () => 'ಹರಾಜು ಮತ್ತೆ ಪ್ರಾರಂಭವಾಯಿತು.', noSale: () => 'ಮಾರಾಟವಿಲ್ಲದೆ ಮುಗಿಸಲೇ?', closed: () => 'ಮಾರಾಟವಿಲ್ಲದೆ ಮುಗಿಯಿತು.', stillOpen: () => 'ಹರಾಜು ಮುಂದುವರಿದಿದೆ.',
};

const ALL = { en, ta, hi, ml, te, kn };
const UNITS = { box: 'boxes', bag: 'bags', kg: 'kg' };

/** Returns one reply in the chosen language, with known names, products and units translated. */
export function reply(lang, key, data = {}) {
  const d = { ...data };
  if (lang !== 'en') {
    for (const k of ['farmer', 'product', 'buyer']) if (d[k]) d[k] = localWord(d[k], lang);
    if (key === 'checkBuyer') for (const k of ['high', 'said']) d[k] = localWord(d[k], lang);
    if (d.unit && UNITS[d.unit]) d.unit = d.units = localWord(UNITS[d.unit], lang);
  }
  return (ALL[lang]?.[key] ?? en[key])(d);
}
