// Landmark silhouettes for the 16 properties, in clockwise board order.
const landmarks = {
  'Foundry Row': '<path fill="#9c6453" d="M9 54V32l17-10v10l18-10v10h31v22Z"/><path fill="#755c53" d="M62 32l2-20h8l2 20m8 22V5h8v49"/><path stroke="#f8ce8e" stroke-width="5" d="M18 43h10m9 0h10m9 0h10"/>',
  'Canal Works': '<path fill="#648994" d="M0 49h100v15H0Z"/><path fill="#bd8969" d="M10 49V28l14-14 16 14h38v21H66V35H47v14Z"/><path fill="#694f45" d="M7 29 24 11l21 18Z"/><path stroke="#f4daac" stroke-width="3" d="M20 35h8m-8 7h8"/><path stroke="#b6ddd6" d="M8 56h32m27 3h23"/>',
  'Juniper Lane': '<path fill="#af7d63" d="M22 53V35l16-14 16 14v18m8 0V32l12-11 13 11v21"/><path fill="#f0ca9c" d="M36 53V40h8v13m28-13h7v8h-7Z"/><path fill="#597c59" d="M6 50 16 19l10 31M77 53l12-35 11 35Z"/>',
  'Botanic Walk': '<path fill="#669889" d="M15 54V38Q15 15 50 15t35 23v16Z"/><path fill="none" stroke="#f1e4b9" stroke-width="2" d="M15 53V38Q15 15 50 15t35 23v15M30 54V38q0-23 20-23t20 23v16M50 15v39M15 39h70"/><path fill="#486d52" d="M0 54q9-19 20 0m62 0q10-21 18 0"/>',
  'Lantern Market': '<path fill="#b07855" d="M12 27h76v27H12Z"/><path fill="#e5a75e" d="M4 32 17 17h66l13 15Z"/><path fill="#a95349" d="m15 32 10-15h10l-5 15m12 0 3-15h10l3 15m12 0-5-15h10l10 15"/><path fill="#f9d99b" d="M20 40h14v10H20m23-10h14v10H43m23-10h14v10H66"/>',
  'Exchange Square': '<path fill="#b38257" d="M13 53h74v5H13m5-28h64v23H18Z"/><path fill="#ebc593" d="M12 30 50 11l38 19Z"/><path stroke="#f5dcaf" stroke-width="5" d="M25 32v20m16-20v20m18-20v20m16-20v20"/><circle cx="50" cy="23" r="4" fill="#93674c"/>',
  'Marina Point': '<path fill="#5d9eab" d="M0 47q25-4 50 0t50 0v17H0Z"/><path fill="#fff0c8" d="M50 11v35H27Zm4 11 15 24H54Z"/><path fill="#965e4d" d="M21 47h57l-9 10H33Z"/><path stroke="#c2e3d7" d="M5 54h17m58 5h16"/>',
  'Harbor Quay': '<path fill="#5698aa" d="M0 46h100v18H0Z"/><path fill="none" stroke="#805f4d" stroke-width="3" d="M4 48h92M21 49V12m58 37V12M21 13q30 54 58 0M4 40q9-9 17-27m58 0q8 18 17 27"/><path stroke="#c1e4d8" d="M5 56h27m34 3h26"/>',
  'Gallery Lane': '<path fill="#b8756d" d="M10 28h80v26H10Z"/><path fill="#e5b19b" d="m7 28 14-12h59l13 12Z"/><path fill="#725b62" d="M21 52V39a5 5 0 0 1 10 0v13m13 0V37a6 6 0 0 1 12 0v15m13 0V39a5 5 0 0 1 10 0v13"/>',
  'Opera Terrace': '<path fill="#a87072" d="M13 33h74v22H13Z"/><path fill="#f4d9c0" d="M19 33q5-24 31-24t31 24Zm-9 21h80v4H10Z"/><path stroke="#f0c6a6" stroke-width="4" d="M23 37v16m14-16v16m13-16v16m13-16v16m14-16v16"/>',
  'Circuit Avenue': '<path fill="#616f9c" d="M11 54V26h22v28m5 0V12h25v42m5 0V30h21v24Z"/><path stroke="#d4d5eb" stroke-width="3" d="M17 33h10m-10 7h10m-10 7h10m17-28h12m-12 8h12m-12 8h12m-12 8h12m18-7h9m-9 7h9"/>',
  'Innovation Park': '<path fill="#6e75a2" d="M14 54V29l35-13 36 13v25Z"/><path fill="#bfcee5" d="M49 21 18 32h62Z"/><path fill="#a4b9da" d="M21 35h14v13H21m21-13h15v13H42m22-13h14v13H64"/><path fill="#547e69" d="M0 56q12-19 23 0m57 0q12-18 20 0"/>',
  'Civic Plaza': '<path fill="#ac8a76" d="M12 54V35h76v19Z"/><path fill="#e8c9a6" d="M31 35Q31 14 50 14t19 21Z"/><path stroke="#705c57" stroke-width="2" d="M50 14V6m0 0h12"/><path stroke="#ebd5b0" stroke-width="5" d="M22 39v14m14-14v14m14-14v14m14-14v14m14-14v14"/>',
  'Embassy Row': '<path fill="#a17b66" d="M13 54V26h74v28Z"/><path fill="#d8b48e" d="M9 28 50 11l41 17Z"/><path fill="#66554f" d="M43 54V40a7 7 0 0 1 14 0v14"/><path stroke="#edd4ad" stroke-width="5" d="M21 34h10m-10 10h10m38-10h10m-10 10h10"/>',
  'Summit Tower': '<path fill="#618d92" d="M10 55V35h20v20m7 0V22h8V12h11v10h8v33m6 0V32h20v23Z"/><path stroke="#779ca3" stroke-width="2" d="M50 13V3"/><path stroke="#d7e6d2" stroke-width="3" d="M16 42h8m-8 7h8m19-20h15m-15 8h15m-15 8h15m18-5h8m-8 8h8"/>',
  'Crown Boulevard': '<path fill="#7b8e87" d="M10 54V27h9v-7h10v7h10v27m22 0V27h10v-7h10v7h9v27Z"/><path fill="#50878b" d="M35 54V20l7-7h16l7 7v34Z"/><path fill="#e8cf89" d="m43 14-4-9 9 3 2-6 3 6 8-3-4 9Z"/><path stroke="#d4e2ca" stroke-width="3" d="M17 36h15m-15 8h15m11-19h14m-14 8h14m-14 8h14m12-5h14m-14 8h14"/>',
};

const sky = {
  industrial: '#e3b393', garden: '#c1d5a0', market: '#ecd09b', waterfront: '#abd3d9',
  arts: '#dfb8c7', tech: '#c5c4e0', civic: '#c0cce1', skyline: '#aed6ca',
};

export function cityArt(tile) {
  const illustration = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  illustration.setAttribute('viewBox', '0 0 100 64');
  illustration.setAttribute('class', 'city-art');
  illustration.setAttribute('aria-hidden', 'true');
  illustration.setAttribute('focusable', 'false');
  illustration.innerHTML = `
    <rect width="100" height="64" fill="${sky[tile.district]}"/>
    <circle cx="82" cy="13" r="9" fill="#fff0bf"/>
    <path fill="#f9ebd8" opacity=".65" d="M6 16q8-8 17 0h13v2H6Zm54 11q6-5 12 0h13v2H60Z"/>
    <path fill="#a2ad83" d="M0 50q21-11 47 0t53 0v14H0Z"/>
    <path fill="#798e70" d="M0 53q26-4 50 2t50-3v12H0Z"/>
    ${landmarks[tile.name]}
  `;
  return illustration;
}
