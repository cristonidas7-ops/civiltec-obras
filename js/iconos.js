// Dibujos sencillos de herramientas (estilo plano). Todos en un cuadro de 120 x 120.
const R = '#EE6B57', R2 = '#D4513E', N = '#3F4246', N2 = '#2A2C2F', A = '#F5BF45', G = '#B9BEC4', G2 = '#8C939B', B = '#FFFFFF';

const svg = (cuerpo) => `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">${cuerpo}</svg>`;

export const ICONOS = {
  pulidora: { nombre: 'Pulidora', svg: svg(`<g transform="translate(9 4) scale(.86)">
    <g transform="rotate(32 60 60)">
      <rect x="42" y="50" width="58" height="20" rx="8" fill="${R}"/>
      <rect x="66" y="54" width="16" height="3" rx="1.5" fill="${R2}"/><rect x="66" y="60" width="16" height="3" rx="1.5" fill="${R2}"/>
      <rect x="96" y="51" width="16" height="18" rx="6" fill="${N}"/>
      <path d="M42 50 L24 40 L24 80 L42 70 Z" fill="${N}"/>
      <path d="M27 44 L36 48 M27 76 L36 72" stroke="${G2}" stroke-width="2"/>
      <rect x="15" y="34" width="10" height="52" rx="3" fill="${A}"/>
      <rect x="50" y="14" width="10" height="38" rx="5" fill="${N}"/>
      <path d="M112 60 q12 2 10 14 q-2 10 8 14" stroke="${N}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    </g></g>`) },

  taladro: { nombre: 'Taladro', svg: svg(`
    <rect x="22" y="30" width="62" height="26" rx="10" fill="${R}"/>
    <rect x="84" y="36" width="10" height="14" rx="3" fill="${N}"/>
    <rect x="94" y="41" width="18" height="4" rx="2" fill="${G2}"/>
    <path d="M40 54 L60 54 L56 92 L36 92 Z" fill="${N}"/>
    <rect x="28" y="90" width="38" height="16" rx="4" fill="${A}"/>
    <rect x="58" y="58" width="6" height="10" rx="2" fill="${N2}"/>
    <rect x="30" y="38" width="20" height="4" rx="2" fill="${R2}"/><rect x="30" y="45" width="20" height="4" rx="2" fill="${R2}"/>`) },

  rotomartillo: { nombre: 'Rotomartillo', svg: svg(`
    <rect x="14" y="40" width="70" height="26" rx="8" fill="${R}"/>
    <rect x="84" y="45" width="12" height="16" rx="3" fill="${N}"/>
    <rect x="96" y="50" width="20" height="6" rx="3" fill="${G2}"/>
    <path d="M14 46 Q2 70 18 92 L34 92 Q24 74 30 64 L30 66 L14 66 Z" fill="${N}"/>
    <rect x="66" y="64" width="9" height="34" rx="4.5" fill="${N}"/>
    <rect x="30" y="47" width="30" height="4" rx="2" fill="${R2}"/><rect x="30" y="55" width="30" height="4" rx="2" fill="${R2}"/>`) },

  esmeril: { nombre: 'Pulidora angular', svg: svg(`
    <rect x="10" y="48" width="64" height="22" rx="10" fill="${R}"/>
    <rect x="24" y="54" width="24" height="3" rx="1.5" fill="${R2}"/><rect x="24" y="61" width="24" height="3" rx="1.5" fill="${R2}"/>
    <rect x="72" y="44" width="20" height="30" rx="5" fill="${N}"/>
    <rect x="76" y="74" width="12" height="8" fill="${N2}"/>
    <ellipse cx="82" cy="86" rx="28" ry="7" fill="${G}"/>
    <path d="M58 84 A28 7 0 0 1 106 80 L106 76 A28 9 0 0 0 58 80 Z" fill="${A}"/>
    <rect x="80" y="22" width="8" height="24" rx="4" fill="${N}"/>`) },

  sierra: { nombre: 'Sierra circular', svg: svg(`
    <circle cx="58" cy="70" r="32" fill="${G}" stroke="${G2}" stroke-width="5" stroke-dasharray="5 4"/>
    <circle cx="58" cy="70" r="6" fill="${G2}"/>
    <path d="M22 70 A36 36 0 0 1 94 70 L94 64 A36 36 0 0 0 22 64 Z" fill="${A}"/>
    <path d="M26 64 A32 32 0 0 1 90 64 L82 36 L44 36 Z" fill="${R}"/>
    <path d="M60 36 Q66 14 92 20 L96 30 Q76 28 74 40 Z" fill="${N}"/>
    <rect x="12" y="62" width="96" height="6" rx="3" fill="${N}"/>`) },

  caladora: { nombre: 'Caladora', svg: svg(`
    <path d="M22 62 L22 40 Q22 24 40 24 L84 24 Q98 24 98 40 L98 62 Z" fill="${R}"/>
    <path d="M38 40 L84 40 Q86 40 86 44 L86 50 L38 50 Z" fill="${B}" opacity=".9"/>
    <rect x="18" y="62" width="84" height="12" rx="3" fill="${N}"/>
    <rect x="28" y="74" width="5" height="30" fill="${G2}"/>
    <rect x="92" y="34" width="10" height="16" rx="3" fill="${N}"/>`) },

  lijadora: { nombre: 'Lijadora', svg: svg(`
    <path d="M24 70 Q24 36 60 34 Q96 36 96 70 Z" fill="${R}"/>
    <ellipse cx="60" cy="38" rx="16" ry="8" fill="${N}"/>
    <rect x="18" y="70" width="84" height="12" rx="4" fill="${N}"/>
    <rect x="16" y="82" width="88" height="10" rx="3" fill="${A}"/>
    <rect x="44" y="50" width="32" height="4" rx="2" fill="${R2}"/>`) },

  pistolaPintura: { nombre: 'Pistola de pintura', svg: svg(`
    <rect x="30" y="34" width="56" height="20" rx="8" fill="${R}"/>
    <rect x="86" y="40" width="20" height="8" rx="3" fill="${G2}"/>
    <path d="M42 52 L58 52 L52 96 L36 96 Z" fill="${N}"/>
    <path d="M60 54 L68 54 L68 70 Q60 72 60 64 Z" fill="${N2}"/>
    <rect x="50" y="10" width="26" height="26" rx="6" fill="${G}"/>
    <rect x="54" y="14" width="18" height="6" rx="2" fill="${A}"/>`) },

  cortadora: { nombre: 'Cortadora de cerámica', svg: svg(`
    <rect x="8" y="74" width="104" height="14" rx="3" fill="${N}"/>
    <rect x="18" y="64" width="62" height="10" fill="${A}"/>
    <rect x="12" y="54" width="96" height="5" rx="2.5" fill="${G2}"/>
    <rect x="12" y="44" width="5" height="30" fill="${G2}"/><rect x="103" y="44" width="5" height="30" fill="${G2}"/>
    <rect x="62" y="40" width="18" height="18" rx="4" fill="${R}"/>
    <rect x="68" y="12" width="7" height="32" rx="3.5" fill="${R}"/>
    <rect x="64" y="8" width="15" height="8" rx="4" fill="${N}"/>`) },

  mezcladora: { nombre: 'Mezcladora', svg: svg(`
    <g transform="rotate(-20 56 52)">
      <path d="M26 36 L86 30 L92 74 L30 82 Z" fill="${R}"/>
      <ellipse cx="28" cy="59" rx="8" ry="23" fill="${R2}"/>
      <ellipse cx="28" cy="59" rx="4" ry="16" fill="${N2}"/>
      <rect x="44" y="34" width="6" height="44" fill="${R2}"/><rect x="66" y="31" width="6" height="45" fill="${R2}"/>
    </g>
    <path d="M58 70 L40 104 M58 70 L84 104" stroke="${N}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="40" cy="104" r="9" fill="${N}"/><circle cx="40" cy="104" r="3" fill="${G}"/>
    <circle cx="86" cy="104" r="9" fill="${N}"/><circle cx="86" cy="104" r="3" fill="${G}"/>`) },

  carretilla: { nombre: 'Carretilla', svg: svg(`
    <path d="M14 46 L92 46 L80 78 L30 78 Z" fill="${R}"/>
    <rect x="14" y="42" width="80" height="7" rx="3" fill="${R2}"/>
    <path d="M30 78 L112 60" stroke="${G2}" stroke-width="5" stroke-linecap="round"/>
    <path d="M44 78 L38 100 M70 78 L74 100" stroke="${G2}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="22" cy="92" r="14" fill="${N}"/><circle cx="22" cy="92" r="5" fill="${G}"/>`) },

  escalera: { nombre: 'Escalera', svg: svg(`
    <path d="M46 10 L22 110 M58 10 L86 110" stroke="${A}" stroke-width="8" stroke-linecap="round"/>
    <path d="M42 28 L62 28 M37 48 L67 48 M32 68 L72 68 M27 88 L77 88" stroke="${N}" stroke-width="6" stroke-linecap="round"/>
    <rect x="42" y="6" width="20" height="8" rx="3" fill="${R}"/>`) },

  andamio: { nombre: 'Andamio', svg: svg(`
    <g stroke="${G2}" stroke-width="5" stroke-linecap="round" fill="none">
      <path d="M24 14 V108 M96 14 V108 M24 22 H96 M24 60 H96 M24 22 L96 60 M24 60 L96 98"/>
    </g>
    <rect x="16" y="54" width="88" height="9" rx="2" fill="${R}"/>
    <rect x="16" y="94" width="88" height="9" rx="2" fill="${R}"/>
    <circle cx="24" cy="110" r="5" fill="${N}"/><circle cx="96" cy="110" r="5" fill="${N}"/>`) },

  nivelLaser: { nombre: 'Nivel láser', svg: svg(`
    <path d="M60 50 L4 30 M60 50 L116 30 M60 50 L60 6" stroke="${R}" stroke-width="2.5" opacity=".8"/>
    <rect x="34" y="44" width="52" height="46" rx="8" fill="${A}"/>
    <rect x="44" y="52" width="32" height="18" rx="4" fill="${N}"/>
    <circle cx="60" cy="61" r="5" fill="${R}"/>
    <rect x="42" y="90" width="36" height="8" rx="2" fill="${N}"/>
    <path d="M50 98 L40 116 M70 98 L80 116 M60 98 V116" stroke="${G2}" stroke-width="4" stroke-linecap="round"/>`) },

  nivel: { nombre: 'Nivel de burbuja', svg: svg(`
    <rect x="6" y="48" width="108" height="24" rx="4" fill="${A}"/>
    <rect x="48" y="53" width="24" height="14" rx="7" fill="${N}"/>
    <rect x="52" y="56" width="16" height="8" rx="4" fill="#8BD17C"/>
    <circle cx="20" cy="60" r="5" fill="${N}"/><circle cx="100" cy="60" r="5" fill="${N}"/>`) },

  extension: { nombre: 'Extensión eléctrica', svg: svg(`
    <circle cx="54" cy="56" r="38" fill="${R}"/>
    <circle cx="54" cy="56" r="26" fill="${N}"/>
    <circle cx="54" cy="56" r="10" fill="${A}"/>
    <path d="M90 64 Q104 80 96 100 L108 104" stroke="${N}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <rect x="104" y="98" width="12" height="14" rx="2" fill="${N2}"/>
    <rect x="44" y="94" width="20" height="18" rx="3" fill="${N}"/>`) },

  aspiradora: { nombre: 'Aspiradora industrial', svg: svg(`
    <path d="M30 40 L82 40 L78 98 L34 98 Z" fill="${R}"/>
    <rect x="26" y="30" width="60" height="14" rx="6" fill="${N}"/>
    <rect x="48" y="22" width="16" height="10" rx="4" fill="${N2}"/>
    <path d="M82 58 Q112 56 108 88 L104 112" stroke="${N}" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="38" cy="104" r="7" fill="${N}"/><circle cx="74" cy="104" r="7" fill="${N}"/>
    <rect x="40" y="56" width="32" height="5" rx="2.5" fill="${R2}"/>`) },

  martillo: { nombre: 'Martillo / porra', svg: svg(`
    <g transform="rotate(35 60 60)">
      <rect x="54" y="34" width="12" height="80" rx="5" fill="${R}"/>
      <rect x="54" y="94" width="12" height="20" rx="5" fill="${N}"/>
      <rect x="26" y="14" width="68" height="24" rx="4" fill="${N}"/>
      <rect x="26" y="14" width="12" height="24" rx="3" fill="${G2}"/>
    </g>`) },

  palustre: { nombre: 'Palustre / llana', svg: svg(`
    <path d="M12 96 L64 44 L84 64 Q60 108 12 96 Z" fill="${G}"/>
    <path d="M64 44 L84 64" stroke="${G2}" stroke-width="3"/>
    <path d="M74 54 L92 36" stroke="${N}" stroke-width="5" stroke-linecap="round"/>
    <rect x="86" y="10" width="14" height="34" rx="7" fill="${R}" transform="rotate(45 93 27)"/>`) },

  flexometro: { nombre: 'Flexómetro', svg: svg(`
    <rect x="16" y="28" width="62" height="62" rx="16" fill="${A}"/>
    <circle cx="47" cy="59" r="16" fill="${N}"/><circle cx="47" cy="59" r="6" fill="${G}"/>
    <rect x="72" y="78" width="42" height="10" fill="${A}" stroke="${N}" stroke-width="2"/>
    <path d="M80 78 v5 M88 78 v5 M96 78 v5 M104 78 v5" stroke="${N}" stroke-width="2"/>
    <rect x="72" y="40" width="10" height="18" rx="3" fill="${R}"/>`) },

  caja: { nombre: 'Caja de herramientas', svg: svg(`
    <path d="M44 38 L44 26 Q44 20 50 20 L70 20 Q76 20 76 26 L76 38" stroke="${N}" stroke-width="7" fill="none"/>
    <rect x="10" y="38" width="100" height="62" rx="8" fill="${R}"/>
    <rect x="10" y="56" width="100" height="8" fill="${R2}"/>
    <rect x="50" y="52" width="20" height="16" rx="3" fill="${A}"/>`) },

  otra: { nombre: 'Otra herramienta', svg: svg(`
    <g transform="rotate(-45 60 60)">
      <rect x="52" y="34" width="16" height="74" rx="6" fill="${R}"/>
      <path d="M40 10 L40 30 Q40 44 60 44 Q80 44 80 30 L80 10 L70 10 L70 26 L50 26 L50 10 Z" fill="${N}"/>
    </g>`) },
};

export function iconoHTML(tipo) { return (ICONOS[tipo] || ICONOS.otra).svg; }
