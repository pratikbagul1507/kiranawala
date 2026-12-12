export const LANGUAGES = {
  en: 'English', hi: 'हिंदी', mr: 'मराठी', gu: 'ગુજરાતી', ta: 'தமிழ்', te: 'తెలుగు', kn: 'ಕನ್ನಡ',
  bn: 'বাংলা', pa: 'ਪੰਜਾਬੀ', ml: 'മലയാളം', or: 'ଓଡ଼ିଆ', as: 'অসমীয়া',
};
const STATE_LANG = {
  maharashtra: 'mr', goa: 'mr', gujarat: 'gu', 'tamil nadu': 'ta', 'andhra pradesh': 'te', telangana: 'te', karnataka: 'kn',
  'west bengal': 'bn', tripura: 'bn', punjab: 'pa', kerala: 'ml', odisha: 'or', assam: 'as',
  delhi: 'hi', 'uttar pradesh': 'hi', 'madhya pradesh': 'hi', rajasthan: 'hi', bihar: 'hi', haryana: 'hi',
  jharkhand: 'hi', chhattisgarh: 'hi', uttarakhand: 'hi', 'himachal pradesh': 'hi',
};
export const languageForState = (state = '') => STATE_LANG[state.trim().toLowerCase()] || 'en';
