// Landmark and service silhouettes for the board properties.
const landmarks = {
  'Puri': '<path fill="#bd8767" d="M11 54V40h18V28h10L46 8h8l7 20h10v12h18v14Z"/><path stroke="#efd2a4" stroke-width="2" d="M32 32h36m-42 7h48M15 46h70M42 21h16"/><path fill="#735145" d="M45 54V44a5 5 0 0 1 10 0v10"/><path stroke="#af5547" stroke-width="2" d="M50 9V3h13"/>',
  'Bhubaneswar': '<path fill="#bf9274" d="M12 54V41h15l4-9h12l4-16h8l5 16h13l7 9h8v13Z"/><path fill="#9b7059" d="M44 31q0-18 7-24 7 6 9 24Zm-17 9 6-12 6 12m29 0 5-12 6 12"/><path stroke="#f3d6ad" stroke-width="2" d="M35 36h32M20 45h59M47 20h10m-11 6h13"/><path fill="#705445" d="M47 54V44a4 4 0 0 1 8 0v10"/>',
  'Kolkata': '<path fill="#eee0bd" d="M10 54V36h23q0-26 17-26t17 26h23v18Z"/><path stroke="#a38473" stroke-width="3" d="M19 39v13m12-13v13m13-13v13m12-13v13m13-13v13m12-13v13"/><path stroke="#866a63" stroke-width="2" d="M50 12V5"/>',
  'Guwahati': '<path fill="#728d72" d="M0 55 21 26l13 13L57 15l43 40Z"/><path fill="#678ca3" d="M0 53q30-6 50 1t50-1v11H0Z"/><path fill="#bd7c64" d="M37 47V33h25v14Z"/><path fill="#905a50" d="M35 33 50 19l14 14Z"/><path stroke="#cee1d8" d="M4 58h36m23 3h28"/>',
  'Patna': '<path fill="#b07855" d="M12 27h76v27H12Z"/><path fill="#e5a75e" d="M4 32 17 17h66l13 15Z"/><path fill="#a95349" d="m15 32 10-15h10l-5 15m12 0 3-15h10l3 15m12 0-5-15h10l10 15"/><path fill="#f9d99b" d="M20 40h14v10H20m23-10h14v10H43m23-10h14v10H66"/>',
  'Lucknow': '<path fill="#b38257" d="M13 53h74v5H13m5-28h64v23H18Z"/><path fill="#ebc593" d="M12 30 50 11l38 19Z"/><path stroke="#f5dcaf" stroke-width="5" d="M25 32v20m16-20v20m18-20v20m16-20v20"/><circle cx="50" cy="23" r="4" fill="#93674c"/>',
  'Jaipur': '<path fill="#c57968" d="M10 54V34h9V25h12v-7h12V9h14v9h12v7h12v9h9v20Z"/><path stroke="#f0c7a3" stroke-width="3" d="M17 45h66m-55-9h44m-33-9h22m-16-9h10"/><path fill="#785754" d="M45 54V43a5 5 0 0 1 10 0v11"/>',
  'Delhi': '<path fill="#c39872" d="M22 54V17h56v37H61V37a11 11 0 0 0-22 0v17Z"/><path fill="#dcbb90" d="M18 14h64v7H18m8-14h48v7H26Z"/><path stroke="#e7c89f" stroke-width="2" d="M28 24v27m44-27v27"/>',
  'Ahmedabad': '<path fill="#b8756d" d="M10 28h80v26H10Z"/><path fill="#e5b19b" d="m7 28 14-12h59l13 12Z"/><path fill="#725b62" d="M21 52V39a5 5 0 0 1 10 0v13m13 0V37a6 6 0 0 1 12 0v15m13 0V39a5 5 0 0 1 10 0v13"/>',
  'Surat': '<path fill="#ddf5ed" d="M18 27 34 12h32l16 15-32 29Z"/><path fill="none" stroke="#588e97" stroke-width="2" d="M18 27h64M34 12l7 15 9 29 9-29 7-15"/>',
  'Pune': '<path fill="#a27962" d="M7 54V33h7v-6h9v6h10v-9h9v-8h16v8h9v9h10v-6h9v6h7v21Z"/><path fill="#6f5148" d="M42 54V42a8 8 0 0 1 16 0v12Z"/><path stroke="#d9b594" stroke-width="3" d="M15 43h15m40 0h15"/>',
  'Mumbai': '<path fill="#60999e" d="M0 52h100v12H0Z"/><path fill="#b58c71" d="M16 54V26h13v-8h42v8h13v28H62V40a12 12 0 0 0-24 0v14Z"/><path fill="#9b725f" d="M26 18 33 9l7 9m20 0 7-9 7 9"/><path stroke="#e3c39d" stroke-width="3" d="M21 34h10m38 0h10"/>',
  'Kochi': '<path fill="#5d9eab" d="M0 47q25-4 50 0t50 0v17H0Z"/><path fill="#965e4d" d="M14 46h74l-12 11H30Z"/><path fill="#d5b588" d="M23 46V34h55v12Z"/><path fill="#ad805b" d="M19 34q29-31 63 0Z"/><path stroke="#725847" stroke-width="2" d="M34 36v9m15-9v9m15-9v9"/>',
  'Chennai': '<path fill="#c38c69" d="M12 54v-8h8v-8h6v-8h6v-8h7v-8h22v8h7v8h6v8h6v8h8v8Z"/><path stroke="#e9c9a1" stroke-width="3" d="M32 29h36m-42 8h48m-54 8h60M39 21h22"/><path fill="#765849" d="M44 54V44a6 6 0 0 1 12 0v10"/>',
  'Hyderabad': '<path fill="#c2a2a0" d="M20 54V20h9v9h13v-6h16v6h13v-9h9v34H60V42q-10-17-20 0v12Z"/><path fill="#ab8183" d="M19 20V11l5-6 6 6v9m40 0V11l5-6 6 6v9M40 23l10-10 10 10"/><path stroke="#f2d2c1" stroke-width="3" d="M26 33v14m48-14v14"/>',
  'Bengaluru': '<path fill="#7b8e87" d="M10 54V27h9v-7h10v7h10v27m22 0V27h10v-7h10v7h9v27Z"/><path fill="#50878b" d="M35 54V20l7-7h16l7 7v34Z"/><path fill="#e8cf89" d="m43 14-4-9 9 3 2-6 3 6 8-3-4 9Z"/><path stroke="#d4e2ca" stroke-width="3" d="M17 36h15m-15 8h15m11-19h14m-14 8h14m-14 8h14m12-5h14m-14 8h14"/>',
  'Varanasi': '<path fill="#6aa1ad" d="M0 48h100v16H0Z"/><path fill="#c49870" d="M7 48V28h15l7-12 9 12h14v9h15v11Z"/><path stroke="#eadaac" stroke-width="3" d="M12 34h33M15 42h44m16 13h16"/>',
  'Amritsar': '<path fill="#6b9ca3" d="M0 51h100v13H0Z"/><path fill="#d2a44f" d="M17 51V33h16q1-19 17-20 16 1 17 20h16v18Z"/><path stroke="#f5da8d" stroke-width="3" d="M26 38v12m12-12v12m12-12v12m12-12v12m12-12v12"/>',
  'Indore': '<path fill="#a97c63" d="M18 54V29h9v-7h16v-7h14v7h16v7h9v25Z"/><path fill="#dab593" d="M14 31h72v5H14Z"/><path fill="#714f47" d="M42 54V44a8 8 0 0 1 16 0v10Z"/>',
  'Thiruvananthapuram': '<path fill="#b68e64" d="M11 54v-7h9v-8h7v-8h8v-7h7v-9h16v9h7v7h8v8h7v8h9v7Z"/><path stroke="#efd5a4" stroke-width="2" d="M19 46h62M27 38h46m-38-8h30m-24-7h18"/><path fill="#715646" d="M44 54V43h12v11Z"/>',
  'Metro Network': '<path fill="#687d92" d="M10 52h80v4H10Z"/><rect x="15" y="27" width="70" height="24" rx="9" fill="#b66155"/><path stroke="#f2e2bb" stroke-width="7" d="M26 36h10m8 0h10m8 0h10"/>',
  'Regional Airports': '<path fill="#e9e3ce" d="M14 34h29L57 13h7l-5 21h20l8-7h5l-4 14H14Z"/><path stroke="#68828a" stroke-width="3" d="M9 53h82"/>',
  'Highway Authority': '<path fill="#657983" d="M14 64 45 33h11l30 31Z"/><path stroke="#eee1ad" stroke-width="2" stroke-dasharray="4 5" d="M50 36v28"/>',
  'Coastal Freight': '<path fill="#6aa0b0" d="M0 43h100v21H0Z"/><path fill="#805c53" d="M11 43h80L77 55H23Z"/><path fill="#bc8e68" d="M22 29h17v14H22m19-14h17v14H41m19-14h17v14H60"/>',
  'Fibre Network': '<path stroke="#596e9c" stroke-width="3" d="M20 42 50 17l31 25m-61 0h61"/><g fill="#616d96"><circle cx="20" cy="42" r="8"/><circle cx="50" cy="17" r="8"/><circle cx="81" cy="42" r="8"/></g>',
  'Solar Grid': '<path fill="#4c6d9a" d="M14 28h62l12 23H25Z"/><path stroke="#acc5dd" stroke-width="2" d="m31 28 11 23m9-23 11 23m-42-11h63"/>',
};

const sky = { red: '#e9b9a6', gold: '#ecd19c', green: '#b5d4ae', blue: '#b9d2e8' };

export function cityArt(tile) {
  const illustration = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  illustration.setAttribute('viewBox', '0 0 100 64');
  illustration.setAttribute('class', 'city-art');
  illustration.setAttribute('aria-hidden', 'true');
  illustration.setAttribute('focusable', 'false');
  illustration.innerHTML = `
    <rect width="100" height="64" fill="${sky[tile.district] ?? '#b9d6d5'}"/>
    <circle cx="82" cy="13" r="9" fill="#fff0bf"/>
    <path fill="#f9ebd8" opacity=".65" d="M6 16q8-8 17 0h13v2H6Zm54 11q6-5 12 0h13v2H60Z"/>
    <path fill="#a2ad83" d="M0 50q21-11 47 0t53 0v14H0Z"/>
    <path fill="#798e70" d="M0 53q26-4 50 2t50-3v12H0Z"/>
    ${landmarks[tile.name]}
  `;
  return illustration;
}
