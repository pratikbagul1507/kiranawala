export const strongPassword = (p = '') =>
  p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9]/.test(p);

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// returns { field: message } — empty when valid
export function validateRegistration(b, role) {
  const e = {};
  const req = (k, label) => { if (!String(b[k] ?? '').trim()) e[k] = `${label} is required`; };
  req('firstName', 'First name'); req('lastName', 'Last name'); req('mobile', 'Mobile number');
  req('email', 'Email'); req('password', 'Password'); req('lat', 'Map location'); req('lng', 'Map location');
  if (role === 'owner') { req('shopName', 'Shop name'); req('shopAddress', 'Shop address'); }
  else req('address', 'Home address');
  if (!e.mobile && !/^[6-9]\d{9}$/.test(b.mobile)) e.mobile = 'Enter a valid 10-digit Indian mobile number';
  if (!e.email && !emailRe.test(b.email)) e.email = 'Enter a valid email address';
  if (!e.password && !strongPassword(b.password))
    e.password = 'Min 8 characters with uppercase, lowercase, number and special character';
  if (!e.lat && (isNaN(+b.lat) || isNaN(+b.lng))) e.lat = 'Select your location on the map';
  return e;
}
