// Saaras v4 understands all 23; Bulbul v4 Flash speaks 11 of them. Others get on-screen questions only.
// betaVoice: speaker for Sarvam's latest TTS model (Beta Testers track); Malayalam and Odia borrow a voice, which the model allows.
export const languages = [
  { code: "en-IN", name: "English", native: "English", voice: "neha_en_customer", betaVoice: "neha_en_customer" },
  { code: "hi-IN", name: "Hindi", native: "हिन्दी", voice: "aarti_hi_customer", betaVoice: "aarti_hi_customer" },
  { code: "bn-IN", name: "Bengali", native: "বাংলা", voice: "roopa_bn_conversational", betaVoice: "roopa_bn_conversational" },
  { code: "te-IN", name: "Telugu", native: "తెలుగు", voice: "kavitha_te_conversation", betaVoice: "kavitha_te_conversation" },
  { code: "mr-IN", name: "Marathi", native: "मराठी", voice: "nilesh_mr_conversation", betaVoice: "nilesh_mr_conversation" },
  { code: "ta-IN", name: "Tamil", native: "தமிழ்", voice: "nila_ta_customer", betaVoice: "gokul_ta_narration" },
  { code: "gu-IN", name: "Gujarati", native: "ગુજરાતી", voice: "pooja_gu_customer", betaVoice: "pooja_gu_customer" },
  { code: "kn-IN", name: "Kannada", native: "ಕನ್ನಡ", voice: "sahana_kn_customer", betaVoice: "chaitra_kn_conversation" },
  { code: "ml-IN", name: "Malayalam", native: "മലയാളം", voice: "sreejith_ml_customer", betaVoice: "pooja_te_conversation" },
  { code: "od-IN", name: "Odia", native: "ଓଡ଼ିଆ", voice: "ipsita_or_customer", betaVoice: "pooja_te_conversation" },
  { code: "pa-IN", name: "Punjabi", native: "ਪੰਜਾਬੀ", voice: "jaspal_pa_banking", betaVoice: "jaspal_pa_banking" },
  { code: "as-IN", name: "Assamese", native: "অসমীয়া", voice: null, betaVoice: null },
  { code: "ur-IN", name: "Urdu", native: "اردو", voice: null, betaVoice: null },
  { code: "ne-IN", name: "Nepali", native: "नेपाली", voice: null, betaVoice: null },
  { code: "kok-IN", name: "Konkani", native: "कोंकणी", voice: null, betaVoice: null },
  { code: "ks-IN", name: "Kashmiri", native: "کٲشُر", voice: null, betaVoice: null },
  { code: "sd-IN", name: "Sindhi", native: "सिन्धी", voice: null, betaVoice: null },
  { code: "sa-IN", name: "Sanskrit", native: "संस्कृतम्", voice: null, betaVoice: null },
  { code: "sat-IN", name: "Santali", native: "ᱥᱟᱱᱛᱟᱲᱤ", voice: null, betaVoice: null },
  { code: "mni-IN", name: "Manipuri", native: "ꯃꯤꯇꯩꯂꯣꯟ", voice: null, betaVoice: null },
  { code: "brx-IN", name: "Bodo", native: "बड़ो", voice: null, betaVoice: null },
  { code: "mai-IN", name: "Maithili", native: "मैथिली", voice: null, betaVoice: null },
  { code: "doi-IN", name: "Dogri", native: "डोगरी", voice: null, betaVoice: null },
] as const;

export type Lang = (typeof languages)[number]["code"];
export const language = (code: string) => languages.find((l) => l.code === code);
